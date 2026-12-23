export type Role = 'HR_ADMIN' | 'DEPT_MANAGER' | 'EMPLOYEE';

export type Permission =
  | 'employee:create'
  | 'employee:edit'
  | 'employee:status'
  | 'employee:delete'
  | 'department:manage'
  | 'data:export';

export interface CurrentUser {
  username: string;
  name: string;
  role: Role;
  roleName: string;
  roleEn: string;
  roleDesc: string;
  avatar: string;
  email: string;
  department: string;
  position: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResult {
  token: string;
  user: CurrentUser;
}
