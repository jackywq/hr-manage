import { useCallback, useEffect, useMemo, useState } from 'react';
import { history, useLocation } from 'umi';
import { App, Button, Input, InputNumber, Pagination, Popconfirm, Select, Tooltip } from 'antd';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  Trash2,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import { DeptBadge, EmployeeAvatar, EmptyState, ErrorState, StatusPill } from '@/components/common';
import EmployeeDetailDrawer from '@/components/employee/EmployeeDetailDrawer';
import EmployeeFormDrawer from '@/components/employee/EmployeeFormDrawer';
import StatusChangeModal from '@/components/employee/StatusChangeModal';
import { DEPT_COLORS, EMPLOYEE_PAGE_SIZE_OPTIONS } from '@/constants';
import { useAuth } from '@/contexts/auth-context';
import { useDebouncedValue, useHr } from '@/contexts/hr-context';
import { fetchEmployees } from '@/services/hr';
import { getErrorMessage, isAbortError } from '@/services/http';
import type {
  Employee,
  EmployeeListResult,
  EmployeePayload,
  EmployeeQuery,
  EmployeeSortField,
  EmployeeStatus,
  SortOrder,
} from '@/types/hr';
import { formatDate, formatNumber, formatTenure, pickDeptColor } from '@/utils/format';
import pageStyles from '@/styles/page.less';
import styles from './index.less';

interface Filters {
  keyword: string;
  department: string;
  status: '' | EmployeeStatus;
  minAge?: number;
  maxAge?: number;
  sortBy: EmployeeSortField;
  sortOrder: SortOrder;
}

const DEFAULT_FILTERS: Filters = {
  keyword: '',
  department: '',
  status: '',
  sortBy: 'id',
  sortOrder: 'asc',
};

const SORT_FIELDS: EmployeeSortField[] = ['id', 'name', 'age', 'hireDate'];

const SORT_OPTIONS = [
  { label: '按工号排序', value: 'id' },
  { label: '按姓名排序', value: 'name' },
  { label: '按年龄排序', value: 'age' },
  { label: '按入职日期排序', value: 'hireDate' },
];

function parseAge(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) return undefined;
  const clamped = Math.min(80, Math.max(16, Math.round(value)));
  return clamped;
}

function parseFilters(search: string): Filters {
  const params = new URLSearchParams(search);
  const statusParam = params.get('status');
  const sortByParam = params.get('sortBy');
  const sortOrderParam = params.get('sortOrder');
  return {
    keyword: params.get('name') || '',
    department: params.get('department') || '',
    status: statusParam === '在职' || statusParam === '离职' ? statusParam : '',
    minAge: parseAge(params.get('minAge')),
    maxAge: parseAge(params.get('maxAge')),
    sortBy: SORT_FIELDS.includes(sortByParam as EmployeeSortField)
      ? (sortByParam as EmployeeSortField)
      : 'id',
    sortOrder: sortOrderParam === 'desc' ? 'desc' : 'asc',
  };
}

function isSameFilters(left: Filters, right: Filters): boolean {
  return (
    left.keyword === right.keyword &&
    left.department === right.department &&
    left.status === right.status &&
    left.minAge === right.minAge &&
    left.maxAge === right.maxAge &&
    left.sortBy === right.sortBy &&
    left.sortOrder === right.sortOrder
  );
}

export default function EmployeesPage() {
  const location = useLocation();
  const { message } = App.useApp();
  const { can } = useAuth();
  const canCreate = can('employee:create');
  const canEdit = can('employee:edit');
  const canStatus = can('employee:status');
  const canDelete = can('employee:delete');
  const {
    departments,
    refreshCore,
    createEmployeeRecord,
    updateEmployeeRecord,
    changeEmployeeStatusRecord,
    removeEmployeeRecord,
  } = useHr();

  const [filters, setFilters] = useState<Filters>(() => parseFilters(location.search));
  const debouncedKeyword = useDebouncedValue(filters.keyword, 320);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [data, setData] = useState<EmployeeListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [detailEmployee, setDetailEmployee] = useState<Employee | null>(null);
  const [statusEmployee, setStatusEmployee] = useState<Employee | null>(null);

  // 支持从其他页面带参数跳转（部门筛选 / 排序 / 直接打开入职登记）
  useEffect(() => {
    const next = parseFilters(location.search);
    setFilters((prev) => (isSameFilters(prev, next) ? prev : next));

    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'create' && canCreate) {
      setEditing(null);
      setFormOpen(true);
      params.delete('action');
      const rest = params.toString();
      history.replace({ pathname: '/employees', search: rest ? `?${rest}` : '' });
    }
  }, [location.search, canCreate]);

  const query = useMemo<EmployeeQuery>(
    () => ({
      name: debouncedKeyword.trim() || undefined,
      department: filters.department || undefined,
      status: filters.status || undefined,
      minAge: filters.minAge,
      maxAge: filters.maxAge,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
    }),
    [
      debouncedKeyword,
      filters.department,
      filters.status,
      filters.minAge,
      filters.maxAge,
      filters.sortBy,
      filters.sortOrder,
    ],
  );

  useEffect(() => {
    setPage(1);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetchEmployees(query, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setError(null);
      })
      .catch((err) => {
        if (isAbortError(err) || controller.signal.aborted) return;
        setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, reloadKey]);

  const list = data?.list ?? [];
  const total = data?.total ?? 0;
  const stats = data?.stats;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pagedList = useMemo(
    () => list.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [list, currentPage, pageSize],
  );

  const hasActiveFilters = Boolean(
    filters.keyword ||
      filters.department ||
      filters.status ||
      filters.minAge !== undefined ||
      filters.maxAge !== undefined,
  );

  const resetFilters = useCallback(() => {
    setFilters({ ...DEFAULT_FILTERS });
  }, []);

  const handleRefresh = useCallback(() => {
    setReloadKey((key) => key + 1);
    refreshCore();
  }, [refreshCore]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (employee: Employee) => {
    setDetailEmployee(null);
    setEditing(employee);
    setFormOpen(true);
  };

  const openStatusChange = (employee: Employee) => {
    setDetailEmployee(null);
    setStatusEmployee(employee);
  };

  const handleFormSubmit = async (payload: EmployeePayload) => {
    if (editing) {
      await updateEmployeeRecord(editing.id, payload);
      message.success(`已更新 ${payload.name} 的员工档案`);
    } else {
      const created = await createEmployeeRecord(payload);
      message.success(`已为 ${payload.name} 办理入职，工号 EMP-${String(created.id).padStart(4, '0')}`);
      setFilters({ ...DEFAULT_FILTERS, sortBy: 'id', sortOrder: 'desc' });
      setPage(1);
    }
    setFormOpen(false);
    setEditing(null);
    setReloadKey((key) => key + 1);
  };

  const handleStatusConfirm = async (employee: Employee, status: EmployeeStatus, leaveDate?: string) => {
    await changeEmployeeStatusRecord(employee.id, status, leaveDate);
    message.success(
      status === '离职'
        ? `已为 ${employee.name} 办理离职，档案已留存`
        : `${employee.name} 已复职，状态恢复为在职`,
    );
    setStatusEmployee(null);
    setReloadKey((key) => key + 1);
  };

  const handleDelete = async (employee: Employee) => {
    try {
      await removeEmployeeRecord(employee.id);
      message.success(`已删除 ${employee.name} 的员工档案`);
      if (detailEmployee?.id === employee.id) setDetailEmployee(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      message.error(getErrorMessage(err));
    }
  };

  const handleMinAgeChange = (value: number | null) => {
    const nextMin = value ?? undefined;
    setFilters((prev) => ({
      ...prev,
      minAge: nextMin,
      maxAge:
        nextMin !== undefined && prev.maxAge !== undefined && prev.maxAge < nextMin ? nextMin : prev.maxAge,
    }));
  };

  const handleMaxAgeChange = (value: number | null) => {
    const nextMax = value ?? undefined;
    setFilters((prev) => ({
      ...prev,
      maxAge: nextMax,
      minAge:
        nextMax !== undefined && prev.minAge !== undefined && prev.minAge > nextMax ? nextMax : prev.minAge,
    }));
  };

  const renderActions = (employee: Employee, compact = false) => {
    const isActive = employee.status === '在职';
    if (compact) {
      return (
        <>
          <button type="button" className={styles.mobileAction} onClick={() => setDetailEmployee(employee)}>
            <Eye size={14} />
            查看档案
          </button>
          {canEdit && (
            <button type="button" className={styles.mobileAction} onClick={() => openEdit(employee)}>
              <Pencil size={14} />
              编辑
            </button>
          )}
          {canStatus && (
            <button
              type="button"
              className={`${styles.mobileAction} ${isActive ? styles.mobileActionDanger : ''}`}
              onClick={() => openStatusChange(employee)}
            >
              {isActive ? <UserMinus size={14} /> : <UserCheck size={14} />}
              {isActive ? '办理离职' : '办理复职'}
            </button>
          )}
          {canDelete && (
            <Popconfirm
              title={`删除 ${employee.name} 的档案？`}
              description="删除后无法恢复，请谨慎操作。"
              okText="确认删除"
              cancelText="取消"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDelete(employee)}
            >
              <button type="button" className={`${styles.mobileAction} ${styles.mobileActionDanger}`}>
                <Trash2 size={14} />
                删除
              </button>
            </Popconfirm>
          )}
        </>
      );
    }

    return (
      <div className={styles.actionCell}>
        <Tooltip title="查看档案">
          <button
            type="button"
            className={styles.iconButton}
            aria-label={`查看 ${employee.name} 的档案`}
            onClick={() => setDetailEmployee(employee)}
          >
            <Eye size={16} />
          </button>
        </Tooltip>
        {canEdit && (
          <Tooltip title="编辑信息">
            <button
              type="button"
              className={styles.iconButton}
              aria-label={`编辑 ${employee.name} 的信息`}
              onClick={() => openEdit(employee)}
            >
              <Pencil size={15} />
            </button>
          </Tooltip>
        )}
        {canStatus && (
          <Tooltip title={isActive ? '办理离职' : '办理复职'}>
            <button
              type="button"
              className={styles.iconButton}
              aria-label={`${isActive ? '为' : '为'} ${employee.name} ${isActive ? '办理离职' : '办理复职'}`}
              onClick={() => openStatusChange(employee)}
            >
              {isActive ? <UserMinus size={15} /> : <UserCheck size={15} />}
            </button>
          </Tooltip>
        )}
        {canDelete && (
          <Popconfirm
            title={`删除 ${employee.name} 的档案？`}
            description="删除后无法恢复，请谨慎操作。"
            okText="确认删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
            onConfirm={() => handleDelete(employee)}
          >
            <Tooltip title="删除档案">
              <button
                type="button"
                className={`${styles.iconButton} ${styles.iconButtonDanger}`}
                aria-label={`删除 ${employee.name} 的档案`}
              >
                <Trash2 size={15} />
              </button>
            </Tooltip>
          </Popconfirm>
        )}
      </div>
    );
  };

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.pageHeader}>
        <div>
          <span className={pageStyles.eyebrow}>EMPLOYEE DIRECTORY</span>
          <h1 className={pageStyles.title}>员工管理</h1>
          <p className={pageStyles.subtitle}>
            管理员工从入职到离职的完整档案，支持按姓名、部门、在职状态与年龄区间快速筛选。
          </p>
        </div>
        <div className={pageStyles.headerActions}>
          <Button
            className={pageStyles.ghostButton}
            icon={<RefreshCw size={15} />}
            onClick={handleRefresh}
            loading={loading}
          >
            刷新数据
          </Button>
          {canCreate && (
            <Button
              type="primary"
              className={pageStyles.primaryButton}
              icon={<Plus size={16} />}
              onClick={openCreate}
            >
              入职登记
            </Button>
          )}
        </div>
      </div>

      <section className={styles.miniGrid} aria-label="筛选结果概览">
        <article className={`${pageStyles.card} ${styles.miniCard}`}>
          <span className={styles.miniLabel}>当前结果</span>
          <div className={styles.miniValue}>
            {stats ? stats.count : '—'}
            <em>人</em>
          </div>
          <span className={styles.miniFoot}>
            在职 {stats?.activeCount ?? 0} · 离职 {stats?.resignedCount ?? 0}
          </span>
        </article>
        <article className={`${pageStyles.card} ${styles.miniCard}`}>
          <span className={styles.miniLabel}>平均年龄</span>
          <div className={styles.miniValue}>
            {stats ? formatNumber(stats.avgAge) : '—'}
            <em>岁</em>
          </div>
          <span className={styles.miniFoot}>基于当前筛选结果计算</span>
        </article>
        <article className={`${pageStyles.card} ${styles.miniCard}`}>
          <span className={styles.miniLabel}>年龄跨度</span>
          <div className={styles.miniValue}>
            {stats && stats.count > 0 ? `${stats.minAge}–${stats.maxAge}` : '—'}
            <em>岁</em>
          </div>
          <span className={styles.miniFoot}>最年轻与最年长员工</span>
        </article>
        <article className={`${pageStyles.card} ${styles.miniCard}`}>
          <span className={styles.miniLabel}>涉及部门</span>
          <div className={styles.miniValue}>
            {stats ? stats.departments.length : '—'}
            <em>个</em>
          </div>
          <span className={styles.miniFoot}>
            {stats && stats.departments.length
              ? stats.departments.slice(0, 3).join('、') + (stats.departments.length > 3 ? ' 等' : '')
              : '暂无部门分布'}
          </span>
        </article>
      </section>

      <section className={`${pageStyles.card} ${styles.filterPanel}`} aria-label="员工筛选条件">
        <div className={styles.filterRow}>
          <div className={`${styles.filterField} ${styles.searchField}`}>
            <label htmlFor="employee-search">搜索员工</label>
            <Input
              id="employee-search"
              value={filters.keyword}
              onChange={(event) => setFilters((prev) => ({ ...prev, keyword: event.target.value }))}
              placeholder="输入姓名关键字，如 张"
              prefix={<Search size={15} />}
              allowClear
            />
          </div>

          <div className={styles.filterField}>
            <label htmlFor="employee-dept">所属部门</label>
            <Select
              id="employee-dept"
              value={filters.department || undefined}
              onChange={(value) => setFilters((prev) => ({ ...prev, department: value || '' }))}
              placeholder="全部部门"
              allowClear
              style={{ width: 152 }}
              options={departments.map((name) => ({ label: name, value: name }))}
            />
          </div>

          <div className={styles.filterField}>
            <span className={styles.fieldLabel}>在职状态</span>
            <div className={styles.statusTabs} role="group" aria-label="在职状态筛选">
              {(['', '在职', '离职'] as const).map((option) => {
                const label = option || '全部';
                const active = filters.status === option;
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={active}
                    className={`${styles.statusTab} ${active ? styles.statusTabActive : ''}`}
                    onClick={() => setFilters((prev) => ({ ...prev, status: option }))}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.filterField}>
            <span className={styles.fieldLabel}>年龄范围</span>
            <div className={styles.ageRange}>
              <InputNumber
                aria-label="最小年龄"
                value={filters.minAge}
                onChange={handleMinAgeChange}
                min={16}
                max={80}
                precision={0}
                placeholder="最小"
                controls={false}
              />
              <span aria-hidden="true">—</span>
              <InputNumber
                aria-label="最大年龄"
                value={filters.maxAge}
                onChange={handleMaxAgeChange}
                min={16}
                max={80}
                precision={0}
                placeholder="最大"
                controls={false}
              />
            </div>
          </div>

          <div className={styles.filterField}>
            <span className={styles.fieldLabel}>排序方式</span>
            <div className={styles.sortGroup}>
              <Select
                aria-label="排序字段"
                value={filters.sortBy}
                onChange={(value: EmployeeSortField) => setFilters((prev) => ({ ...prev, sortBy: value }))}
                options={SORT_OPTIONS}
                style={{ width: 140 }}
              />
              <button
                type="button"
                className={styles.orderButton}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    sortOrder: prev.sortOrder === 'asc' ? 'desc' : 'asc',
                  }))
                }
                aria-label={`当前${filters.sortOrder === 'asc' ? '升序' : '降序'}，点击切换为${filters.sortOrder === 'asc' ? '降序' : '升序'}`}
              >
                {filters.sortOrder === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                {filters.sortOrder === 'asc' ? '升序' : '降序'}
              </button>
            </div>
          </div>

          <button
            type="button"
            className={styles.resetButton}
            onClick={resetFilters}
            disabled={!hasActiveFilters}
          >
            <RotateCcw size={14} />
            重置
          </button>
        </div>
      </section>

      <section className={`${pageStyles.card} ${styles.tableCard}`}>
        {loading && <span className={styles.loadingBar} aria-hidden="true" />}

        <div className={styles.tableToolbar}>
          <div>
            <h2 className={styles.tableTitle}>
              员工名册
              <span className={styles.tableCount}>{total}</span>
            </h2>
            <p className={styles.tableSub}>
              {loading && !data
                ? '正在同步最新员工数据…'
                : `第 ${currentPage} / ${totalPages} 页 · 每页 ${pageSize} 条 · 共 ${total} 位员工`}
            </p>
          </div>
          {hasActiveFilters && (
            <div className={styles.filterSummary}>
              <span>已应用筛选条件</span>
              <button type="button" onClick={resetFilters}>
                清除全部
              </button>
            </div>
          )}
        </div>

        {error && data && (
          <div className={styles.inlineError} role="alert">
            <span>数据刷新失败：{error}</span>
            <button type="button" onClick={handleRefresh}>
              重试
            </button>
          </div>
        )}

        {error && !data ? (
          <ErrorState title="员工列表加载失败" message={error} onRetry={handleRefresh} />
        ) : !data && loading ? (
          <div className={styles.skeletonList} aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div className={styles.skeletonRow} key={item}>
                <span className={styles.shimmerAvatar} />
                <div className={styles.shimmerLines}>
                  <span style={{ width: '34%' }} />
                  <span style={{ width: '52%' }} />
                </div>
                <span className={styles.shimmerPill} />
                <span className={styles.shimmerPill} />
                <span className={styles.shimmerPill} />
              </div>
            ))}
          </div>
        ) : total === 0 ? (
          <EmptyState
            icon={<SearchX size={28} strokeWidth={1.6} />}
            title={hasActiveFilters ? '没有找到匹配的员工' : '还没有员工档案'}
            description={
              hasActiveFilters
                ? '当前筛选条件下暂无结果，试试调整关键词、部门或年龄范围，或者重置筛选。'
                : '从第一位伙伴开始，建立团队的人事档案。'
            }
            action={
              hasActiveFilters || canCreate ? (
                <div className={styles.emptyActions}>
                  {hasActiveFilters && (
                    <Button icon={<RotateCcw size={14} />} onClick={resetFilters}>
                      重置筛选
                    </Button>
                  )}
                  {canCreate && (
                    <Button type="primary" icon={<Plus size={15} />} onClick={openCreate}>
                      入职登记
                    </Button>
                  )}
                </div>
              ) : undefined
            }
          />
        ) : (
          <div className={loading ? styles.refreshing : undefined}>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>员工</th>
                    <th>部门 / 职位</th>
                    <th>年龄</th>
                    <th>入职与司龄</th>
                    <th>状态</th>
                    <th className={styles.thRight}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedList.map((employee) => (
                    <tr key={employee.id}>
                      <td>
                        <div className={styles.empCell}>
                          <EmployeeAvatar name={employee.name} size={40} radius={12} />
                          <div className={styles.empInfo}>
                            <button
                              type="button"
                              className={styles.empName}
                              onClick={() => setDetailEmployee(employee)}
                            >
                              {employee.name}
                            </button>
                            <span className={styles.empEmail}>{employee.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className={styles.deptCell}>
                          <DeptBadge
                            name={employee.department}
                            color={pickDeptColor(employee.department, DEPT_COLORS)}
                          />
                          <span className={styles.positionText}>{employee.position}</span>
                        </div>
                      </td>
                      <td>
                        <span className={styles.ageText}>
                          {employee.age}
                          <em>岁</em>
                        </span>
                      </td>
                      <td>
                        <div className={styles.dateCell}>
                          <strong>{formatDate(employee.hireDate)}</strong>
                          <span>
                            司龄{' '}
                            {formatTenure(
                              employee.hireDate,
                              employee.status === '离职' ? employee.leaveDate : undefined,
                            )}
                          </span>
                        </div>
                      </td>
                      <td>
                        <StatusPill status={employee.status} />
                      </td>
                      <td>{renderActions(employee)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.mobileList}>
              {pagedList.map((employee) => (
                <article className={styles.mobileCard} key={employee.id}>
                  <div className={styles.mobileTop}>
                    <div className={styles.empCell}>
                      <EmployeeAvatar name={employee.name} size={42} radius={13} />
                      <div className={styles.empInfo}>
                        <button
                          type="button"
                          className={styles.empName}
                          onClick={() => setDetailEmployee(employee)}
                        >
                          {employee.name}
                        </button>
                        <span className={styles.empEmail}>{employee.email}</span>
                      </div>
                    </div>
                    <StatusPill status={employee.status} />
                  </div>
                  <dl className={styles.mobileMeta}>
                    <div>
                      <dt>所属部门</dt>
                      <dd>
                        <DeptBadge
                          name={employee.department}
                          color={pickDeptColor(employee.department, DEPT_COLORS)}
                        />
                      </dd>
                    </div>
                    <div>
                      <dt>职位</dt>
                      <dd>{employee.position}</dd>
                    </div>
                    <div>
                      <dt>年龄</dt>
                      <dd>{employee.age} 岁</dd>
                    </div>
                    <div>
                      <dt>入职日期</dt>
                      <dd>{formatDate(employee.hireDate)}</dd>
                    </div>
                    <div>
                      <dt>司龄</dt>
                      <dd>
                        {formatTenure(
                          employee.hireDate,
                          employee.status === '离职' ? employee.leaveDate : undefined,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>员工编号</dt>
                      <dd>EMP-{String(employee.id).padStart(4, '0')}</dd>
                    </div>
                  </dl>
                  <div className={styles.mobileActions}>{renderActions(employee, true)}</div>
                </article>
              ))}
            </div>

            <div className={styles.paginationBar}>
              <span className={styles.paginationInfo}>
                共 {total} 位员工 · 第 {currentPage} / {totalPages} 页
              </span>
              <Pagination
                current={currentPage}
                pageSize={pageSize}
                total={total}
                showSizeChanger
                pageSizeOptions={EMPLOYEE_PAGE_SIZE_OPTIONS.map(String)}
                onChange={(nextPage, nextSize) => {
                  if (nextSize !== pageSize) {
                    setPageSize(nextSize);
                    setPage(1);
                  } else {
                    setPage(nextPage);
                  }
                }}
                showLessItems
              />
            </div>
          </div>
        )}
      </section>

      <EmployeeFormDrawer
        open={formOpen}
        employee={editing}
        departments={departments}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <EmployeeDetailDrawer
        open={Boolean(detailEmployee)}
        employee={detailEmployee}
        onClose={() => setDetailEmployee(null)}
        onEdit={openEdit}
        onStatusChange={openStatusChange}
        onDelete={handleDelete}
        canEdit={canEdit}
        canStatusChange={canStatus}
        canDelete={canDelete}
      />

      <StatusChangeModal
        open={Boolean(statusEmployee)}
        employee={statusEmployee}
        onClose={() => setStatusEmployee(null)}
        onConfirm={handleStatusConfirm}
      />
    </div>
  );
}
