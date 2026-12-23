package com.example.demo;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

/** 员工数据服务：员工全生命周期管理 + 本地 JSON 持久化 */
@Service
public class EmployeeService {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final Pattern PHONE_PATTERN = Pattern.compile("^[0-9+\\-\\s]{6,20}$");
    private static final int MIN_AGE = 16;
    private static final int MAX_AGE = 80;

    private final DepartmentService departmentService;
    private final Path dataFile;
    private final List<Employee> employees = new ArrayList<>();

    public EmployeeService(
            DepartmentService departmentService,
            @Value("${app.data-file:data/employees.json}") String dataFile) {
        this.departmentService = departmentService;
        this.dataFile = Path.of(dataFile);
        load();
    }

    private void load() {
        try {
            if (Files.exists(dataFile)) {
                employees.addAll(MAPPER.readValue(dataFile.toFile(), new TypeReference<List<Employee>>() {}));
                return;
            }
        } catch (IOException e) {
            throw new RuntimeException("无法读取员工数据", e);
        }

        try (InputStream is = new ClassPathResource("data/employees.json").getInputStream()) {
            employees.addAll(MAPPER.readValue(is, new TypeReference<List<Employee>>() {}));
            save();
        } catch (IOException e) {
            throw new RuntimeException("无法加载员工种子数据", e);
        }
    }

    public synchronized List<Employee> findAll() {
        return new ArrayList<>(employees);
    }

    public synchronized Optional<Employee> findById(int id) {
        return employees.stream()
                .filter(e -> e.id() == id)
                .findFirst();
    }

    public synchronized long countByDepartment(String department) {
        String trimmed = department == null ? "" : department.trim();
        return employees.stream()
                .filter(e -> e.department().equals(trimmed))
                .count();
    }

    public synchronized Employee create(EmployeeRequest request) {
        Employee normalized = validateAndBuild(0, request, LocalDate.now().toString());
        int newId = employees.stream().mapToInt(Employee::id).max().orElse(0) + 1;
        Employee created = withId(normalized, newId);
        employees.add(created);
        save();
        return created;
    }

    public synchronized Employee update(int id, EmployeeRequest request) {
        int index = indexOf(id);
        Employee existing = employees.get(index);
        String fallbackLeaveDate = Employee.STATUS_RESIGNED.equals(existing.status()) && !existing.leaveDate().isBlank()
                ? existing.leaveDate()
                : LocalDate.now().toString();
        Employee normalized = validateAndBuild(id, request, fallbackLeaveDate);
        Employee updated = withId(normalized, id);
        employees.set(index, updated);
        save();
        return updated;
    }

    /** 办理离职 / 复职 */
    public synchronized Employee changeStatus(int id, StatusChangeRequest request) {
        int index = indexOf(id);
        Employee existing = employees.get(index);
        String targetStatus = request == null || request.status() == null ? "" : request.status().trim();
        if (!Employee.STATUS_ACTIVE.equals(targetStatus) && !Employee.STATUS_RESIGNED.equals(targetStatus)) {
            throw ApiException.badRequest("状态只能为 在职 或 离职");
        }

        String leaveDate = "";
        if (Employee.STATUS_RESIGNED.equals(targetStatus)) {
            String input = request.leaveDate() == null ? "" : request.leaveDate().trim();
            leaveDate = input.isEmpty() ? LocalDate.now().toString() : parseDate(input, "离职日期");
            if (leaveDate.compareTo(existing.hireDate()) < 0) {
                throw ApiException.badRequest("离职日期不能早于入职日期");
            }
        }

        Employee updated = new Employee(
                existing.id(), existing.name(), existing.department(), existing.position(),
                existing.age(), existing.email(), existing.hireDate(),
                existing.phone(), targetStatus, leaveDate);
        employees.set(index, updated);
        save();
        return updated;
    }

    public synchronized void delete(int id) {
        int index = indexOf(id);
        employees.remove(index);
        save();
    }

    // ─── 内部方法 ─────────────────────────────────────────────

    private int indexOf(int id) {
        for (int i = 0; i < employees.size(); i++) {
            if (employees.get(i).id() == id) {
                return i;
            }
        }
        throw ApiException.notFound("未找到对应员工，编号：" + id);
    }

    private Employee withId(Employee source, int id) {
        return new Employee(
                id, source.name(), source.department(), source.position(),
                source.age(), source.email(), source.hireDate(),
                source.phone(), source.status(), source.leaveDate());
    }

    private Employee validateAndBuild(int selfId, EmployeeRequest request, String fallbackLeaveDate) {
        if (request == null) {
            throw ApiException.badRequest("请求体不能为空");
        }

        String name = trim(request.name());
        if (name.isEmpty()) {
            throw ApiException.badRequest("姓名不能为空");
        }
        if (name.length() > 30) {
            throw ApiException.badRequest("姓名不能超过 30 个字符");
        }

        String department = trim(request.department());
        if (department.isEmpty()) {
            throw ApiException.badRequest("所属部门不能为空");
        }
        if (!departmentService.exists(department)) {
            throw ApiException.badRequest("部门不存在，请先创建部门：" + department);
        }

        String position = trim(request.position());
        if (position.isEmpty()) {
            throw ApiException.badRequest("职位不能为空");
        }
        if (position.length() > 30) {
            throw ApiException.badRequest("职位不能超过 30 个字符");
        }

        if (request.age() == null) {
            throw ApiException.badRequest("年龄不能为空");
        }
        int age = request.age();
        if (age < MIN_AGE || age > MAX_AGE) {
            throw ApiException.badRequest("年龄需在 " + MIN_AGE + " ~ " + MAX_AGE + " 之间");
        }

        String email = trim(request.email());
        if (email.isEmpty()) {
            throw ApiException.badRequest("邮箱不能为空");
        }
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            throw ApiException.badRequest("邮箱格式不正确");
        }
        boolean emailUsed = employees.stream()
                .anyMatch(e -> e.id() != selfId && e.email().equalsIgnoreCase(email));
        if (emailUsed) {
            throw ApiException.conflict("邮箱已被使用：" + email);
        }

        String hireDate = parseDate(trim(request.hireDate()), "入职日期");

        String phone = trim(request.phone());
        if (!phone.isEmpty() && !PHONE_PATTERN.matcher(phone).matches()) {
            throw ApiException.badRequest("手机号格式不正确");
        }

        String status = trim(request.status());
        if (status.isEmpty()) {
            status = Employee.STATUS_ACTIVE;
        }
        if (!Employee.STATUS_ACTIVE.equals(status) && !Employee.STATUS_RESIGNED.equals(status)) {
            throw ApiException.badRequest("状态只能为 在职 或 离职");
        }

        String leaveDate = "";
        if (Employee.STATUS_RESIGNED.equals(status)) {
            String input = trim(request.leaveDate());
            leaveDate = input.isEmpty() ? fallbackLeaveDate : parseDate(input, "离职日期");
            if (leaveDate.compareTo(hireDate) < 0) {
                throw ApiException.badRequest("离职日期不能早于入职日期");
            }
        }

        return new Employee(selfId, name, department, position, age, email, hireDate, phone, status, leaveDate);
    }

    private String trim(String value) {
        return value == null ? "" : value.trim();
    }

    private String parseDate(String value, String fieldLabel) {
        if (value.isEmpty()) {
            throw ApiException.badRequest(fieldLabel + "不能为空");
        }
        try {
            return LocalDate.parse(value).toString();
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest(fieldLabel + "格式应为 YYYY-MM-DD");
        }
    }

    private void save() {
        try {
            if (dataFile.getParent() != null) {
                Files.createDirectories(dataFile.getParent());
            }
            MAPPER.writerWithDefaultPrettyPrinter().writeValue(dataFile.toFile(), employees);
        } catch (IOException e) {
            throw new RuntimeException("无法保存员工数据", e);
        }
    }
}
