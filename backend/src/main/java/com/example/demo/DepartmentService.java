package com.example.demo;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

/** 部门数据服务：维护部门清单并持久化到本地 JSON 文件 */
@Service
public class DepartmentService {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private final Path dataFile;
    private final Set<String> departments = new TreeSet<>();

    public DepartmentService(@Value("${app.department-file:data/departments.json}") String dataFile) {
        this.dataFile = Path.of(dataFile);
        load();
    }

    private void load() {
        try {
            if (Files.exists(dataFile)) {
                List<String> saved = MAPPER.readValue(dataFile.toFile(), new TypeReference<List<String>>() {});
                saved.stream()
                        .map(String::trim)
                        .filter(name -> !name.isBlank())
                        .forEach(departments::add);
                return;
            }
        } catch (IOException e) {
            throw new RuntimeException("无法读取部门数据", e);
        }

        // 首次启动：从种子员工数据中提取部门清单
        try (InputStream is = new ClassPathResource("data/employees.json").getInputStream()) {
            List<Employee> seed = MAPPER.readValue(is, new TypeReference<List<Employee>>() {});
            seed.stream()
                    .map(Employee::department)
                    .filter(name -> name != null && !name.isBlank())
                    .forEach(departments::add);
            save();
        } catch (IOException e) {
            throw new RuntimeException("无法加载部门种子数据", e);
        }
    }

    public synchronized List<String> list() {
        return new ArrayList<>(departments);
    }

    public synchronized boolean exists(String name) {
        return name != null && departments.contains(name.trim());
    }

    public synchronized String add(String name) {
        String trimmed = name == null ? "" : name.trim();
        if (trimmed.isEmpty()) {
            throw ApiException.badRequest("部门名称不能为空");
        }
        if (trimmed.length() > 30) {
            throw ApiException.badRequest("部门名称不能超过 30 个字符");
        }
        if (departments.contains(trimmed)) {
            throw ApiException.conflict("部门已存在：" + trimmed);
        }
        departments.add(trimmed);
        save();
        return trimmed;
    }

    public synchronized void delete(String name) {
        String trimmed = name == null ? "" : name.trim();
        if (!departments.contains(trimmed)) {
            throw ApiException.notFound("部门不存在：" + trimmed);
        }
        departments.remove(trimmed);
        save();
    }

    private void save() {
        try {
            if (dataFile.getParent() != null) {
                Files.createDirectories(dataFile.getParent());
            }
            MAPPER.writerWithDefaultPrettyPrinter().writeValue(dataFile.toFile(), new ArrayList<>(departments));
        } catch (IOException e) {
            throw new RuntimeException("无法保存部门数据", e);
        }
    }
}
