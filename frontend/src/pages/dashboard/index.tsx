import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'umi';
import { Skeleton } from 'antd';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarRange,
  Gauge,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { BarList, ColumnChart, DonutChart } from '@/components/charts';
import { DeptBadge, EmployeeAvatar, ErrorState } from '@/components/common';
import { CHART_COLORS, DEPT_COLORS } from '@/constants';
import { useAuth } from '@/contexts/auth-context';
import { useHr } from '@/contexts/hr-context';
import { fetchEmployees } from '@/services/hr';
import { getErrorMessage, isAbortError } from '@/services/http';
import type { Employee } from '@/types/hr';
import { buildAgeDistribution } from '@/utils/analytics';
import {
  formatDate,
  formatNumber,
  formatPercent,
  formatTenure,
  getGreeting,
  getTodayLabel,
  pickDeptColor,
} from '@/utils/format';
import pageStyles from '@/styles/page.less';
import styles from './index.less';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { can, user } = useAuth();
  const canCreate = can('employee:create');
  const { overview, overviewLoading, overviewError, reloadOverview } = useHr();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const loadEmployees = useCallback(async (signal?: AbortSignal) => {
    setListLoading(true);
    try {
      const result = await fetchEmployees({ sortBy: 'hireDate', sortOrder: 'desc' }, signal);
      if (signal?.aborted) return;
      setEmployees(result.list || []);
      setListError(null);
    } catch (error) {
      if (isAbortError(error)) return;
      setListError(getErrorMessage(error));
    } finally {
      if (!signal?.aborted) setListLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadEmployees(controller.signal);
    return () => controller.abort();
  }, [loadEmployees]);

  const handleRetry = () => {
    reloadOverview();
    loadEmployees();
  };

  const activeRate = overview && overview.total > 0 ? Math.round((overview.active / overview.total) * 100) : 0;
  const departmentCount = overview ? Object.keys(overview.departmentCounts || {}).length : 0;

  const departmentItems = useMemo(() => {
    if (!overview) return [];
    return Object.entries(overview.departmentCounts || {})
      .map(([name, count]) => ({
        label: name,
        value: count,
        meta: formatPercent(count, overview.total),
        color: pickDeptColor(name, DEPT_COLORS),
      }))
      .sort((left, right) => right.value - left.value);
  }, [overview]);

  const statusData = useMemo(() => {
    if (!overview) return [];
    return [
      { label: '在职', value: overview.active, color: '#1F5C47' },
      { label: '离职', value: overview.resigned, color: '#D9A58E' },
    ];
  }, [overview]);

  const recentHires = useMemo(() => employees.slice(0, 5), [employees]);

  const ageItems = useMemo(() => buildAgeDistribution(employees), [employees]);
  const leadAgeBand = useMemo(() => {
    const sorted = [...ageItems].sort((left, right) => right.value - left.value);
    return sorted[0] || null;
  }, [ageItems]);

  const loading = overviewLoading || listLoading;
  const hasFatalError = Boolean(overviewError) && Boolean(listError) && !overview && !employees.length;

  return (
    <div className={pageStyles.page}>
      <section className={styles.hero} aria-labelledby="dashboard-hero-title">
        <div className={styles.heroTexture} aria-hidden="true" />
        <div className={styles.heroCopy}>
          <span className={styles.heroEyebrow}>
            <Sparkles size={14} />
            PEOPLE OPERATIONS · {getTodayLabel()}
          </span>
          <h1 id="dashboard-hero-title" className={styles.heroTitle}>
            {getGreeting()}，{user?.name || '人事伙伴'}
          </h1>
          <p className={styles.heroDesc}>
            {overview
              ? `今天团队共有 ${overview.active} 位在职伙伴，${overview.newHiresThisYear} 位同事在今年加入。${overview.resigned > 0 ? `另有 ${overview.resigned} 位离职伙伴的档案已妥善留存。` : '目前全员在职，团队状态稳定。'}`
              : '正在读取团队最新状态，为今天的人事工作做好准备。'}
          </p>
          <div className={styles.heroActions}>
            {canCreate && (
              <button type="button" className={styles.heroPrimary} onClick={() => navigate('/employees?action=create')}>
                <UserPlus size={16} />
                办理入职
              </button>
            )}
            <button type="button" className={styles.heroGhost} onClick={() => navigate('/employees')}>
              查看员工名册
              <ArrowUpRight size={16} />
            </button>
          </div>
        </div>
        <div className={styles.heroVisual} aria-hidden="true">
          <span className={styles.heroRingLarge} />
          <span className={styles.heroRingSmall} />
          <div className={styles.heroFigureWrap}>
            <span className={styles.heroFigureLabel}>在册伙伴</span>
            <strong className={styles.heroFigure}>{overview ? overview.total : '—'}</strong>
            <div className={styles.heroAvatars}>
              {recentHires.slice(0, 4).map((employee) => (
                <span key={employee.id} className={styles.heroAvatar}>
                  <EmployeeAvatar name={employee.name} size={32} radius={999} />
                </span>
              ))}
              {overview && overview.total > 4 && <span className={styles.heroAvatarMore}>+{overview.total - 4}</span>}
            </div>
          </div>
        </div>
      </section>

      {hasFatalError ? (
        <div className={pageStyles.card}>
          <ErrorState
            title="暂时无法连接人事服务"
            message={overviewError || listError || '请检查后端服务是否已启动'}
            onRetry={handleRetry}
          />
        </div>
      ) : (
        <>
          <section className={styles.statGrid} aria-label="人事核心指标">
            <article className={`${pageStyles.card} ${styles.statCard}`}>
              <div className={styles.statTop}>
                <span className={styles.statLabel}>员工总数</span>
                <span className={`${styles.statIcon} ${styles.iconBrand}`}>
                  <Users size={19} />
                </span>
              </div>
              {overview ? (
                <>
                  <div className={styles.statValue}>
                    {overview.total}
                    <em>人</em>
                  </div>
                  <div className={styles.statFoot}>覆盖 {departmentCount} 个部门 · 含在职与离职档案</div>
                </>
              ) : (
                <Skeleton active paragraph={false} title={{ width: '60%' }} />
              )}
            </article>

            <article className={`${pageStyles.card} ${styles.statCard}`}>
              <div className={styles.statTop}>
                <span className={styles.statLabel}>在职员工</span>
                <span className={`${styles.statIcon} ${styles.iconGreen}`}>
                  <UserCheck size={19} />
                </span>
              </div>
              {overview ? (
                <>
                  <div className={styles.statValue}>
                    {overview.active}
                    <em>人</em>
                  </div>
                  <div className={styles.statProgressRow}>
                    <div className={styles.statProgress} aria-hidden="true">
                      <span style={{ width: `${activeRate}%` }} />
                    </div>
                    <span>在职率 {activeRate}%</span>
                  </div>
                </>
              ) : (
                <Skeleton active paragraph={false} title={{ width: '60%' }} />
              )}
            </article>

            <article className={`${pageStyles.card} ${styles.statCard}`}>
              <div className={styles.statTop}>
                <span className={styles.statLabel}>本年新入职</span>
                <span className={`${styles.statIcon} ${styles.iconAccent}`}>
                  <UserPlus size={19} />
                </span>
              </div>
              {overview ? (
                <>
                  <div className={styles.statValue}>
                    {overview.newHiresThisYear}
                    <em>人</em>
                  </div>
                  <div className={styles.statFoot}>入职日期落在 {new Date().getFullYear()} 年的员工</div>
                </>
              ) : (
                <Skeleton active paragraph={false} title={{ width: '60%' }} />
              )}
            </article>

            <article className={`${pageStyles.card} ${styles.statCard}`}>
              <div className={styles.statTop}>
                <span className={styles.statLabel}>平均年龄</span>
                <span className={`${styles.statIcon} ${styles.iconGold}`}>
                  <Gauge size={19} />
                </span>
              </div>
              {overview ? (
                <>
                  <div className={styles.statValue}>
                    {formatNumber(overview.avgAge)}
                    <em>岁</em>
                  </div>
                  <div className={styles.statFoot}>
                    年龄区间 {overview.minAge}–{overview.maxAge} 岁 · 团队结构均衡
                  </div>
                </>
              ) : (
                <Skeleton active paragraph={false} title={{ width: '60%' }} />
              )}
            </article>
          </section>

          <section className={styles.insightGrid}>
            <article className={`${pageStyles.card} ${styles.panel}`}>
              <div className={pageStyles.sectionHead}>
                <div>
                  <h2 className={pageStyles.sectionTitle}>部门人员分布</h2>
                  <p className={pageStyles.sectionDesc}>各团队在册人数与占比，按规模从高到低排列</p>
                </div>
                <button type="button" className={styles.textLink} onClick={() => navigate('/departments')}>
                  部门管理
                  <ArrowRight size={14} />
                </button>
              </div>
              {loading && !overview ? (
                <Skeleton active paragraph={{ rows: 6 }} />
              ) : departmentItems.length ? (
                <BarList items={departmentItems} ariaLabel="各部门人数分布" />
              ) : (
                <div className={styles.panelEmpty}>暂无部门数据</div>
              )}
            </article>

            <article className={`${pageStyles.card} ${styles.panel}`}>
              <div className={pageStyles.sectionHead}>
                <div>
                  <h2 className={pageStyles.sectionTitle}>人员状态</h2>
                  <p className={pageStyles.sectionDesc}>在职与离职人员构成</p>
                </div>
              </div>
              {overview ? (
                <div className={styles.statusBody}>
                  <DonutChart
                    data={statusData}
                    centerValue={`${activeRate}%`}
                    centerLabel="在职率"
                    ariaLabel={`在职 ${overview.active} 人，离职 ${overview.resigned} 人，在职率 ${activeRate}%`}
                  />
                  <div className={styles.statusLegend}>
                    <div className={styles.legendItem}>
                      <span className={styles.legendDot} style={{ background: '#1F5C47' }} />
                      <div>
                        <span className={styles.legendLabel}>在职</span>
                        <strong>
                          {overview.active}
                          <em>人</em>
                        </strong>
                      </div>
                      <span className={styles.legendPercent}>{formatPercent(overview.active, overview.total)}</span>
                    </div>
                    <div className={styles.legendItem}>
                      <span className={styles.legendDot} style={{ background: '#D9A58E' }} />
                      <div>
                        <span className={styles.legendLabel}>离职</span>
                        <strong>
                          {overview.resigned}
                          <em>人</em>
                        </strong>
                      </div>
                      <span className={styles.legendPercent}>{formatPercent(overview.resigned, overview.total)}</span>
                    </div>
                    <p className={styles.legendNote}>离职档案完整保留，可在员工管理中随时办理复职。</p>
                  </div>
                </div>
              ) : (
                <Skeleton active paragraph={{ rows: 5 }} />
              )}
            </article>
          </section>

          <section className={styles.lowerGrid}>
            <article className={`${pageStyles.card} ${styles.panel}`}>
              <div className={pageStyles.sectionHead}>
                <div>
                  <h2 className={pageStyles.sectionTitle}>最近入职</h2>
                  <p className={pageStyles.sectionDesc}>按入职日期倒序展示最新加入的伙伴</p>
                </div>
                <button
                  type="button"
                  className={styles.textLink}
                  onClick={() => navigate('/employees?sortBy=hireDate&sortOrder=desc')}
                >
                  全部名册
                  <ArrowRight size={14} />
                </button>
              </div>
              {listLoading && !employees.length ? (
                <Skeleton active avatar paragraph={{ rows: 3 }} />
              ) : recentHires.length ? (
                <ul className={styles.hireList}>
                  {recentHires.map((employee) => (
                    <li key={employee.id} className={styles.hireItem}>
                      <EmployeeAvatar name={employee.name} size={42} radius={13} />
                      <div className={styles.hireInfo}>
                        <div className={styles.hireNameRow}>
                          <strong>{employee.name}</strong>
                          <span className={styles.hirePosition}>{employee.position}</span>
                        </div>
                        <div className={styles.hireMeta}>
                          <DeptBadge
                            name={employee.department}
                            color={pickDeptColor(employee.department, DEPT_COLORS)}
                          />
                          <span className={styles.hireTenure}>司龄 {formatTenure(employee.hireDate)}</span>
                        </div>
                      </div>
                      <div className={styles.hireDate}>
                        <CalendarRange size={14} aria-hidden="true" />
                        <span>{formatDate(employee.hireDate)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : listError ? (
                <ErrorState title="员工数据加载失败" message={listError} onRetry={() => loadEmployees()} />
              ) : (
                <div className={styles.panelEmpty}>暂无员工档案</div>
              )}
            </article>

            <article className={`${pageStyles.card} ${styles.panel}`}>
              <div className={pageStyles.sectionHead}>
                <div>
                  <h2 className={pageStyles.sectionTitle}>年龄结构</h2>
                  <p className={pageStyles.sectionDesc}>当前团队各年龄段人数分布</p>
                </div>
                <button type="button" className={styles.textLink} onClick={() => navigate('/analytics')}>
                  深入分析
                  <ArrowRight size={14} />
                </button>
              </div>
              {listLoading && !employees.length ? (
                <Skeleton active paragraph={{ rows: 5 }} />
              ) : employees.length ? (
                <>
                  <ColumnChart
                    items={ageItems.map((item, index) => ({
                      ...item,
                      color: CHART_COLORS[index % CHART_COLORS.length],
                    }))}
                    height={200}
                    ariaLabel={`年龄结构分布：${ageItems.map((item) => `${item.label} ${item.value} 人`).join('，')}`}
                  />
                  {leadAgeBand && leadAgeBand.value > 0 && (
                    <div className={styles.chartNote}>
                      <span className={styles.noteAccent} />
                      <p>
                        <strong>{leadAgeBand.label}</strong> 是团队主力，共 {leadAgeBand.value} 人，占比{' '}
                        {formatPercent(leadAgeBand.value, employees.length)}。
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className={styles.panelEmpty}>暂无员工档案</div>
              )}
            </article>
          </section>
        </>
      )}
    </div>
  );
}
