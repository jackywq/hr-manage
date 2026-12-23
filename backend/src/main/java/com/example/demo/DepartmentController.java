package com.example.demo;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/departments")
public class DepartmentController {

    private final DepartmentService departmentService;
    private final EmployeeService employeeService;

    public DepartmentController(DepartmentService departmentService, EmployeeService employeeService) {
        this.departmentService = departmentService;
        this.employeeService = employeeService;
    }

    /** GET /api/departments — 部门列表（含人数明细） */
    @GetMapping
    public ApiResponse<Map<String, Object>> list() {
        List<String> departments = departmentService.list();
        List<Map<String, Object>> details = departments.stream()
                .map(name -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("name", name);
                    item.put("employeeCount", employeeService.countByDepartment(name));
                    return item;
                })
                .toList();

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("departments", departments);
        data.put("details", details);
        return ApiResponse.ok(data);
    }

    /** POST /api/departments — 新增部门 */
    @PostMapping
    public ResponseEntity<ApiResponse<Map<String, Object>>> create(@RequestBody Map<String, String> body) {
        String name = departmentService.add(body == null ? null : body.get("name"));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(Map.of("name", name)));
    }

    /** DELETE /api/departments/{name} — 删除空部门 */
    @DeleteMapping("/{name}")
    public ApiResponse<Map<String, Object>> delete(@PathVariable String name) {
        String trimmed = name == null ? "" : name.trim();
        long count = employeeService.countByDepartment(trimmed);
        if (count > 0) {
            throw ApiException.badRequest("该部门下仍有 " + count + " 名员工，无法删除");
        }
        departmentService.delete(trimmed);
        return ApiResponse.ok(Map.of("deleted", trimmed));
    }
}
