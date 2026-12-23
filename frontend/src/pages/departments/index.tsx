import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'umi';
import { App, Button, Form, Input, Modal, Popconfirm, Tooltip } from 'antd';
import {
  ArrowRight,
  Building2,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { EmptyState, ErrorState } from '@/components/common';
import { DEPT_COLORS } from '@/constants';
import { useAuth } from '@/contexts/auth-context';
import { useHr } from '@/contexts/hr-context';
import { fetchEmployees } from '@/services/hr';
import { getErrorMessage, isAbortError } from '@/services/http';
import type { Employee } from '@/types/hr';
import { average, buildDepartmentStats, getEmployeeTenureYears } from '@/utils/analytics';
import { formatNumber, formatPercent, pickDeptColor } from '@/utils/format';
import pageStyles from '@/styles/page.less';
import styles from './index.less';

interface DeptView {
  name: string;
  count: number;
  active: number;
  resigned: number;
  avgAge: number;
  avgTenureYears: number;
  share: number;
  color: string;
  metricsReady: boolean;
}

export default function DepartmentsPage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const { can } = useAuth();
  const canManage = can('department:manage');
  const {
    departments,
    departmentDetails,
    departmentsLoading,
    departmentsError,
    overview,
    reloadDepartments,
    reloadOverview,
    addDepartmentRecord,
    removeDepartmentRecord,
  } = useHr();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeesLoading, setEmployeesLoading] = useState(true);
  const [employeesLoaded, setEmployeesLoaded] = useState(false);
  const [employeesError, setEmployeesError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<{ name: string }>();

  const loadEmployees = useCallback(async (signal?: AbortSignal) => {
    setEmployeesLoading(true);
    try {
      const result = await fetchEmployees({}, signal);
      if (signal?.aborted) return;
      setEmployees(result.list || []);
      setEmployeesLoaded(true);
      setEmployeesError(null);
    } catch (error) {
      if (isAbortError(error)) return;
      setEmployeesError(getErrorMessage(error));
    } finally {
      if (!signal?.aborted) setEmployeesLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadEmployees(controller.signal);
    return () => controller.abort();
  }, [loadEmployees]);

  const viewList = useMemo<DeptView[]>(() => {
    const detailMap = new Map(departmentDetails.map((item) => [item.name, item.employeeCount]));
    const computed = new Map(buildDepartmentStats(employees, departments).map((item) => [item.name, item]));

    return departments
      .map((name) => {
        const stat = computed.get(name);
        if (stat && employeesLoaded) {
          return { ...stat, metricsReady: true };
        }
        return {
          name,
          count: detailMap.get(name) ?? stat?.count ?? 0,
          active: 0,
          resigned: 0,
          avgAge: 0,
          avgTenureYears: 0,
          share: 0,
          color: pickDeptColor(name, DEPT_COLORS),
          metricsReady: false,
        };
      })
      .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, 'zh-CN'));
  }, [departments, departmentDetails, employees, employeesLoaded]);

  const totalDepartments = viewList.length;
  const totalEmployees = overview?.total ?? employees.length;
  const avgSize = totalDepartments > 0 ? totalEmployees / totalDepartments : 0;
  const largest = viewList[0];

  const activeEmployees = useMemo(
    () => employees.filter((item) => item.status === '在职').length,
    [employees],
  );
  const avgTenureAll = useMemo(
    () => average(employees.map(getEmployeeTenureYears)),
    [employees],
  );

  const handleRefresh = () => {
    reloadDepartments();
    reloadOverview();
    loadEmployees();
  };

  const openModal = () => {
    form.resetFields();
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalOpen(false);
    form.resetFields();
  };

  const handleAddDepartment = async (values: { name: string }) => {
    const name = values.name.trim();
    setSubmitting(true);
    try {
      await addDepartmentRecord(name);
      message.success(`已新增部门「${name}」`);
      setModalOpen(false);
      form.resetFields();
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDepartment = async (name: string) => {
    try {
      await removeDepartmentRecord(name);
      message.success(`已删除空部门「${name}」`);
    } catch (error) {
      message.error(getErrorMessage(error));
    }
  };

  const loadingDepts = (departmentsLoading || employeesLoading) && !departments.length;
  const hasError = Boolean(departmentsError) && !departments.length;

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.pageHeader}>
        <div>
          <span className={pageStyles.eyebrow}>ORGANIZATION</span>
          <h1 className={pageStyles.title}>部门管理</h1>
          <p className={pageStyles.subtitle}>
            维护组织架构与各团队人员配置。仅支持删除没有员工档案的空部门，保障人事数据完整。
          </p>
        </div>
        <div className={pageStyles.headerActions}>
          <Button
            className={pageStyles.ghostButton}
            icon={<RefreshCw size={15} />}
            onClick={handleRefresh}
            loading={departmentsLoading || employeesLoading}
          >
            刷新数据
          </Button>
          {canManage && (
            <Button
              type="primary"
              className={pageStyles.primaryButton}
              icon={<Plus size={16} />}
              onClick={openModal}
            >
              新增部门
            </Button>
          )}
        </div>
      </div>

      <section className={styles.summaryGrid} aria-label="组织概览">
        <article className={`${pageStyles.card} ${styles.summaryCard}`}>
          <span className={`${styles.summaryIcon} ${styles.iconBrand}`}>
            <Building2 size={19} />
          </span>
          <div>
            <span className={styles.summaryLabel}>部门总数</span>
            <div className={styles.summaryValue}>
              {totalDepartments}
              <em>个</em>
            </div>
            <span className={styles.summaryFoot}>覆盖公司全部组织单元</span>
          </div>
        </article>
        <article className={`${pageStyles.card} ${styles.summaryCard}`}>
          <span className={`${styles.summaryIcon} ${styles.iconGreen}`}>
            <Users size={19} />
          </span>
          <div>
            <span className={styles.summaryLabel}>在册员工</span>
            <div className={styles.summaryValue}>
              {overview ? overview.total : employeesLoaded ? employees.length : '—'}
              <em>人</em>
            </div>
            <span className={styles.summaryFoot}>
              {overview
                ? `在职 ${overview.active} · 离职 ${overview.resigned}`
                : employeesLoaded
                  ? `在职 ${activeEmployees} · 离职 ${employees.length - activeEmployees}`
                  : '正在读取人员数据'}
            </span>
          </div>
        </article>
        <article className={`${pageStyles.card} ${styles.summaryCard}`}>
          <span className={`${styles.summaryIcon} ${styles.iconAccent}`}>
            <Layers size={19} />
          </span>
          <div>
            <span className={styles.summaryLabel}>平均部门规模</span>
            <div className={styles.summaryValue}>
              {totalDepartments > 0 && employeesLoaded ? formatNumber(avgSize) : '—'}
              <em>人 / 部门</em>
            </div>
            <span className={styles.summaryFoot}>
              {employeesLoaded ? `全员平均司龄 ${formatNumber(avgTenureAll)} 年` : '正在读取人员数据'}
            </span>
          </div>
        </article>
        <article className={`${pageStyles.card} ${styles.summaryCard}`}>
          <span className={`${styles.summaryIcon} ${styles.iconGold}`}>
            <TrendingUp size={19} />
          </span>
          <div>
            <span className={styles.summaryLabel}>最大部门</span>
            <div className={`${styles.summaryValue} ${styles.summaryValueText}`}>
              {largest?.name || '—'}
            </div>
            <span className={styles.summaryFoot}>
              {largest ? `${largest.count} 人 · 占全员 ${formatPercent(largest.count, totalEmployees)}` : '暂无部门数据'}
            </span>
          </div>
        </article>
      </section>

      {employeesError && (
        <div className={styles.inlineError} role="alert">
          <span>部门成员明细加载失败：{employeesError}，当前仅展示部门人数。</span>
          <button type="button" onClick={() => loadEmployees()}>
            重新加载
          </button>
        </div>
      )}

      <section className={pageStyles.card} aria-labelledby="dept-list-title">
        <div className={styles.listPanel}>
          <div className={pageStyles.sectionHead}>
            <div>
              <h2 id="dept-list-title" className={pageStyles.sectionTitle}>
                组织单元
              </h2>
              <p className={pageStyles.sectionDesc}>按部门规模从高到低排列，点击卡片底部可查看该部门成员</p>
            </div>
            <div className={styles.legendHint}>
              <span className={styles.legendDot} />
              部门人数包含在职与离职档案
            </div>
          </div>

          {loadingDepts ? (
            <div className={styles.deptGrid} aria-hidden="true">
              {[0, 1, 2, 3].map((item) => (
                <div className={`${styles.deptCard} ${styles.skeletonCard}`} key={item}>
                  <span className={styles.skeletonTitle} />
                  <span className={styles.skeletonBig} />
                  <span className={styles.skeletonLine} />
                  <span className={styles.skeletonLineShort} />
                </div>
              ))}
            </div>
          ) : hasError ? (
            <ErrorState title="部门数据加载失败" message={departmentsError || '请稍后重试'} onRetry={handleRefresh} />
          ) : viewList.length === 0 ? (
            <EmptyState
              icon={<Building2 size={28} strokeWidth={1.6} />}
              title="还没有部门"
              description="先创建第一个部门，之后就可以在入职登记时为员工选择所属部门。"
              action={
                canManage ? (
                  <Button type="primary" icon={<Plus size={15} />} onClick={openModal}>
                    新增部门
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className={styles.deptGrid}>
              {viewList.map((dept) => {
                const blockDelete = dept.count > 0;
                return (
                  <article
                    key={dept.name}
                    className={styles.deptCard}
                    style={{ '--dept-color': dept.color } as React.CSSProperties}
                  >
                    <span className={styles.deptGlow} aria-hidden="true" />
                    <div className={styles.deptHead}>
                      <span className={styles.deptIcon}>
                        <Building2 size={19} />
                      </span>
                      <div className={styles.deptTitleWrap}>
                        <h3>{dept.name}</h3>
                        <span className={styles.deptCode}>
                          DEPT-{String(viewList.findIndex((item) => item.name === dept.name) + 1).padStart(2, '0')}
                        </span>
                      </div>
                      {canManage &&
                        (blockDelete ? (
                          <Tooltip title={`该部门下仍有 ${dept.count} 名员工，无法删除`}>
                            <span
                              className={styles.deleteDisabledWrap}
                              tabIndex={0}
                              aria-label={`无法删除 ${dept.name}，部门下仍有 ${dept.count} 名员工`}
                            >
                              <button type="button" className={styles.deleteButton} disabled aria-label={`删除 ${dept.name}`}>
                                <Trash2 size={15} />
                              </button>
                            </span>
                          </Tooltip>
                        ) : (
                          <Popconfirm
                            title={`删除空部门「${dept.name}」？`}
                            description="删除后该部门将从组织架构中移除。"
                            okText="确认删除"
                            cancelText="取消"
                            okButtonProps={{ danger: true }}
                            onConfirm={() => handleDeleteDepartment(dept.name)}
                          >
                            <button
                              type="button"
                              className={`${styles.deleteButton} ${styles.deleteButtonActive}`}
                              aria-label={`删除部门 ${dept.name}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          </Popconfirm>
                        ))}
                    </div>

                    <div className={styles.deptCountRow}>
                      <div className={styles.deptCount}>
                        <strong>{dept.count}</strong>
                        <span>名成员</span>
                      </div>
                      <span className={styles.deptShare}>
                        占全员 {formatPercent(dept.count, totalEmployees)}
                      </span>
                    </div>
                    <div className={styles.deptBar} aria-hidden="true">
                      <span
                        style={{
                          width: `${totalEmployees > 0 ? Math.max((dept.count / totalEmployees) * 100, dept.count > 0 ? 2 : 0) : 0}%`,
                        }}
                      />
                    </div>

                    <dl className={styles.deptMetrics}>
                      <div>
                        <dt>在职 / 离职</dt>
                        <dd>
                          {dept.metricsReady ? (
                            <>
                              <span className={styles.activeNum}>{dept.active}</span>
                              <i>/</i>
                              <span className={styles.resignedNum}>{dept.resigned}</span>
                            </>
                          ) : (
                            '—'
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>平均年龄</dt>
                        <dd>{dept.metricsReady ? `${formatNumber(dept.avgAge)} 岁` : '—'}</dd>
                      </div>
                      <div>
                        <dt>平均司龄</dt>
                        <dd>{dept.metricsReady ? `${formatNumber(dept.avgTenureYears)} 年` : '—'}</dd>
                      </div>
                    </dl>

                    <div className={styles.deptFoot}>
                      {dept.count === 0 ? (
                        <span className={styles.emptyTag}>
                          <UserCheck size={13} />
                          {canManage ? '空部门 · 可删除' : '空部门'}
                        </span>
                      ) : (
                        <span className={styles.deptStatus}>
                          <span className={styles.statusPulse} />
                          团队配置中
                        </span>
                      )}
                      <button
                        type="button"
                        className={styles.viewMembers}
                        onClick={() =>
                          navigate(`/employees?department=${encodeURIComponent(dept.name)}`)
                        }
                      >
                        查看成员
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  </article>
                );
              })}

              {canManage && (
                <button type="button" className={styles.addCard} onClick={openModal}>
                  <span className={styles.addIcon}>
                    <Plus size={22} />
                  </span>
                  <strong>新增部门</strong>
                  <span>扩展团队组织架构</span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <Modal
        open={modalOpen}
        onCancel={closeModal}
        footer={null}
        width={440}
        maskClosable={!submitting}
        title="新增部门"
      >
        <div className={styles.modalBody}>
          <p className={styles.modalDesc}>
            新部门创建后会立即出现在组织架构中，可在入职登记或员工调岗时选择。
          </p>
          <Form form={form} layout="vertical" onFinish={handleAddDepartment} autoComplete="off">
            <Form.Item
              label="部门名称"
              name="name"
              rules={[
                { required: true, whitespace: true, message: '请输入部门名称' },
                { max: 30, message: '部门名称不能超过 30 个字符' },
                {
                  validator: async (_, value) => {
                    const trimmed = typeof value === 'string' ? value.trim() : '';
                    if (trimmed && departments.includes(trimmed)) {
                      throw new Error('该部门已存在，请更换名称');
                    }
                  },
                },
              ]}
            >
              <Input placeholder="如 法务部、客户成功部" maxLength={30} prefix={<Building2 size={15} />} />
            </Form.Item>
            <div className={styles.modalActions}>
              <Button onClick={closeModal} disabled={submitting}>
                取消
              </Button>
              <Button type="primary" loading={submitting} onClick={() => form.submit()}>
                创建部门
              </Button>
            </div>
          </Form>
        </div>
      </Modal>
    </div>
  );
}
