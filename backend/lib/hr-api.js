'use strict';

/**
 * 禾木人事 HR 接口 —— Vercel Serverless 版（Node.js）
 *
 * 与 Spring Boot 后端（backend/src/main/java/com/example/demo）保持同一套接口契约：
 *   POST  /api/auth/login          登录（账号见 src/main/resources/data/accounts.json）
 *   POST  /api/auth/logout         退出登录（无状态令牌，客户端丢弃即可）
 *   GET   /api/auth/me             当前登录用户
 *   GET   /api/employees           员工列表（筛选 / 排序 / limit）
 *   POST  /api/employees           入职登记（仅 HR_ADMIN）
 *   GET   /api/employees/{id}      员工详情
 *   PUT   /api/employees/{id}      编辑档案（HR_ADMIN / DEPT_MANAGER）
 *   PATCH /api/employees/{id}/status  离职 / 复职（HR_ADMIN / DEPT_MANAGER）
 *   DELETE /api/employees/{id}     删除档案（仅 HR_ADMIN）
 *   GET   /api/departments         部门列表与人数明细
 *   POST  /api/departments         新增部门（仅 HR_ADMIN）
 *   DELETE /api/departments/{name} 删除空部门（仅 HR_ADMIN）
 *   GET   /api/stats               人事总览统计
 *
 * 说明：Vercel 函数无法像 Spring Boot 那样把数据写回本地文件，员工 / 部门数据保存在
 * 当前函数实例内存中（从种子数据初始化，冷启动后恢复为种子数据）；
 * 登录令牌改为 HMAC 签名的无状态令牌，多实例之间可互相校验。
 */

const crypto = require('crypto');

const seedEmployees = require('../src/main/resources/data/employees.json');
const seedAccounts = require('../src/main/resources/data/accounts.json');

const STATUS_ACTIVE = '在职';
const STATUS_RESIGNED = '离职';

const ROLES = {
  HR_ADMIN: { roleName: '人事管理员', roleEn: 'People Ops', roleDesc: '员工档案、组织架构与数据导出全部权限' },
  DEPT_MANAGER: { roleName: '部门经理', roleEn: 'Dept Manager', roleDesc: '可查看全部数据，可编辑员工档案与办理离职/复职' },
  EMPLOYEE: { roleName: '普通员工', roleEn: 'Staff', roleDesc: '仅可查看工作台、员工、部门与数据洞察' },
};

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_PATTERN = /^[0-9+\-\s]{6,20}$/;
const MIN_AGE = 16;
const MAX_AGE = 80;
const ALLOWED_SORT_FIELDS = new Set(['id', 'name', 'age', 'hireDate']);

const TOKEN_TTL_MINUTES = Number(process.env.APP_AUTH_TOKEN_TTL_MINUTES || 720);
const TOKEN_SECRET = process.env.APP_AUTH_SECRET || 'hemu-hr-vercel-demo-secret';

// ─── 统一异常与响应 ─────────────────────────────────────────────

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const badRequest = (message) => new ApiError(400, message);
const unauthorized = (message) => new ApiError(401, message);
const forbidden = (message) => new ApiError(403, message);
const notFound = (message) => new ApiError(404, message);
const conflict = (message) => new ApiError(409, message);

const ok = (data) => ({ code: 0, message: 'ok', data });

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

// ─── 数据存储（种子数据 + 实例内存） ─────────────────────────────

function normalizeEmployee(raw) {
  const status = raw.status == null || String(raw.status).trim() === ''
    ? STATUS_ACTIVE
    : String(raw.status).trim();
  return {
    id: Number(raw.id),
    name: raw.name,
    department: raw.department,
    position: raw.position,
    age: Number(raw.age),
    email: raw.email,
    hireDate: raw.hireDate,
    phone: raw.phone == null ? '' : String(raw.phone).trim(),
    status,
    leaveDate: raw.leaveDate == null ? '' : String(raw.leaveDate).trim(),
  };
}

function createStore() {
  const employees = seedEmployees.map(normalizeEmployee);
  const departmentSet = new Set();
  for (const employee of employees) {
    if (employee.department) departmentSet.add(employee.department);
  }
  return { employees, departments: [...departmentSet].sort() };
}

function getStore() {
  if (!globalThis.__hemuHrStore) {
    globalThis.__hemuHrStore = createStore();
  }
  return globalThis.__hemuHrStore;
}

// ─── 账号与令牌 ────────────────────────────────────────────────

const accountsByUsername = new Map(
  seedAccounts
    .filter((account) => account && account.username && String(account.username).trim())
    .map((account) => [String(account.username).trim().toLowerCase(), account]),
);

function toUserProfile(account) {
  const meta = ROLES[account.role] || {};
  return {
    username: account.username,
    name: account.name,
    role: account.role,
    roleName: meta.roleName || '',
    roleEn: meta.roleEn || '',
    roleDesc: meta.roleDesc || '',
    avatar: account.avatar,
    email: account.email,
    department: account.department,
    position: account.position,
  };
}

function sha256Hex(raw) {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function passwordMatches(account, rawPassword) {
  if (!account || !account.passwordHash || rawPassword == null) return false;
  const actual = Buffer.from(sha256Hex(rawPassword), 'utf8');
  const expected = Buffer.from(account.passwordHash, 'utf8');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function signToken(username) {
  const payload = {
    sub: username,
    exp: Math.floor(Date.now() / 1000) + Math.round(TOKEN_TTL_MINUTES * 60),
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  return `${body}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  const actualBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload || typeof payload.sub !== 'string') return null;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch (error) {
    return null;
  }
}

function login(username, password) {
  const key = username == null ? '' : String(username).trim().toLowerCase();
  if (!key || password == null || String(password) === '') {
    throw badRequest('请输入用户名和密码');
  }
  const account = accountsByUsername.get(key);
  if (!account || !passwordMatches(account, String(password))) {
    throw unauthorized('用户名或密码错误');
  }
  return { token: signToken(account.username), user: toUserProfile(account) };
}

function authenticate(req) {
  const header = req.headers && (req.headers.authorization || req.headers.Authorization);
  const token = typeof header === 'string' && header.startsWith('Bearer ')
    ? header.slice('Bearer '.length).trim()
    : '';
  const payload = verifyToken(token);
  if (!payload) {
    throw unauthorized('未登录或登录已过期，请重新登录');
  }
  const account = accountsByUsername.get(payload.sub.trim().toLowerCase());
  if (!account) {
    throw unauthorized('未登录或登录已过期，请重新登录');
  }
  return { user: toUserProfile(account), token };
}

/** 权限矩阵（与 Spring Boot AuthInterceptor 保持一致） */
function assertAllowed(user, method, pathname) {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
  if (pathname.startsWith('/api/auth/')) return;
  if (user.role === 'HR_ADMIN') return;
  if (
    user.role === 'DEPT_MANAGER'
    && pathname.startsWith('/api/employees/')
    && (method === 'PUT' || method === 'PATCH')
  ) {
    return;
  }
  throw forbidden(`当前角色（${user.roleName}）无权执行此操作`);
}

// ─── 通用校验工具 ──────────────────────────────────────────────

function trim(value) {
  return value == null ? '' : String(value).trim();
}

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function parseDate(value, fieldLabel) {
  if (!value) {
    throw badRequest(`${fieldLabel}不能为空`);
  }
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!matched) {
    throw badRequest(`${fieldLabel}格式应为 YYYY-MM-DD`);
  }
  const year = Number(matched[1]);
  const month = Number(matched[2]);
  const day = Number(matched[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    throw badRequest(`${fieldLabel}格式应为 YYYY-MM-DD`);
  }
  return value;
}

function parseInteger(value, label) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const text = String(value).trim();
  if (!/^-?\d+$/.test(text)) {
    throw badRequest(label ? `${label}格式不正确` : '请求参数格式不正确');
  }
  return Number(text);
}

function compareTextIgnoreCase(left, right) {
  const a = String(left).toLowerCase();
  const b = String(right).toLowerCase();
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

// ─── 员工业务逻辑 ──────────────────────────────────────────────

function validateAndBuildEmployee(selfId, request, fallbackLeaveDate) {
  const store = getStore();
  if (request == null || typeof request !== 'object' || Array.isArray(request)) {
    throw badRequest('请求体不能为空');
  }

  const name = trim(request.name);
  if (!name) throw badRequest('姓名不能为空');
  if (name.length > 30) throw badRequest('姓名不能超过 30 个字符');

  const department = trim(request.department);
  if (!department) throw badRequest('所属部门不能为空');
  if (!store.departments.includes(department)) {
    throw badRequest(`部门不存在，请先创建部门：${department}`);
  }

  const position = trim(request.position);
  if (!position) throw badRequest('职位不能为空');
  if (position.length > 30) throw badRequest('职位不能超过 30 个字符');

  if (request.age === undefined || request.age === null || request.age === '') {
    throw badRequest('年龄不能为空');
  }
  const age = Number(request.age);
  if (!Number.isInteger(age)) throw badRequest('请求参数格式不正确');
  if (age < MIN_AGE || age > MAX_AGE) {
    throw badRequest(`年龄需在 ${MIN_AGE} ~ ${MAX_AGE} 之间`);
  }

  const email = trim(request.email);
  if (!email) throw badRequest('邮箱不能为空');
  if (!EMAIL_PATTERN.test(email)) throw badRequest('邮箱格式不正确');
  const emailUsed = store.employees.some(
    (employee) => employee.id !== selfId && employee.email.toLowerCase() === email.toLowerCase(),
  );
  if (emailUsed) throw conflict(`邮箱已被使用：${email}`);

  const hireDate = parseDate(trim(request.hireDate), '入职日期');

  const phone = trim(request.phone);
  if (phone && !PHONE_PATTERN.test(phone)) throw badRequest('手机号格式不正确');

  let status = trim(request.status);
  if (!status) status = STATUS_ACTIVE;
  if (status !== STATUS_ACTIVE && status !== STATUS_RESIGNED) {
    throw badRequest('状态只能为 在职 或 离职');
  }

  let leaveDate = '';
  if (status === STATUS_RESIGNED) {
    const input = trim(request.leaveDate);
    leaveDate = input ? parseDate(input, '离职日期') : fallbackLeaveDate;
    if (leaveDate < hireDate) throw badRequest('离职日期不能早于入职日期');
  }

  return {
    id: selfId,
    name,
    department,
    position,
    age,
    email,
    hireDate,
    phone,
    status,
    leaveDate,
  };
}

function computeStats(filtered) {
  if (filtered.length === 0) {
    return {
      count: 0,
      avgAge: 0,
      minAge: 0,
      maxAge: 0,
      activeCount: 0,
      resignedCount: 0,
      departments: [],
    };
  }
  const count = filtered.length;
  const totalAge = filtered.reduce((sum, employee) => sum + employee.age, 0);
  const avgAge = Math.round((totalAge * 10) / count) / 10;
  const ages = filtered.map((employee) => employee.age);
  const activeCount = filtered.filter((employee) => employee.status === STATUS_ACTIVE).length;
  const departments = [...new Set(filtered.map((employee) => employee.department))].sort();
  return {
    count,
    avgAge,
    minAge: Math.min(...ages),
    maxAge: Math.max(...ages),
    activeCount,
    resignedCount: count - activeCount,
    departments,
  };
}

function listEmployees(searchParams) {
  const store = getStore();
  const name = trim(searchParams.get('name'));
  const department = trim(searchParams.get('department'));
  const status = trim(searchParams.get('status'));
  const minAge = parseInteger(searchParams.get('minAge'));
  const maxAge = parseInteger(searchParams.get('maxAge'));
  const limit = parseInteger(searchParams.get('limit'));
  const sortBy = searchParams.get('sortBy') || 'id';
  const sortOrder = searchParams.get('sortOrder') || 'asc';

  const filtered = store.employees.filter((employee) => {
    if (name && !employee.name.toLowerCase().includes(name.toLowerCase())) return false;
    if (department && department !== '全部部门' && employee.department !== department) return false;
    if (status && status !== '全部' && status !== '全部状态' && employee.status !== status) return false;
    if (minAge != null && employee.age < minAge) return false;
    if (maxAge != null && employee.age > maxAge) return false;
    return true;
  });

  const total = filtered.length;
  const stats = computeStats(filtered);

  const safeSortBy = ALLOWED_SORT_FIELDS.has(sortBy) ? sortBy : 'id';
  const sorted = [...filtered].sort((left, right) => {
    let compared;
    if (safeSortBy === 'name') compared = compareTextIgnoreCase(left.name, right.name);
    else if (safeSortBy === 'age') compared = left.age - right.age;
    else if (safeSortBy === 'hireDate') {
      compared = left.hireDate < right.hireDate ? -1 : left.hireDate > right.hireDate ? 1 : 0;
    } else compared = left.id - right.id;
    return sortOrder.toLowerCase() === 'desc' ? -compared : compared;
  });

  const list = limit != null && limit > 0 ? sorted.slice(0, limit) : sorted;
  return ok({ list, total, stats });
}

function findEmployeeIndex(id) {
  const store = getStore();
  const index = store.employees.findIndex((employee) => employee.id === id);
  if (index < 0) throw notFound(`未找到对应员工，编号：${id}`);
  return index;
}

function createEmployee(request) {
  const store = getStore();
  const normalized = validateAndBuildEmployee(0, request, todayString());
  const newId = store.employees.reduce((max, employee) => Math.max(max, employee.id), 0) + 1;
  const created = { ...normalized, id: newId };
  store.employees.push(created);
  return { status: 201, body: ok(created) };
}

function updateEmployee(id, request) {
  const store = getStore();
  const index = findEmployeeIndex(id);
  const existing = store.employees[index];
  const fallbackLeaveDate = existing.status === STATUS_RESIGNED && existing.leaveDate !== ''
    ? existing.leaveDate
    : todayString();
  const normalized = validateAndBuildEmployee(id, request, fallbackLeaveDate);
  store.employees[index] = { ...normalized, id };
  return ok(store.employees[index]);
}

function changeEmployeeStatus(id, request) {
  const store = getStore();
  const index = findEmployeeIndex(id);
  const existing = store.employees[index];
  const targetStatus = request == null || request.status == null ? '' : String(request.status).trim();
  if (targetStatus !== STATUS_ACTIVE && targetStatus !== STATUS_RESIGNED) {
    throw badRequest('状态只能为 在职 或 离职');
  }

  let leaveDate = '';
  if (targetStatus === STATUS_RESIGNED) {
    const input = request.leaveDate == null ? '' : String(request.leaveDate).trim();
    leaveDate = input ? parseDate(input, '离职日期') : todayString();
    if (leaveDate < existing.hireDate) {
      throw badRequest('离职日期不能早于入职日期');
    }
  }

  const updated = { ...existing, status: targetStatus, leaveDate };
  store.employees[index] = updated;
  return ok(updated);
}

function deleteEmployee(id) {
  const store = getStore();
  const index = findEmployeeIndex(id);
  store.employees.splice(index, 1);
  return ok({ deletedId: id });
}

function countByDepartment(departmentName) {
  return getStore().employees.filter((employee) => employee.department === departmentName).length;
}

// ─── 部门与统计 ────────────────────────────────────────────────

function listDepartments() {
  const store = getStore();
  const details = store.departments.map((name) => ({
    name,
    employeeCount: countByDepartment(name),
  }));
  return ok({ departments: [...store.departments], details });
}

function addDepartment(body) {
  const store = getStore();
  const trimmed = body == null ? '' : trim(body.name);
  if (!trimmed) throw badRequest('部门名称不能为空');
  if (trimmed.length > 30) throw badRequest('部门名称不能超过 30 个字符');
  if (store.departments.includes(trimmed)) throw conflict(`部门已存在：${trimmed}`);
  store.departments.push(trimmed);
  store.departments.sort();
  return { status: 201, body: ok({ name: trimmed }) };
}

function deleteDepartment(name) {
  const store = getStore();
  const trimmed = trim(name);
  const count = countByDepartment(trimmed);
  if (count > 0) {
    throw badRequest(`该部门下仍有 ${count} 名员工，无法删除`);
  }
  const index = store.departments.indexOf(trimmed);
  if (index < 0) throw notFound(`部门不存在：${trimmed}`);
  store.departments.splice(index, 1);
  return ok({ deleted: trimmed });
}

function overviewStats() {
  const store = getStore();
  const all = store.employees;
  const active = all.filter((employee) => employee.status === STATUS_ACTIVE).length;
  const totalAge = all.reduce((sum, employee) => sum + employee.age, 0);
  const avgAge = all.length === 0 ? 0 : Math.round((totalAge * 10) / all.length) / 10;
  const ages = all.map((employee) => employee.age);
  const yearPrefix = `${new Date().getFullYear()}-`;
  const newHiresThisYear = all.filter(
    (employee) => employee.hireDate && employee.hireDate.startsWith(yearPrefix),
  ).length;

  const departmentCounts = {};
  for (const department of store.departments) {
    departmentCounts[department] = all.filter(
      (employee) => employee.department === department,
    ).length;
  }

  return ok({
    total: all.length,
    active,
    resigned: all.length - active,
    avgAge,
    minAge: all.length ? Math.min(...ages) : 0,
    maxAge: all.length ? Math.max(...ages) : 0,
    newHiresThisYear,
    departmentCounts,
  });
}

// ─── 请求体解析 ────────────────────────────────────────────────

async function readJsonBody(req) {
  let raw;
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') raw = req.body;
    else if (Buffer.isBuffer(req.body)) raw = req.body.toString('utf8');
    else return req.body;
  } else {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    raw = Buffer.concat(chunks).toString('utf8');
  }
  if (!raw || !raw.trim()) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw badRequest('请求参数格式不正确');
  }
}

// ─── 路由 ─────────────────────────────────────────────────────

async function route(req, url, pathname) {
  const method = (req.method || 'GET').toUpperCase();

  if (!pathname.startsWith('/api/')) {
    throw notFound('接口不存在');
  }

  // 登录接口无需令牌
  if (pathname === '/api/auth/login') {
    if (method !== 'POST') throw new ApiError(405, 'Method Not Allowed');
    const body = await readJsonBody(req);
    if (body == null || typeof body !== 'object' || Array.isArray(body)) {
      throw badRequest('请求体不能为空');
    }
    return ok(login(body.username, body.password));
  }

  const { user } = authenticate(req);
  assertAllowed(user, method, pathname);

  if (pathname === '/api/auth/logout') {
    if (method !== 'POST') throw new ApiError(405, 'Method Not Allowed');
    // 无状态令牌：服务端无需注销，前端清除本地令牌即可
    return ok({ loggedOut: true });
  }

  if (pathname === '/api/auth/me') {
    if (method !== 'GET') throw new ApiError(405, 'Method Not Allowed');
    return ok(user);
  }

  if (pathname === '/api/employees') {
    if (method === 'GET') return listEmployees(url.searchParams);
    if (method === 'POST') return createEmployee(await readJsonBody(req));
    throw new ApiError(405, 'Method Not Allowed');
  }

  const employeeStatusMatch = /^\/api\/employees\/([^/]+)\/status$/.exec(pathname);
  if (employeeStatusMatch) {
    if (method !== 'PATCH') throw new ApiError(405, 'Method Not Allowed');
    const id = parseInteger(decodeURIComponent(employeeStatusMatch[1]));
    if (id == null) throw badRequest('请求参数格式不正确');
    return changeEmployeeStatus(id, await readJsonBody(req));
  }

  const employeeMatch = /^\/api\/employees\/([^/]+)$/.exec(pathname);
  if (employeeMatch) {
    const id = parseInteger(decodeURIComponent(employeeMatch[1]));
    if (id == null) throw badRequest('请求参数格式不正确');
    if (method === 'GET') {
      const store = getStore();
      const employee = store.employees.find((item) => item.id === id);
      if (!employee) throw notFound(`未找到对应员工，编号：${id}`);
      return ok(employee);
    }
    if (method === 'PUT') return updateEmployee(id, await readJsonBody(req));
    if (method === 'DELETE') return deleteEmployee(id);
    throw new ApiError(405, 'Method Not Allowed');
  }

  if (pathname === '/api/departments') {
    if (method === 'GET') return listDepartments();
    if (method === 'POST') return addDepartment(await readJsonBody(req));
    throw new ApiError(405, 'Method Not Allowed');
  }

  const departmentMatch = /^\/api\/departments\/([^/]+)$/.exec(pathname);
  if (departmentMatch) {
    if (method !== 'DELETE') throw new ApiError(405, 'Method Not Allowed');
    return deleteDepartment(decodeURIComponent(departmentMatch[1]));
  }

  if (pathname === '/api/stats') {
    if (method !== 'GET') throw new ApiError(405, 'Method Not Allowed');
    return overviewStats();
  }

  throw notFound('接口不存在');
}

// ─── 入口：兼容 Vercel Node.js Function 与本地模拟调用 ──────────

async function handleRequest(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const url = new URL(req.url || '/', 'http://localhost');
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

  try {
    const result = await route(req, url, pathname);
    if (result && typeof result.status === 'number' && result.body) {
      sendJson(res, result.status, result.body);
    } else {
      sendJson(res, 200, result);
    }
  } catch (error) {
    if (error instanceof ApiError) {
      sendJson(res, error.status, { code: error.status, message: error.message, data: null });
      return;
    }
    console.error('[hr-api] 未捕获异常:', error);
    sendJson(res, 500, { code: 500, message: '服务器内部错误', data: null });
  }
}

module.exports = handleRequest;
module.exports.handleRequest = handleRequest;
module.exports.ApiError = ApiError;
