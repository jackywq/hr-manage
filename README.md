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
│  /dashboard  工作台           │◄──────►│  dev proxy: /api → :8099     │
│  /employees  员工管理         │        │  dev:  http://localhost:8000 │
│  /departments 部门管理        │        │  build: frontend/dist/       │
│  /analytics  数据洞察         │        └──────────────┬───────────────┘
└──────────────────────────────┘                       │ REST /api
                                                       ▼
                                          ┌──────────────────────────────┐
                                          │  backend/  Spring Boot :8099 │
                                          │  Controller → Service        │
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

---

## 功能概览

- **工作台**：员工总数、在职人数、本年新入职、平均年龄；部门人员分布、在职率环形图、最近入职名单、年龄结构。
- **员工管理**：服务端搜索（防抖）、部门 / 在职状态 / 年龄区间筛选与排序、分页；入职登记、查看档案、编辑、办理离职 / 复职、删除。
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
├── README.md                # 项目总览（本文件）
├── frontend/                # 前端（React + Umi）
│   ├── .umirc.ts            # 路由、dev proxy、mfsu 配置
│   ├── package.json
│   ├── README.md            # 前端详细文档
│   └── src/
│       ├── pages/           # dashboard / employees / departments / analytics / 404
│       ├── components/      # 图表、通用组件、员工抽屉与弹窗
│       ├── contexts/        # 全局数据上下文（HrProvider）
│       ├── services/        # HTTP 封装与接口方法
│       ├── layouts/         # 应用外壳与导航
│       ├── utils/           # 格式化与统计计算
│       ├── types/           # TypeScript 类型
│       └── styles/          # 全局样式与共享样式
└── backend/                 # 后端（Spring Boot + Gradle）
    ├── build.gradle
    ├── gradlew / gradlew.bat
    ├── README.md            # 后端详细文档（含接口清单）
    ├── overview.md          # 能力概览
    ├── 后端数据设计说明.md    # 数据模型与设计说明
    ├── public/index.html    # 早期人员总览静态演示页（:8099/ 可直接访问）
    ├── api/persons.js       # Vercel Serverless 演示接口
    └── src/main/
        ├── java/com/example/demo/
        │   ├── DemoApplication.java
        │   ├── EmployeeController / EmployeeService / Employee / EmployeeRequest / StatusChangeRequest
        │   ├── DepartmentController / DepartmentService
        │   ├── GlobalExceptionHandler / ApiException / ApiResponse
        │   └── PersonController / Person（早期人员列表示例）
        └── resources/
            ├── application.properties   # 端口 8099、数据文件路径、静态资源目录
            └── data/employees.json      # 种子数据（40 人 / 8 部门）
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

### 1. 启动后端（端口 8099）

```bash
cd backend
./gradlew bootRun
```

也可在 IntelliJ IDEA 中直接运行 `DemoApplication`。启动成功后：

```bash
curl http://localhost:8099/api/stats
```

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

### 员工管理

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/employees` | 员工列表，支持 `name` / `department` / `status` / `minAge` / `maxAge` / `sortBy(id\|name\|age\|hireDate)` / `sortOrder(asc\|desc)` / `limit`，返回 `{ list, total, stats }` |
| GET | `/api/employees/{id}` | 员工详情 |
| POST | `/api/employees` | 入职登记（201） |
| PUT | `/api/employees/{id}` | 编辑员工档案 |
| PATCH | `/api/employees/{id}/status` | 办理离职 / 复职，body：`{ status, leaveDate }` |
| DELETE | `/api/employees/{id}` | 删除员工档案 |

### 部门与统计

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/departments` | 部门列表与人数明细 |
| POST | `/api/departments` | 新增部门，body：`{ name }`（201） |
| DELETE | `/api/departments/{name}` | 删除空部门（部门下仍有员工时拒绝） |
| GET | `/api/stats` | 人事总览统计（总人数 / 在职 / 离职 / 平均年龄 / 部门分布等） |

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
- **重置数据**：停止后端，删除 `backend/data/` 目录后重新启动，即恢复为种子数据。
- 前端所有写操作（入职、编辑、离职 / 复职、删除、部门增删）都会真实写入上述运行期文件。

---

## Git 仓库说明

`hr-manage/` 根目录已初始化为统一的 Git 仓库（分支 `master`），前端与后端均纳入同一仓库管理：

- 已移除 `backend/.git` 与 `frontend/.git` 两个嵌套仓库，避免子目录被当作 gitlink 而非普通文件追踪；
- 根目录 `.gitignore` / `.gitattributes` 同时作用于 `frontend/` 与 `backend/`，源码文件已全部 `git add` 暂存，可直接提交：

```bash
git commit -m "init: 禾木人事管理系统"
```

后端原有的提交历史仍保留在 GitHub 远程仓库 `jackywq/java-spring-project` 中。

---

## 常见问题

**Q：提示「无法连接后端服务，请确认 Spring Boot 服务已在 8099 端口启动」？**
A：确认后端已启动且 `curl http://localhost:8099/api/stats` 正常；若后端改了端口，同步修改 `frontend/.umirc.ts` 中 `proxy` 的 `target` 并重启前端。

**Q：前端报错 `Module ... does not exist in container`？**
A：这是 Umi MFSU（Module Federation）缓存问题。项目已通过 `mfsu: false` 规避；如仍出现，删除 `frontend/node_modules/.cache` 与 `frontend/src/.umi` 后重启，并避免同时运行多个 dev 实例。

**Q：TypeScript 提示 `Module '"umi"' has no exported member ...`？**
A：Umi 类型文件未生成，在 `frontend/` 下执行一次 `npx umi setup`。

**Q：后端首次启动报错找不到数据文件？**
A：确认 `backend/src/main/resources/data/employees.json` 存在；`backend/data/` 会自动创建，无需手动准备。
