# 禾木人事 · HR 管理系统

基于 **React + Umi** 的人事管理系统前端，对接 Spring Boot 后端（`java-spring-project`，默认运行在 `http://localhost:8099`），覆盖员工全生命周期管理、组织架构维护与人力数据洞察。

---

## 功能特性

### 登录与角色权限（`/login`）
- 独立登录页：左侧品牌介绍、右侧账号密码表单，支持密码显示切换与错误提示；演示账号卡片一键填充
- 登录态：token 存于 `localStorage`，刷新后自动调用 `/api/auth/me` 恢复；未登录访问业务页面自动跳转 `/login?redirect=...`，登录后回到目标页面
- 401 处理：接口返回 401 时自动清理登录态并回到登录页
- 顶栏账号菜单：展示账号 / 角色 / 部门 / 邮箱与权限说明，支持退出登录（后端令牌同步失效）
- 按角色控制操作入口：人事管理员（HR_ADMIN）全部权限；部门经理（DEPT_MANAGER）可编辑档案、办理离职 / 复职、导出数据；普通员工（EMPLOYEE）只读

### 工作台（`/dashboard`）
- 问候 Hero 区与快捷入口（办理入职 / 查看员工名册）
- 核心指标卡：员工总数、在职员工（含在职率进度条）、本年新入职、平均年龄
- 部门人员分布条形图、人员状态环形图（在职 / 离职）
- 最近入职名单与年龄结构柱状图

### 员工管理（`/employees`）
- 服务端筛选与排序：按姓名搜索（320ms 防抖）、部门、在职状态、年龄区间；按工号 / 姓名 / 年龄 / 入职日期升降序
- 客户端分页，每页条数可选 6 / 8 / 12 / 20
- 入职登记、查看档案、编辑信息、办理离职 / 复职、删除档案
- 筛选结果概览：当前结果人数、在职 / 离职、平均年龄、年龄跨度、涉及部门
- 支持 URL 参数初始化筛选（`department` / `status` / `sortBy` / `sortOrder` / `minAge` / `maxAge`），以及 `action=create` 直接打开入职登记

### 部门管理（`/departments`）
- 组织概览：部门总数、在册员工、平均部门规模、最大部门
- 部门卡片：人数与占比、在职 / 离职、平均年龄、平均司龄、成员查看入口
- 新增部门（重名校验），删除空部门；非空部门禁止删除并给出提示
- 点击「查看成员」跳转至员工名册并自动应用部门筛选

### 数据洞察（`/analytics`）
- 分析范围切换：全员 / 在职 / 离职，支持按部门筛选与重置视图
- 核心指标：分析人数、平均年龄（含中位数与区间）、平均司龄（含最长司龄）、资深员工（司龄 ≥ 5 年）
- 可视化图表：年龄结构、司龄分布、部门人数排行、入职年份趋势
- 部门画像表格：人数、在职、离职、在职率、平均年龄、平均司龄
- 导出当前视图为 CSV（带 UTF-8 BOM，兼容 Excel）

---

## 技术栈

| 类别 | 选型 |
|---|---|
| 框架 | React 18 + Umi 4 |
| 语言 | TypeScript 5 |
| 组件库 | Ant Design 5 |
| 图标 | lucide-react |
| 日期 | dayjs（中文 locale） |
| 样式 | Less Modules + 全局 CSS 变量 |
| 图表 | 自研 SVG / CSS 图表组件（DonutChart、BarList、ColumnChart） |

---

## 目录结构

```
hr-manage
├── .umirc.ts                      # Umi 配置：路由、dev proxy、标题
├── tsconfig.json                  # TS 配置（@/*、@@/* 路径别名）
├── typings.d.ts                   # Less Modules 等类型声明
├── package.json
└── src
    ├── app.tsx                    # 运行时配置（dayjs 中文、rootContainer 包裹 AuthProvider）
    ├── theme.ts                   # Ant Design 主题配置（登录页与布局共用）
    ├── global.less                # 全局样式、CSS 变量、AntD 细节覆盖
    ├── constants.ts               # 部门配色、图表色板、分页选项、角色权限矩阵、演示账号等常量
    ├── types/hr.ts                # 员工 / 统计 / 部门等类型定义
    ├── types/auth.ts              # 角色 / 权限 / 当前用户 / 登录参数类型
    ├── services
    │   ├── http.ts                # fetch 封装（自动携带 Bearer token、401 统一处理）、ApiError
    │   ├── auth.ts                # 登录 / 登出 / 当前用户接口与 token 存取
    │   └── hr.ts                  # 员工 / 统计 / 部门接口封装
    ├── contexts
    │   ├── auth-context.tsx       # 鉴权上下文（登录态、login/logout、can 权限判断）
    │   └── hr-context.tsx         # 全局数据上下文（总览、部门、增删改方法）
    ├── layouts
    │   ├── AppLayout.tsx          # 应用外壳：路由守卫、侧边导航、顶栏、账号菜单、移动端抽屉
    │   └── AppLayout.less
    ├── components
    │   ├── charts/                # DonutChart / BarList / ColumnChart
    │   ├── common/                # BrandMark / StatusPill / EmployeeAvatar / DeptBadge / EmptyState / ErrorState
    │   └── employee/              # EmployeeFormDrawer / StatusChangeModal / EmployeeDetailDrawer
    ├── pages
    │   ├── login/                 # 登录页
    │   ├── dashboard/             # 工作台
    │   ├── employees/             # 员工管理
    │   ├── departments/           # 部门管理
    │   ├── analytics/             # 数据洞察
    │   └── 404.tsx                # 404 页面
    ├── styles/page.less           # 页面级共享样式
    └── utils
        ├── format.ts              # 日期、司龄、头像、数字与百分比格式化
        └── analytics.ts           # 年龄 / 司龄分段、部门统计、入职年份趋势
```

---

## 快速开始

### 1. 启动后端

确保 Spring Boot 后端项目已在 `8099` 端口运行：

```bash
cd /Users/wangquan/Documents/study/java案例/java-spring-project
# 按后端项目自身方式启动，确认以下地址可访问：
curl http://localhost:8099/api/stats
```

### 2. 启动前端

```bash
cd /Users/wangquan/Documents/study/java案例/hr-manage
npm install
npm run dev
```

浏览器访问 <http://localhost:8000>。

> 后端未配置 CORS，前端统一通过相对路径 `/api` 请求，由 Umi dev proxy 转发至 `http://localhost:8099`，配置位于 `.umirc.ts` 的 `proxy` 字段。如后端地址或端口变化，修改该字段即可。

### 3. 常用脚本

| 命令 | 说明 |
|---|---|
| `npm run dev` | 启动开发服务器（端口 8000，含 `/api` 代理） |
| `npm run build` | 生产构建，产物输出至 `dist/` |
| `npm run preview` | 本地预览构建产物 |
| `npm run typecheck` | TypeScript 类型检查 |

---

## 后端接口对接

统一响应结构：`{ code, message, data }`，`code === 0` 表示成功；错误时 `code` 为 HTTP 状态码、`data` 为 `null`。

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/auth/login` | 登录，body：`{ username, password }`，返回 `{ token, user }` |
| POST | `/api/auth/logout` | 退出登录，使当前令牌失效 |
| GET | `/api/auth/me` | 获取当前登录用户信息 |
| GET | `/api/employees` | 员工列表，支持 `name` / `department` / `status` / `minAge` / `maxAge` / `sortBy(id\|name\|age\|hireDate)` / `sortOrder(asc\|desc)` / `limit`，返回 `{ list, total, stats }` |
| GET | `/api/employees/{id}` | 员工详情 |
| POST | `/api/employees` | 新增员工（201，仅 HR_ADMIN） |
| PUT | `/api/employees/{id}` | 更新员工（HR_ADMIN / DEPT_MANAGER） |
| PATCH | `/api/employees/{id}/status` | 变更在职状态，body：`{ status, leaveDate }`（HR_ADMIN / DEPT_MANAGER） |
| DELETE | `/api/employees/{id}` | 删除员工（仅 HR_ADMIN） |
| GET | `/api/stats` | 全局概览统计 |
| GET | `/api/departments` | 部门列表与人数明细 |
| POST | `/api/departments` | 新增部门，body：`{ name }`（201，仅 HR_ADMIN） |
| DELETE | `/api/departments/{name}` | 删除空部门（仅 HR_ADMIN） |

> 除登录接口外，所有请求均自动携带 `Authorization: Bearer <token>`；未登录 / 令牌失效返回 401，角色无权返回 403。

演示账号：`hr_admin / hr123456`（人事管理员）、`dept_manager / manager123`（部门经理）、`employee / employee123`（普通员工），登录页可点击卡片自动填充。

**员工字段**：`id`、`name`、`department`、`position`、`age`、`email`、`phone`、`hireDate`、`status`（`在职` / `离职`）、`leaveDate`。

**校验规则**（前后端保持一致）：
- 姓名、职位不超过 30 个字符
- 年龄 16 ~ 80 岁
- 邮箱格式正确且唯一（重复返回 409）
- 手机号选填，6 ~ 20 位数字 / `+` / `-` / 空格
- 所属部门必须存在
- 离职日期不得早于入职日期

---

## 口径与实现说明

- **分页**：后端不支持 offset 分页，采用「服务端筛选 / 排序 / 统计 + 客户端分页」；统计信息直接使用接口返回的 `stats`，保证前后端口径一致。
- **部门人数**：包含在职与离职档案，与后端 `countByDepartment` 口径一致；仅空部门允许删除。
- **司龄**：在职员工算至今天，离职员工算至 `leaveDate`；不足 1 个月显示为「不足 1 个月」。
- **年龄分段**：16–24、25–34、35–44、45–54、55 岁以上。
- **司龄分段**：1 年以内、1–3 年、3–5 年、5–8 年、8 年以上。
- **编辑离职员工**：提交时保留原 `status` 与 `leaveDate`，避免被后端重置为在职；恢复在职需使用「办理复职」。
- **新增员工后**：自动重置筛选、按工号倒序并回到第一页，确保新员工出现在首位。

---

## 交互与响应式

- **桌面端（≥ 1101px）**：固定左侧导航栏 + 顶栏面包屑 / 日期 / 账号菜单（点击展开账号信息与退出登录）
- **平板与移动端（≤ 1100px）**：隐藏侧栏，改用汉堡按钮 + Ant Design Drawer 导航
- **员工列表（≤ 960px）**：表格自动切换为移动端卡片列表
- **权限可见性**：无权限的操作入口（入职登记、编辑、离职 / 复职、删除、部门增删、导出）不渲染；后端仍会拦截越权请求（403）
- 所有写操作均有加载态、成功提示与后端错误消息透出；列表提供骨架屏、空状态与错误重试
- 异步请求均使用 `AbortController`，筛选变化时取消过期请求
- 支持 `prefers-reduced-motion`，遵循无障碍语义（`aria-pressed`、`role="progressbar"`、按钮 `aria-label` 等）

---

## 常见问题

**Q：页面提示「无法连接后端服务，请确认 Spring Boot 服务已在 8099 端口启动」？**
A：先确认后端已启动且 `curl http://localhost:8099/api/stats` 返回正常；若后端端口不同，修改 `.umirc.ts` 中的 proxy target 后重启 `npm run dev`。

**Q：TypeScript 提示 `Module '"umi"' has no exported member ...`？**
A：Umi 的类型文件尚未生成，执行一次 `npx umi setup` 即可。

**Q：页面报错 `Module ... does not exist in container`（MFSU / Module Federation 容器错误）？**
A：项目已在 `.umirc.ts` 中关闭 MFSU（`mfsu: false`）以规避该问题。如仍出现，删除 `node_modules/.cache` 与 `src/.umi` 后重启 `npm run dev`，并确保同一项目只运行一个 dev 实例。

**Q：测试中写入的数据保存在哪里？**
A：写操作会真实持久化到后端的 `data/employees.json` 与 `data/departments.json`，联调后可按需清理。
