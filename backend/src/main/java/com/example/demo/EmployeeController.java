package com.example.demo;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class EmployeeController {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "name", "age", "hireDate");

    private final EmployeeService employeeService;
    private final DepartmentService departmentService;

    public EmployeeController(EmployeeService employeeService, DepartmentService departmentService) {
        this.employeeService = employeeService;
        this.departmentService = departmentService;
    }

    /** GET /api/employees — 人员列表查询（核心接口） */
    @GetMapping("/employees")
    public ApiResponse<Map<String, Object>> list(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String department,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Integer minAge,
            @RequestParam(required = false) Integer maxAge,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "asc") String sortOrder,
            @RequestParam(required = false) Integer limit) {

        // 1. 过滤
        List<Employee> filtered = employeeService.findAll().stream()
                .filter(e -> matchesName(e, name))
                .filter(e -> matchesDepartment(e, department))
                .filter(e -> matchesStatus(e, status))
                .filter(e -> matchesMinAge(e, minAge))
                .filter(e -> matchesMaxAge(e, maxAge))
                .toList();

        // 2. 统计（在 limit 截断之前）
        int total = filtered.size();
        Map<String, Object> stats = ApiResponse.computeStats(filtered);

        // 3. 排序（白名单校验，非法字段回退默认 id）
        String safeSortBy = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "id";
        Comparator<Employee> comparator = resolveComparator(safeSortBy, sortOrder);
        List<Employee> sorted = filtered.stream().sorted(comparator).toList();

        // 4. 条数限制（0 / null = 不限制）
        List<Employee> result = applyLimit(sorted, limit);

        return ApiResponse.ok(ApiResponse.employeeData(result, total, stats));
    }

    /** GET /api/employees/{id} — 员工详情 */
    @GetMapping("/employees/{id}")
    public ApiResponse<Employee> detail(@PathVariable int id) {
        Employee employee = employeeService.findById(id)
                .orElseThrow(() -> ApiException.notFound("未找到对应员工，编号：" + id));
        return ApiResponse.ok(employee);
    }

    /** POST /api/employees — 入职登记（新增员工） */
    @PostMapping("/employees")
    public ResponseEntity<ApiResponse<Employee>> create(@RequestBody EmployeeRequest request) {
        Employee created = employeeService.create(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(created));
    }

    /** PUT /api/employees/{id} — 编辑员工信息（调岗 / 信息修正） */
    @PutMapping("/employees/{id}")
    public ApiResponse<Employee> update(@PathVariable int id, @RequestBody EmployeeRequest request) {
        return ApiResponse.ok(employeeService.update(id, request));
    }

    /** PATCH /api/employees/{id}/status — 办理离职 / 复职 */
    @PatchMapping("/employees/{id}/status")
    public ApiResponse<Employee> changeStatus(@PathVariable int id, @RequestBody StatusChangeRequest request) {
        return ApiResponse.ok(employeeService.changeStatus(id, request));
    }

    /** DELETE /api/employees/{id} — 删除员工档案 */
    @DeleteMapping("/employees/{id}")
    public ApiResponse<Map<String, Object>> delete(@PathVariable int id) {
        employeeService.delete(id);
        return ApiResponse.ok(Map.of("deletedId", id));
    }

    /** GET /api/stats — 人事总览统计 */
    @GetMapping("/stats")
    public ApiResponse<Map<String, Object>> overview() {
        List<Employee> all = employeeService.findAll();
        long active = all.stream().filter(e -> Employee.STATUS_ACTIVE.equals(e.status())).count();
        int totalAge = all.stream().mapToInt(Employee::age).sum();
        double avgAge = all.isEmpty() ? 0 : Math.round(totalAge * 10.0 / all.size()) / 10.0;
        int minAge = all.stream().mapToInt(Employee::age).min().orElse(0);
        int maxAge = all.stream().mapToInt(Employee::age).max().orElse(0);
        String yearPrefix = LocalDate.now().getYear() + "-";
        long newHiresThisYear = all.stream()
                .filter(e -> e.hireDate() != null && e.hireDate().startsWith(yearPrefix))
                .count();

        Map<String, Long> departmentCounts = new LinkedHashMap<>();
        for (String dept : departmentService.list()) {
            long count = all.stream().filter(e -> e.department().equals(dept)).count();
            departmentCounts.put(dept, count);
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("total", all.size());
        data.put("active", active);
        data.put("resigned", all.size() - active);
        data.put("avgAge", avgAge);
        data.put("minAge", minAge);
        data.put("maxAge", maxAge);
        data.put("newHiresThisYear", newHiresThisYear);
        data.put("departmentCounts", departmentCounts);
        return ApiResponse.ok(data);
    }

    // ─── 过滤方法 ─────────────────────────────────────────────

    private boolean matchesName(Employee e, String name) {
        if (name == null || name.isBlank()) return true;
        return e.name().toLowerCase(Locale.ROOT).contains(name.trim().toLowerCase(Locale.ROOT));
    }

    private boolean matchesDepartment(Employee e, String department) {
        if (department == null || department.isBlank() || "全部部门".equals(department.trim())) return true;
        return e.department().equals(department.trim());
    }

    private boolean matchesStatus(Employee e, String status) {
        if (status == null || status.isBlank() || "全部".equals(status.trim()) || "全部状态".equals(status.trim())) {
            return true;
        }
        return e.status().equals(status.trim());
    }

    private boolean matchesMinAge(Employee e, Integer minAge) {
        return minAge == null || e.age() >= minAge;
    }

    private boolean matchesMaxAge(Employee e, Integer maxAge) {
        return maxAge == null || e.age() <= maxAge;
    }

    // ─── 排序 ─────────────────────────────────────────────────

    private Comparator<Employee> resolveComparator(String sortBy, String sortOrder) {
        Comparator<Employee> comparator = switch (sortBy) {
            case "name" -> Comparator.comparing(Employee::name, String.CASE_INSENSITIVE_ORDER);
            case "age" -> Comparator.comparing(Employee::age);
            case "hireDate" -> Comparator.comparing(Employee::hireDate);
            default -> Comparator.comparing(Employee::id);
        };
        if ("desc".equalsIgnoreCase(sortOrder)) {
            comparator = comparator.reversed();
        }
        return comparator;
    }

    // ─── 分页 ─────────────────────────────────────────────────

    private List<Employee> applyLimit(List<Employee> list, Integer limit) {
        if (limit == null || limit <= 0) return list;
        return list.subList(0, Math.min(limit, list.size()));
    }
}
