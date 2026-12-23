package com.example.demo;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 登录、登出与角色权限测试 */
@SpringBootTest
@AutoConfigureMockMvc
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class AuthApiTests {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final Path DATA_DIR = createTempDir();

    private static Path createTempDir() {
        try {
            return Files.createTempDirectory("hr-auth-test-");
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @DynamicPropertySource
    static void registerProperties(DynamicPropertyRegistry registry) {
        registry.add("app.data-file", () -> DATA_DIR.resolve("employees.json").toString());
        registry.add("app.department-file", () -> DATA_DIR.resolve("departments.json").toString());
    }

    @Autowired
    private MockMvc mockMvc;

    private String login(String username, String password) throws Exception {
        String body = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        JsonNode json = MAPPER.readTree(body);
        return json.path("data").path("token").asText();
    }

    @Test
    @Order(1)
    void shouldRejectAnonymousRequests() throws Exception {
        mockMvc.perform(get("/api/employees"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401));

        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer not-a-real-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @Order(2)
    void shouldRejectWrongPassword() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"hr_admin","password":"wrong-password"}
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(401))
                .andExpect(jsonPath("$.message").value("用户名或密码错误"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"","password":""}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    @Order(3)
    void shouldLoginAndReturnProfile() throws Exception {
        String body = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"hr_admin","password":"hr123456"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andExpect(jsonPath("$.data.user.username").value("hr_admin"))
                .andExpect(jsonPath("$.data.user.name").value("人事管理员"))
                .andExpect(jsonPath("$.data.user.role").value("HR_ADMIN"))
                .andExpect(jsonPath("$.data.user.roleName").value("人事管理员"))
                .andExpect(jsonPath("$.data.user.roleEn").value("People Ops"))
                .andReturn()
                .getResponse()
                .getContentAsString();

        String token = MAPPER.readTree(body).path("data").path("token").asText();
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.username").value("hr_admin"))
                .andExpect(jsonPath("$.data.role").value("HR_ADMIN"));
    }

    @Test
    @Order(4)
    void shouldRestrictWriteOperationsByRole() throws Exception {
        String employeeToken = login("employee", "employee123");
        String managerToken = login("dept_manager", "manager123");

        // 普通员工：可读不可写
        mockMvc.perform(get("/api/employees").header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/employees")
                        .header("Authorization", "Bearer " + employeeToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validCreateBody("禁止创建", "blocked.employee@example.com")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));
        mockMvc.perform(delete("/api/employees/1").header("Authorization", "Bearer " + employeeToken))
                .andExpect(status().isForbidden());

        // 部门经理：可编辑员工信息，不可新增/删除员工与部门
        mockMvc.perform(put("/api/employees/1")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"张伟","department":"技术研发部","position":"高级前端工程师","age":29,
                                 "email":"zhangwei@example.com","hireDate":"2021-03-15","status":"在职"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.position").value("高级前端工程师"));
        mockMvc.perform(post("/api/employees")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validCreateBody("禁止创建", "blocked.manager@example.com")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value(403));
        mockMvc.perform(delete("/api/employees/1").header("Authorization", "Bearer " + managerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/departments")
                        .header("Authorization", "Bearer " + managerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"临时部门"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    @Order(5)
    void shouldInvalidateTokenAfterLogout() throws Exception {
        String token = login("employee", "employee123");
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.loggedOut").value(true));

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    private String validCreateBody(String name, String email) {
        return """
                {"name":"%s","department":"技术研发部","position":"工程师","age":28,
                 "email":"%s","hireDate":"2024-01-01"}
                """.formatted(name, email);
    }
}
