package com.example.demo;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class HrApiTests {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final Path DATA_DIR = createTempDir();

    private static Path createTempDir() {
        try {
            return Files.createTempDirectory("hr-api-test-");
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

    private String adminToken;

    /** 业务接口均需登录，这里统一以人事管理员身份获取令牌 */
    @BeforeEach
    void loginAsHrAdmin() throws Exception {
        String body = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"hr_admin","password":"hr123456"}
                                """))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        JsonNode json = MAPPER.readTree(body);
        adminToken = json.path("data").path("token").asText();
    }

    private MockHttpServletRequestBuilder authorized(MockHttpServletRequestBuilder builder) {
        return builder.header("Authorization", "Bearer " + adminToken);
    }

    @Test
    @Order(1)
    void shouldReturnEmployeeListWithStats() throws Exception {
        mockMvc.perform(authorized(get("/api/employees")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.total").value(40))
                .andExpect(jsonPath("$.data.stats.avgAge").value(31.1))
                .andExpect(jsonPath("$.data.stats.activeCount").value(40))
                .andExpect(jsonPath("$.data.stats.resignedCount").value(0))
                .andExpect(jsonPath("$.data.stats.departments.length()").value(8));
    }

    @Test
    @Order(2)
    void shouldRejectInvalidEmployeeRequest() throws Exception {
        mockMvc.perform(authorized(post("/api/employees"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"","department":"技术研发部","position":"工程师","age":28,
                                 "email":"invalid@example.com","hireDate":"2024-01-01"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        mockMvc.perform(authorized(post("/api/employees"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"测试员","department":"不存在部门","position":"工程师","age":28,
                                 "email":"new@example.com","hireDate":"2024-01-01"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(authorized(post("/api/employees"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"测试员","department":"技术研发部","position":"工程师","age":28,
                                 "email":"zhangwei@example.com","hireDate":"2024-01-01"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value(409));
    }

    @Test
    @Order(3)
    void shouldCompleteEmployeeLifecycle() throws Exception {
        // 入职登记
        String createBody = """
                {"name":"测试员工","department":"技术研发部","position":"后端工程师","age":28,
                 "email":"test.hr@example.com","phone":"13800138000","hireDate":"2024-06-01"}
                """;
        mockMvc.perform(authorized(post("/api/employees"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").value(41))
                .andExpect(jsonPath("$.data.status").value("在职"))
                .andExpect(jsonPath("$.data.leaveDate").value(""));

        // 详情
        mockMvc.perform(authorized(get("/api/employees/41")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("测试员工"))
                .andExpect(jsonPath("$.data.phone").value("13800138000"));

        // 编辑（调岗）
        String updateBody = """
                {"name":"测试员工","department":"产品部","position":"高级产品经理","age":29,
                 "email":"test.hr@example.com","phone":"13800138000","hireDate":"2024-06-01","status":"在职"}
                """;
        mockMvc.perform(authorized(put("/api/employees/41"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.department").value("产品部"))
                .andExpect(jsonPath("$.data.position").value("高级产品经理"));

        // 离职
        mockMvc.perform(authorized(patch("/api/employees/41/status"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"离职","leaveDate":"2025-03-31"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("离职"))
                .andExpect(jsonPath("$.data.leaveDate").value("2025-03-31"));

        // 按离职状态筛选
        mockMvc.perform(authorized(get("/api/employees").param("status", "离职")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].id").value(41))
                .andExpect(jsonPath("$.data.stats.resignedCount").value(1));

        // 复职
        mockMvc.perform(authorized(patch("/api/employees/41/status"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"在职"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("在职"))
                .andExpect(jsonPath("$.data.leaveDate").value(""));

        // 删除档案
        mockMvc.perform(authorized(delete("/api/employees/41")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deletedId").value(41));

        mockMvc.perform(authorized(get("/api/employees/41")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(404));
    }

    @Test
    @Order(4)
    void shouldManageDepartmentsAndOverview() throws Exception {
        mockMvc.perform(authorized(get("/api/stats")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(40))
                .andExpect(jsonPath("$.data.active").value(40))
                .andExpect(jsonPath("$.data.resigned").value(0))
                .andExpect(jsonPath("$.data.departmentCounts.技术研发部").value(13));

        // 新增部门
        mockMvc.perform(authorized(post("/api/departments"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"法务部"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.name").value("法务部"));

        mockMvc.perform(authorized(get("/api/departments")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.departments.length()").value(9))
                .andExpect(jsonPath("$.data.details.length()").value(9));

        // 有员工的部门不允许删除
        mockMvc.perform(authorized(delete("/api/departments/{name}", "技术研发部")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));

        // 空部门可以删除
        mockMvc.perform(authorized(delete("/api/departments/{name}", "法务部")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deleted").value("法务部"));

        mockMvc.perform(authorized(get("/api/departments")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.departments.length()").value(8));
    }
}
