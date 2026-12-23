import type { Permission, Role } from '@/types/auth';

export const DEPT_COLORS = [
  '#1F5C47',
  '#E0784B',
  '#D5A640',
  '#4C6FA8',
  '#8A5A83',
  '#2F8580',
  '#B65C6A',
  '#7C8B4E',
  '#5E6B7A',
  '#B07B4F',
];

export const CHART_COLORS = ['#1F5C47', '#E0784B', '#D5A640', '#4C6FA8', '#8A5A83', '#2F8580'];

export const AVATAR_TONES = [
  { bg: '#E4EFE9', fg: '#1F5C47' },
  { bg: '#FBEAE0', fg: '#B4532A' },
  { bg: '#E7ECF8', fg: '#3D4E9A' },
  { bg: '#F4EBF6', fg: '#7B4B8A' },
  { bg: '#FAF1D8', fg: '#8B6416' },
  { bg: '#E2F0F4', fg: '#21677A' },
  { bg: '#F8E6EA', fg: '#9C3F52' },
];

export const STATUS_COLOR = {
  在职: { bg: '#E6F3EC', fg: '#1F6B4A', dot: '#2E8B61' },
  离职: { bg: '#F3EFEC', fg: '#7E6A62', dot: '#A9958C' },
};

export const EMPLOYEE_PAGE_SIZE_OPTIONS = [6, 8, 12, 20];

export const AUTH_TOKEN_KEY = 'hemu-hr-token';
export const AUTH_UNAUTHORIZED_EVENT = 'hemu-hr:unauthorized';

/** 角色 → 可执行操作，与后端 AuthInterceptor 权限矩阵保持一致 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  HR_ADMIN: [
    'employee:create',
    'employee:edit',
    'employee:status',
    'employee:delete',
    'department:manage',
    'data:export',
  ],
  DEPT_MANAGER: ['employee:edit', 'employee:status', 'data:export'],
  EMPLOYEE: [],
};

export interface DemoAccount {
  username: string;
  password: string;
  role: Role;
  name: string;
  en: string;
  avatar: string;
  desc: string;
}

/** 登录页演示账号（与后端 classpath:data/accounts.json 保持一致） */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    username: 'hr_admin',
    password: 'hr123456',
    role: 'HR_ADMIN',
    name: '人事管理员',
    en: 'People Ops',
    avatar: 'HR',
    desc: '全部权限：员工增删改、部门维护、数据导出',
  },
  {
    username: 'dept_manager',
    password: 'manager123',
    role: 'DEPT_MANAGER',
    name: '部门经理',
    en: 'Dept Manager',
    avatar: 'DM',
    desc: '可编辑员工档案、办理离职/复职，可导出数据',
  },
  {
    username: 'employee',
    password: 'employee123',
    role: 'EMPLOYEE',
    name: '普通员工',
    en: 'Staff',
    avatar: 'ST',
    desc: '仅可查看工作台、员工、部门与数据洞察',
  },
];
