export type EmployeeStatus = '在职' | '离职';

export interface Employee {
  id: number;
  name: string;
  department: string;
  position: string;
  age: number;
  email: string;
  hireDate: string;
  phone: string;
  status: EmployeeStatus;
  leaveDate: string;
}

export interface EmployeePayload {
  name: string;
  department: string;
  position: string;
  age: number;
  email: string;
  hireDate: string;
  phone?: string;
  status?: EmployeeStatus;
  leaveDate?: string;
}

export type EmployeeSortField = 'id' | 'name' | 'age' | 'hireDate';
export type SortOrder = 'asc' | 'desc';

export interface EmployeeQuery {
  name?: string;
  department?: string;
  status?: EmployeeStatus;
  minAge?: number;
  maxAge?: number;
  sortBy?: EmployeeSortField;
  sortOrder?: SortOrder;
  limit?: number;
}

export interface EmployeeStats {
  count: number;
  avgAge: number;
  minAge: number;
  maxAge: number;
  activeCount: number;
  resignedCount: number;
  departments: string[];
}

export interface EmployeeListResult {
  list: Employee[];
  total: number;
  stats: EmployeeStats;
}

export interface OverviewStats {
  total: number;
  active: number;
  resigned: number;
  avgAge: number;
  minAge: number;
  maxAge: number;
  newHiresThisYear: number;
  departmentCounts: Record<string, number>;
}

export interface DepartmentDetail {
  name: string;
  employeeCount: number;
}

export interface DepartmentListResult {
  departments: string[];
  details: DepartmentDetail[];
}

export interface StatusChangePayload {
  status: EmployeeStatus;
  leaveDate?: string;
}

export interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
}
