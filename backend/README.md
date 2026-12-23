# Java Spring 人员列表示例

## 项目简介

这是一个基于 Spring Boot 的简单示例项目，提供人员列表查询接口。

当前已实现功能：

- 获取人员列表
- 返回 JSON 格式数据
- 支持通过配置端口访问接口

## 运行环境

- JDK 17
- Gradle

## 启动项目

在项目根目录执行：

```bash
./gradlew bootRun
```

也可以在 IntelliJ IDEA 中直接右键运行启动类：

1. 打开 [DemoApplication.java](file:///Users/wangquan/Downloads/java-spring-demo/src/main/java/com/example/demo/DemoApplication.java)
2. 在类文件编辑区右键
3. 选择 `Run 'DemoApplication.main()'`
4. 等待控制台出现 Spring Boot 启动成功日志
5. 然后访问 `http://localhost:8099/persons`

启动成功后，服务默认监听：

```text
http://localhost:8099
```

## 接口说明

### 获取人员列表

- 请求方式：`GET`
- 请求路径：`/persons`

完整访问地址：

```text
http://localhost:8099/persons
```

也可以使用命令行调用：

```bash
curl http://localhost:8099/persons
```

## 返回示例

```json
[
  {
    "id": 1,
    "name": "张三",
    "age": 28,
    "department": "研发部"
  },
  {
    "id": 2,
    "name": "李四",
    "age": 32,
    "department": "产品部"
  },
  {
    "id": 3,
    "name": "王五",
    "age": 26,
    "department": "运营部"
  }
]
```

## 人事系统闭环接口

服务默认端口 `8099`，启动后可直接访问前端页面 `http://localhost:8099/`。

### 登录与鉴权

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/auth/login` | 登录，body：`{ "username", "password" }`，返回 `{ "token", "user" }` |
| POST | `/api/auth/logout` | 退出登录，使当前令牌失效 |
| GET | `/api/auth/me` | 获取当前登录用户信息 |

- 除 `/api/auth/login` 外，`/api/**` 请求均需携带 `Authorization: Bearer <token>`；未登录或令牌失效返回 `401`，当前角色无权执行返回 `403`。
- 账号定义在 `src/main/resources/data/accounts.json`，密码以 SHA-256 摘要校验；令牌保存在内存中，默认有效期 720 分钟（`application.properties` 中 `app.auth.token-ttl-minutes`），重启后失效。
- 演示账号：`hr_admin / hr123456`（人事管理员）、`dept_manager / manager123`（部门经理）、`employee / employee123`（普通员工）。

#### 角色权限矩阵

| 操作 | HR_ADMIN | DEPT_MANAGER | EMPLOYEE |
| --- | --- | --- | --- |
| GET 员工 / 部门 / 统计 | ✅ | ✅ | ✅ |
| POST `/api/employees`（入职登记） | ✅ | ❌ | ❌ |
| PUT `/api/employees/{id}`（编辑档案） | ✅ | ✅ | ❌ |
| PATCH `/api/employees/{id}/status`（离职 / 复职） | ✅ | ✅ | ❌ |
| DELETE `/api/employees/{id}`（删除档案） | ✅ | ❌ | ❌ |
| POST / DELETE `/api/departments`（部门维护） | ✅ | ❌ | ❌ |

### 员工管理

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/employees` | 员工列表（支持 `name`、`department`、`status`、`minAge`、`maxAge`、`sortBy`、`sortOrder`、`limit`） |
| GET | `/api/employees/{id}` | 员工详情 |
| POST | `/api/employees` | 入职登记（新增员工，仅 `HR_ADMIN`） |
| PUT | `/api/employees/{id}` | 编辑员工信息（调岗 / 信息修正，`HR_ADMIN` / `DEPT_MANAGER`） |
| PATCH | `/api/employees/{id}/status` | 办理离职 / 复职（`{ "status": "离职", "leaveDate": "2025-03-31" }`，`HR_ADMIN` / `DEPT_MANAGER`） |
| DELETE | `/api/employees/{id}` | 删除员工档案（仅 `HR_ADMIN`） |

### 部门与统计

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/departments` | 部门列表与人数明细 |
| POST | `/api/departments` | 新增部门（`{ "name": "法务部" }`，仅 `HR_ADMIN`） |
| DELETE | `/api/departments/{name}` | 删除空部门（部门下有员工时拒绝；仅 `HR_ADMIN`） |
| GET | `/api/stats` | 人事总览统计（总人数 / 在职 / 离职 / 部门分布） |

### 数据持久化

- 首次启动从 `src/main/resources/data/employees.json` 载入种子数据
- 运行期变更写入 `data/employees.json` 与 `data/departments.json`（已在 `.gitignore` 中忽略，可删除后重新初始化）
- 演示账号来自 `src/main/resources/data/accounts.json`（随代码入库，不受 `data/` 清理影响）
- 登录令牌仅存内存，后端重启后需重新登录

### Vercel Serverless 接口（Node 版）

- `api/auth/*`、`api/employees/*`、`api/departments/*`、`api/stats.js` 等入口 + `lib/hr-api.js` 使用 Node.js 实现了与 Spring Boot 相同的 `/api/**` 契约（登录、员工、部门、统计），供 Vercel 部署下的 `public/index.html` 与前端代理调用；早期示例 `/api/persons` 仍由 `api/persons.js` 提供
- Vercel 函数无法写本地文件，员工 / 部门数据保存在函数实例内存中（冷启动后恢复为种子数据）
- 登录令牌改为 HMAC 签名无状态令牌，可用环境变量 `APP_AUTH_SECRET`（签名密钥）、`APP_AUTH_TOKEN_TTL_MINUTES`（有效期分钟，默认 720）配置
- 本地联调可不依赖 Vercel CLI，直接部署到 Vercel 后在 `/api/auth/login` 验证登录

## 主要代码位置

- 启动类：[DemoApplication.java](file:///Users/wangquan/Downloads/java-spring-demo/src/main/java/com/example/demo/DemoApplication.java)
- 控制器：[PersonController.java](file:///Users/wangquan/Downloads/java-spring-demo/src/main/java/com/example/demo/PersonController.java)、`AuthController` / `EmployeeController` / `DepartmentController`
- 鉴权：`AuthService`（登录 / 令牌）、`AuthInterceptor`（Bearer 校验与角色权限矩阵）、`WebConfig`（拦截器注册）
- 账号与角色：`AccountService`、`Account`、`UserProfile`、`Role`
- 数据模型：[Person.java](file:///Users/wangquan/Downloads/java-spring-demo/src/main/java/com/example/demo/Person.java)
- 配置文件：[application.properties](file:///Users/wangquan/Downloads/java-spring-demo/src/main/resources/application.properties)

## 修改端口

当前端口配置位于 [application.properties](file:///Users/wangquan/Downloads/java-spring-demo/src/main/resources/application.properties)：

```properties
server.port=8099
```

如果你想改成其他端口，比如 `8081`，修改为：

```properties
server.port=8081
```

修改后重新启动项目，再通过新端口访问接口。

## 运行测试

执行以下命令：

```bash
./gradlew test
```
