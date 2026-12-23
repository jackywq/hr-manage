import { buildQuery, request } from './http';
import type {
  DepartmentListResult,
  Employee,
  EmployeeListResult,
  EmployeePayload,
  EmployeeQuery,
  OverviewStats,
  StatusChangePayload,
} from '@/types/hr';

export function fetchEmployees(query: EmployeeQuery = {}, signal?: AbortSignal): Promise<EmployeeListResult> {
  const qs = buildQuery({
    name: query.name,
    department: query.department,
    status: query.status,
    minAge: query.minAge,
    maxAge: query.maxAge,
    sortBy: query.sortBy,
    sortOrder: query.sortOrder,
    limit: query.limit,
  });
  return request<EmployeeListResult>(`/api/employees${qs}`, { signal });
}

export function fetchEmployee(id: number, signal?: AbortSignal): Promise<Employee> {
  return request<Employee>(`/api/employees/${id}`, { signal });
}

export function createEmployee(payload: EmployeePayload): Promise<Employee> {
  return request<Employee>('/api/employees', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateEmployee(id: number, payload: EmployeePayload): Promise<Employee> {
  return request<Employee>(`/api/employees/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function changeEmployeeStatus(id: number, payload: StatusChangePayload): Promise<Employee> {
  return request<Employee>(`/api/employees/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteEmployee(id: number): Promise<{ deletedId: number }> {
  return request<{ deletedId: number }>(`/api/employees/${id}`, {
    method: 'DELETE',
  });
}

export function fetchOverviewStats(signal?: AbortSignal): Promise<OverviewStats> {
  return request<OverviewStats>('/api/stats', { signal });
}

export function fetchDepartments(signal?: AbortSignal): Promise<DepartmentListResult> {
  return request<DepartmentListResult>('/api/departments', { signal });
}

export function createDepartment(name: string): Promise<{ name: string }> {
  return request<{ name: string }>('/api/departments', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export function deleteDepartment(name: string): Promise<{ deleted: string }> {
  return request<{ deleted: string }>(`/api/departments/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  });
}
