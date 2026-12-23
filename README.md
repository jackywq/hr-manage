# 禾木人事 · HR 管理系统（全栈）

一套前后端分离的人事管理系统，覆盖员工全生命周期管理、组织架构维护与人力数据洞察。

| 目录 | 说明 | 技术栈 | 详细文档 |
|---|---|---|---|
| [`frontend/`](frontend/README.md) | 前端应用（禾木人事） | React 18 + Umi 4 + TypeScript + Ant Design 5 + Less Modules | [frontend/README.md](frontend/README.md) |
| [`backend/`](backend/README.md) | 后端服务与接口 | Java 17 + Spring Boot 4 + Gradle | [backend/README.md](backend/README.md) |

---

## 系统架构

```
┌──────────────────────────────┐        ┌──────────────────────────────┐
│  浏览器（PC / 平板 / 手机）   │        │  frontend/  (Umi 4)          │
│                              │  HTTP  │  React + AntD + TS           │
│  /login      登录入口         │◄──────►│  dev proxy: /api → :8099     │
│  /dashboard  工作台           │        │  dev:  http://localhost:8000 │
│  /employees  员工管理         │        │  build: frontend/dist/       │
│  /departments 部门管理        │        │  登录态：localStorage token   │
│  /analytics  数据洞察         │        └──────────────┬───────────────┘
└──────────────────────────────┘                       │ REST /api
                                                       ▼
                                          ┌──────────────────────────────┐
                                          │  backend/  Spring Boot :8099 │
                                          │  Controller → Service        │
                                          │  AuthInterceptor 鉴权        │
                                          │  统一响应 {code,message,data} │
                                          └──────────────┬───────────────┘
                                                         │ 读写 JSON
                                                         ▼
                                          backend/data/employees.json
                                          backend/data/departments.json
                                          （首次启动从 classpath 种子数据初始化）
```

- 前端统一通过相对路径 `/api` 请求后端；开发环境由 Umi dev proxy 转发到 `http://localhost:8099`，规避后端未配置 CORS 的问题。
- 后端首次启动从 `backend/src/main/resources/data/employees.json` 载入 40 条种子员工数据（8 个部门），运行期变更持久化到 `backend/data/` 下的 JSON 文件（该目录不入库，删除后重启即可重新初始化）。
- 除登录接口外，所有 `/api/**` 请求需携带 `Authorization: Bearer <token>`；未登录返回 401，角色无权返回 403。

---

## 功能概览

- **登录与角色权限**：独立登录页（品牌视觉 + 演示账号快捷填充）；登录态持久化，未登录访问任意页面自动跳转 `/login` 并携带回跳地址；顶栏账号菜单展示账号 / 角色 / 部门 / 邮箱与权限说明，支持退出登录；接口返回 401 时自动清理登录态并回到登录页。
  - **人事管理员（HR_ADMIN）**：全部操作权限（员工增删改 / 离职复职、部门增删、数据导出）。
  - **部门经理（DEPT_MANAGER）**：可查看全部数据，可编辑员工档案、办理离职 / 复职、导出数据；不能入职登记、删除员工或维护部门。
  - **普通员工（EMPLOYEE）**：只读，可查看工作台、员工、部门与数据洞察。
- **工作台**：员工总数、在职人数、本年新入职、平均年龄；部门人员分布、在职率环形图、最近入职名单、年龄结构。
- **员工管理**：服务端搜索（防抖）、部门 / 在职状态 / 年龄区间筛选与排序、分页；入职登记、查看档案、编辑、办理离职 / 复职、删除（按角色控制操作入口）。
- **部门管理**：组织概览、部门卡片（人数、占比、在职 / 离职、平均年龄、平均司龄）、新增部门、删除空部门（非空部门禁止删除）、查看成员跳转。
- **数据洞察**：全员 / 在职 / 离职范围与部门筛选；年龄结构、司龄分布、部门排行、入职年份趋势、部门画像表；当前视图导出 CSV（UTF-8 BOM，兼容 Excel）。
- **响应式与体验**：桌面固定侧栏 / 移动端抽屉导航、员工表格移动端卡片视图、骨架屏 / 空状态 / 错误重试、写操作成功与错误提示。

---

## 目录结构

```
hr-manage/
├── .editorconfig            # 统一缩进 / 换行 / 字符集
├── .gitattributes           # 统一文本换行规则与二进制标记
├── .gitignore               # 全栈项目忽略规则
├── start.sh                 # 一键启动脚本（同时启动前后端，Ctrl+C 同时停止）
├── stop.sh                  # 停止脚本（结束 start.sh 及前后端进程）
├── restart.sh               # 重启脚本（先停止再启动，支持透传 start.sh 参数）
├── README.md                # 项目总览（本文件）
├── frontend/                # 前端（React + Umi）
│   ├── .umirc.ts            # 路由、dev proxy、mfsu 配置
│   ├── package.json
│   ├── README.md            # 前端详细文档
│   └── src/
│       ├── pages/           # login / dashboard / employees / departments / analytics / 404
│       ├── components/      # 图表、通用组件（含 BrandMark）、员工抽屉与弹窗
│       ├── contexts/        # 鉴权上下文（AuthProvider）与全局数据上下文（HrProvider）
│       ├── services/        # HTTP 封装、鉴权接口与 HR 接口方法
│       ├── layouts/         # 应用外壳、导航、路由守卫与账号菜单
│       ├── utils/           # 格式化与统计计算
│       ├── types/           # TypeScript 类型（含鉴权与角色类型）
│       └── styles/          # 全局样式与共享样式
└── backend/                 # 后端（Spring Boot + Gradle）
    ├── build.gradle
    ├── gradlew / gradlew.bat
    ├── README.md            # 后端详细文档（含接口清单）
    ├── overview.md          # 能力概览
    ├── 后端数据设计说明.md    # 数据模型与设计说明
    ├── public/index.html    # 早期人员总览静态演示页（:8099/ 可直接访问，使用同一套演示账号登录）
    ├── api/auth/            # Vercel Serverless：登录 / 退出 / 当前用户
    ├── api/employees/       # Vercel Serverless：员工列表、详情、入职、编辑、离职复职、删除
    ├── api/departments/     # Vercel Serverless：部门列表、新增、删除
    ├── api/stats.js         # Vercel Serverless：总览统计
    ├── api/persons.js       # Vercel Serverless 演示接口（早期人员列表）
    ├── lib/hr-api.js        # Serverless 版 HR 业务逻辑（与 Spring Boot 同契约）
    └── src/main/
        ├── java/com/example/demo/
        │   ├── DemoApplication.java
        │   ├── EmployeeController / EmployeeService / Employee / EmployeeRequest / StatusChangeRequest
        │   ├── DepartmentController / DepartmentService
        │   ├── AuthController / AuthService / AuthInterceptor / WebConfig
        │   ├── AccountService / Account / UserProfile / Role
        │   ├── GlobalExceptionHandler / ApiException / ApiResponse
        │   └── PersonController / Person（早期人员列表示例）
        └── resources/
            ├── application.properties   # 端口 8099、数据文件路径、令牌有效期等
            ├── data/employees.json      # 种子数据（40 人 / 8 部门）
            └── data/accounts.json       # 演示账号（密码为 SHA-256 摘要）
```

---

## 快速开始

### 环境要求

| 工具 | 版本要求 |
|---|---|
| Node.js | ≥ 18.18（推荐 20 LTS；esbuild 硬性要求 ≥ 18） |
| npm | ≥ 9 |
| JDK | 17 |
| Gradle | 无需单独安装，使用项目自带 `./gradlew` |

### 一键启动（推荐）

在项目根目录执行，脚本会依次检查环境与端口、启动后端并等待就绪、再启动前端，日志实时输出到终端（同时写入 `logs/backend.log`、`logs/frontend.log`），按 `Ctrl+C` 会同时停止前后端：

```bash
./start.sh
```

可选参数：

| 命令 | 说明 |
|---|---|
| `./start.sh --reset` | 启动前清空 `backend/data/` 运行期数据（恢复种子数据；不影响演示账号） |
| `./start.sh --install` | 启动前强制执行 `npm install` |
| `./start.sh -h` | 查看帮助 |

> 前端缺少 `node_modules` 时会自动执行 `npm install`；端口 `8099` / `8000` 被占用时会提示并中止；等待后端就绪的默认超时为 180 秒（可用 `START_TIMEOUT=300 ./start.sh` 调整）。

### 演示账号

启动后访问 <http://localhost:8000> 会自动跳转到 `/login`，登录页可直接点击演示账号卡片自动填充：

| 角色 | 账号 | 密码 | 权限范围 |
|---|---|---|---|
| 人事管理员（HR_ADMIN） | `hr_admin` | `hr123456` | 全部权限：员工增删改 / 离职复职、部门增删、数据导出 |
| 部门经理（DEPT_MANAGER） | `dept_manager` | `manager123` | 查看全部数据；可编辑员工档案、办理离职 / 复职、导出数据；不可入职登记、删除或维护部门 |
| 普通员工（EMPLOYEE） | `employee` | `employee123` | 只读：查看工作台、员工、部门与数据洞察 |

> 账号定义在 `backend/src/main/resources/data/accounts.json`（密码以 SHA-256 摘要存储）；登录令牌保存在后端内存中，默认有效期 720 分钟（`application.properties` 中 `app.auth.token-ttl-minutes`），重启后端后需重新登录。

### 1. 启动后端（端口 8099）

```bash
cd backend
./gradlew bootRun
```

也可在 IntelliJ IDEA 中直接运行 `DemoApplication`。启动成功后：

```bash
curl http://localhost:8099/api/stats
```

> 业务接口需要登录后携带令牌访问，未登录会返回 401。

### 2. 启动前端（端口 8000）

```bash
cd frontend
npm install
npm run dev
```

浏览器访问 <http://localhost:8000>。如需更换端口：

```bash
PORT=8001 npm run dev
```

> 同一前端目录不要同时运行多个 dev 实例；`.umirc.ts` 已设置 `mfsu: false`，避免 Module Federation 缓存冲突。

### 3. 生产构建

```bash
# 前端：产物输出到 frontend/dist/
cd frontend && npm run build

# 后端：产物输出到 backend/build/libs/demo-0.0.1-SNAPSHOT.jar
cd backend && ./gradlew bootJar && java -jar build/libs/demo-0.0.1-SNAPSHOT.jar
```

前端为纯静态产物，生产环境可用 Nginx 托管并反向代理 `/api`：

```nginx
server {
  listen 80;
  root /path/to/hr-manage/frontend/dist;
  index index.html;

  location /api/ {
    proxy_pass http://127.0.0.1:8099;
    proxy_set_header Host $host;
  }

  location / {
    try_files $uri $uri/ /index.html;  # history 路由回退
  }
}
```

---

## 常用命令

| 位置 | 命令 | 说明 |
|---|---|---|
| 根目录 | `./start.sh` | 一键启动前后端（Ctrl+C 同时停止） |
| 根目录 | `./stop.sh` | 停止前后端服务（含仍在运行的 start.sh） |
| 根目录 | `./restart.sh` | 重启前后端（可加 `--reset` / `--install`，等价于 stop + start） |
| `frontend/` | `npm run dev` | 启动开发服务器（默认 8000，含 `/api` 代理） |
| `frontend/` | `npm run build` | 生产构建，输出 `dist/` |
| `frontend/` | `npm run preview` | 本地预览构建产物 |
| `frontend/` | `npm run typecheck` | TypeScript 类型检查 |
| `backend/` | `./gradlew bootRun` | 本地启动后端（8099） |
| `backend/` | `./gradlew test` | 运行接口测试（`HrApiTests` 等） |
| `backend/` | `./gradlew bootJar` | 打包可执行 JAR |

---

## 接口概览

统一响应结构：`{ code, message, data }`，`code === 0` 表示成功；错误时 `code` 为 HTTP 状态码、`data` 为 `null`。

### 登录与鉴权

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/auth/login` | 登录，body：`{ username, password }`，返回 `{ token, user }`（`user` 含 `role` / `roleName` / `roleEn` / `roleDesc` 等） |
| POST | `/api/auth/logout` | 退出登录，使当前令牌失效 |
| GET | `/api/auth/me` | 获取当前登录用户信息 |

> 除 `/api/auth/login` 外，`/api/**` 均需请求头 `Authorization: Bearer <token>`；未登录 / 令牌失效返回 `401`，当前角色无权执行返回 `403`。

### 员工管理

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/employees` | 员工列表，支持 `name` / `department` / `status` / `minAge` / `maxAge` / `sortBy(id\|name\|age\|hireDate)` / `sortOrder(asc\|desc)` / `limit`，返回 `{ list, total, stats }`（全部角色） |
| GET | `/api/employees/{id}` | 员工详情（全部角色） |
| POST | `/api/employees` | 入职登记（201，仅 `HR_ADMIN`） |
| PUT | `/api/employees/{id}` | 编辑员工档案（`HR_ADMIN` / `DEPT_MANAGER`） |
| PATCH | `/api/employees/{id}/status` | 办理离职 / 复职，body：`{ status, leaveDate }`（`HR_ADMIN` / `DEPT_MANAGER`） |
| DELETE | `/api/employees/{id}` | 删除员工档案（仅 `HR_ADMIN`） |

### 部门与统计

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/departments` | 部门列表与人数明细（全部角色） |
| POST | `/api/departments` | 新增部门，body：`{ name }`（201，仅 `HR_ADMIN`） |
| DELETE | `/api/departments/{name}` | 删除空部门（部门下仍有员工时拒绝；仅 `HR_ADMIN`） |
| GET | `/api/stats` | 人事总览统计（总人数 / 在职 / 离职 / 平均年龄 / 部门分布等，全部角色） |

### 其他（早期示例）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/persons` | 基础人员列表示例，支持 `name` / `department` / `minAge` / `maxAge` / `sortBy` / `order` / `limit` |
| GET | `/persons/{id}`、`/persons/departments`、`/persons/stats` | 示例详情 / 部门 / 统计 |
| GET | `http://localhost:8099/` | 后端 `public/index.html` 静态演示页 |

> 更完整的字段校验规则、错误码与数据口径说明见 [frontend/README.md](frontend/README.md) 与 [backend/README.md](backend/README.md)。

---

## 数据持久化与重置

- **种子数据**：`backend/src/main/resources/data/employees.json`（40 人、8 个部门、全员在职），随代码入库。
- **运行期数据**：`backend/data/employees.json`、`backend/data/departments.json`，已被 `.gitignore` 忽略。
- **账号数据**：`backend/src/main/resources/data/accounts.json`（演示账号与 SHA-256 密码摘要），随代码入库；`--reset` 不会清空账号。
- **登录会话**：保存在后端内存（默认 720 分钟有效），重启后端后失效。
- **重置数据**：停止后端，删除 `backend/data/` 目录后重新启动，即恢复为种子数据。
- 前端所有写操作（入职、编辑、离职 / 复职、删除、部门增删）都会真实写入上述运行期文件，并受登录角色权限约束。

---