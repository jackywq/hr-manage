import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  changeEmployeeStatus,
  createDepartment,
  createEmployee,
  deleteDepartment,
  deleteEmployee,
  fetchDepartments,
  fetchOverviewStats,
  updateEmployee,
} from '@/services/hr';
import { getErrorMessage, isAbortError } from '@/services/http';
import type { DepartmentDetail, Employee, EmployeePayload, EmployeeStatus, OverviewStats } from '@/types/hr';

interface HrContextValue {
  departments: string[];
  departmentDetails: DepartmentDetail[];
  overview: OverviewStats | null;
  overviewLoading: boolean;
  overviewError: string | null;
  departmentsLoading: boolean;
  departmentsError: string | null;
  reloadOverview: () => Promise<void>;
  reloadDepartments: () => Promise<void>;
  refreshCore: () => Promise<void>;
  createEmployeeRecord: (payload: EmployeePayload) => Promise<Employee>;
  updateEmployeeRecord: (id: number, payload: EmployeePayload) => Promise<Employee>;
  changeEmployeeStatusRecord: (id: number, status: EmployeeStatus, leaveDate?: string) => Promise<Employee>;
  removeEmployeeRecord: (id: number) => Promise<void>;
  addDepartmentRecord: (name: string) => Promise<void>;
  removeDepartmentRecord: (name: string) => Promise<void>;
}

export const HrContext = createContext<HrContextValue | null>(null);

export function HrProvider({ children }: { children: React.ReactNode }) {
  const [departments, setDepartments] = useState<string[]>([]);
  const [departmentDetails, setDepartmentDetails] = useState<DepartmentDetail[]>([]);
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [departmentsLoading, setDepartmentsLoading] = useState(true);
  const [departmentsError, setDepartmentsError] = useState<string | null>(null);

  const reloadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const data = await fetchOverviewStats();
      setOverview(data);
      setOverviewError(null);
    } catch (error) {
      if (isAbortError(error)) return;
      setOverviewError(getErrorMessage(error));
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const reloadDepartments = useCallback(async () => {
    setDepartmentsLoading(true);
    try {
      const data = await fetchDepartments();
      setDepartments(data.departments || []);
      setDepartmentDetails(data.details || []);
      setDepartmentsError(null);
    } catch (error) {
      if (isAbortError(error)) return;
      setDepartmentsError(getErrorMessage(error));
    } finally {
      setDepartmentsLoading(false);
    }
  }, []);

  const refreshCore = useCallback(async () => {
    await Promise.all([reloadOverview(), reloadDepartments()]);
  }, [reloadOverview, reloadDepartments]);

  useEffect(() => {
    const controller = new AbortController();
    setOverviewLoading(true);
    setDepartmentsLoading(true);

    Promise.allSettled([fetchOverviewStats(controller.signal), fetchDepartments(controller.signal)]).then(
      ([overviewResult, departmentsResult]) => {
        if (controller.signal.aborted) return;
        if (overviewResult.status === 'fulfilled') {
          setOverview(overviewResult.value);
          setOverviewError(null);
        } else {
          setOverviewError(getErrorMessage(overviewResult.reason));
        }
        if (departmentsResult.status === 'fulfilled') {
          setDepartments(departmentsResult.value.departments || []);
          setDepartmentDetails(departmentsResult.value.details || []);
          setDepartmentsError(null);
        } else {
          setDepartmentsError(getErrorMessage(departmentsResult.reason));
        }
        setOverviewLoading(false);
        setDepartmentsLoading(false);
      },
    );

    return () => controller.abort();
  }, []);

  const createEmployeeRecord = useCallback(
    async (payload: EmployeePayload) => {
      const created = await createEmployee(payload);
      await refreshCore();
      return created;
    },
    [refreshCore],
  );

  const updateEmployeeRecord = useCallback(
    async (id: number, payload: EmployeePayload) => {
      const updated = await updateEmployee(id, payload);
      await refreshCore();
      return updated;
    },
    [refreshCore],
  );

  const changeEmployeeStatusRecord = useCallback(
    async (id: number, status: EmployeeStatus, leaveDate?: string) => {
      const updated = await changeEmployeeStatus(id, { status, leaveDate });
      await refreshCore();
      return updated;
    },
    [refreshCore],
  );

  const removeEmployeeRecord = useCallback(
    async (id: number) => {
      await deleteEmployee(id);
      await refreshCore();
    },
    [refreshCore],
  );

  const addDepartmentRecord = useCallback(
    async (name: string) => {
      await createDepartment(name);
      await reloadDepartments();
      await reloadOverview();
    },
    [reloadDepartments, reloadOverview],
  );

  const removeDepartmentRecord = useCallback(
    async (name: string) => {
      await deleteDepartment(name);
      await reloadDepartments();
      await reloadOverview();
    },
    [reloadDepartments, reloadOverview],
  );

  return (
    <HrContext.Provider
      value={{
        departments,
        departmentDetails,
        overview,
        overviewLoading,
        overviewError,
        departmentsLoading,
        departmentsError,
        reloadOverview,
        reloadDepartments,
        refreshCore,
        createEmployeeRecord,
        updateEmployeeRecord,
        changeEmployeeStatusRecord,
        removeEmployeeRecord,
        addDepartmentRecord,
        removeDepartmentRecord,
      }}
    >
      {children}
    </HrContext.Provider>
  );
}

export function useHr(): HrContextValue {
  const context = useContext(HrContext);
  if (!context) {
    throw new Error('useHr 必须在 HrProvider 内使用');
  }
  return context;
}

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
