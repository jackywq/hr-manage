import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Select } from 'antd';
import {
  Award,
  Clock3,
  Download,
  Gauge,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react';
import { BarList, ColumnChart } from '@/components/charts';
import { DeptBadge, EmptyState, ErrorState } from '@/components/common';
import { CHART_COLORS } from '@/constants';
import { useAuth } from '@/contexts/auth-context';
import { useHr } from '@/contexts/hr-context';
import { fetchEmployees } from '@/services/hr';
import { getErrorMessage, isAbortError } from '@/services/http';
import type { Employee, EmployeeStatus } from '@/types/hr';
import {
  average,
  buildAgeDistribution,
  buildDepartmentStats,
  buildJoinYearTrend,
  buildTenureDistribution,
  getEmployeeTenureYears,
} from '@/utils/analytics';
import { formatNumber, formatPercent } from '@/utils/format';
import pageStyles from '@/styles/page.less';
import styles from './index.less';

type Scope = 'all' | EmployeeStatus;

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

export default function AnalyticsPage() {
  const { message } = App.useApp();
  const { can } = useAuth();
  const canExport = can('data:export');
  const { departments } = useHr();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>('all');
  const [dept, setDept] = useState<string>('');

  const loadEmployees = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const result = await fetchEmployees({}, signal);
      if (signal?.aborted) return;
      setEmployees(result.list || []);
      setLoaded(true);
      setError(null);
    } catch (err) {
      if (isAbortError(err)) return;
      setError(getErrorMessage(err));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadEmployees(controller.signal);
    return () => controller.abort();
  }, [loadEmployees]);

  const deptOptions = useMemo(() => {
    const names = new Set<string>(departments);
    employees.forEach((item) => names.add(item.department));
    return Array.from(names).sort((left, right) => left.localeCompare(right, 'zh-CN'));
  }, [departments, employees]);

  const deptScoped = useMemo(
    () => employees.filter((item) => !dept || item.department === dept),
    [employees, dept],
  );

  const scopeCounts = useMemo(
    () => ({
      all: deptScoped.length,
      在职: deptScoped.filter((item) => item.status === '在职').length,
      离职: deptScoped.filter((item) => item.status === '离职').length,
    }),
    [deptScoped],
  );

  const filtered = useMemo(
    () => (scope === 'all' ? deptScoped : deptScoped.filter((item) => item.status === scope)),
    [deptScoped, scope],
  );

  const metrics = useMemo(() => {
    const ages = filtered.map((item) => item.age);
    const tenures = filtered.map(getEmployeeTenureYears);
    const active = filtered.filter((item) => item.status === '在职').length;
    const senior = tenures.filter((years) => years >= 5).length;
    return {
      avgAge: average(ages),
      medianAge: median(ages),
      minAge: ages.length ? Math.min(...ages) : 0,
      maxAge: ages.length ? Math.max(...ages) : 0,
      avgTenure: average(tenures),
      maxTenure: tenures.length ? Math.max(...tenures) : 0,
      active,
      resigned: filtered.length - active,
      senior,
    };
  }, [filtered]);

  const ageItems = useMemo(() => buildAgeDistribution(filtered), [filtered]);
  const tenureItems = useMemo(() => buildTenureDistribution(filtered), [filtered]);
  const deptStats = useMemo(() => buildDepartmentStats(filtered), [filtered]);
  const joinTrend = useMemo(() => buildJoinYearTrend(filtered), [filtered]);

  const leadAgeBand = useMemo(
    () => [...ageItems].sort((left, right) => right.value - left.value)[0] || null,
    [ageItems],
  );
  const leadTenureBand = useMemo(
    () => [...tenureItems].sort((left, right) => right.value - left.value)[0] || null,
    [tenureItems],
  );
  const peakYear = useMemo(
    () => [...joinTrend].sort((left, right) => right.value - left.value)[0] || null,
    [joinTrend],
  );

  const hasFilter = scope !== 'all' || Boolean(dept);

  const resetView = () => {
    setScope('all');
    setDept('');
  };

  const handleExport = () => {
    if (!filtered.length) {
      message.warning('当前视图暂无可导出的员工数据');
      return;
    }
    const headers = ['工号', '姓名', '部门', '职位', '年龄', '邮箱', '手机号', '入职日期', '状态', '离职日期'];
    const rows = filtered.map((item) => [
      `EMP-${String(item.id).padStart(4, '0')}`,
      item.name,
      item.department,
      item.position,
      item.age,
      item.email,
      item.phone || '',
      item.hireDate,
      item.status,
      item.leaveDate || '',
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `员工名册_${scope === 'all' ? '全员' : scope}${dept ? `_${dept}` : ''}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success(`已导出 ${filtered.length} 条员工数据`);
  };

  const scopeTabs: { key: Scope; label: string; count: number }[] = [
    { key: 'all', label: '全员', count: scopeCounts.all },
    { key: '在职', label: '在职', count: scopeCounts['在职'] },
    { key: '离职', label: '离职', count: scopeCounts['离职'] },
  ];

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.pageHeader}>
        <div>
          <span className={pageStyles.eyebrow}>PEOPLE INSIGHTS</span>
          <h1 className={pageStyles.title}>数据洞察</h1>
          <p className={pageStyles.subtitle}>
            从年龄结构、司龄分布、部门配置与入职趋势多个维度观察团队，辅助人事决策。
          </p>
        </div>
        <div className={pageStyles.headerActions}>
          <Button
            className={pageStyles.ghostButton}
            icon={<RefreshCw size={15} />}
            onClick={() => loadEmployees()}
            loading={loading}
          >
            刷新数据
          </Button>
          {canExport && (
            <Button
              type="primary"
              className={pageStyles.primaryButton}
              icon={<Download size={15} />}
              onClick={handleExport}
              disabled={!filtered.length}
            >
              导出当前视图
            </Button>
          )}
        </div>
      </div>

      <section className={`${pageStyles.card} ${styles.scopeBar}`} aria-label="分析范围">
        <div className={styles.scopeTabs} role="group" aria-label="人员范围">
          {scopeTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={scope === tab.key}
              className={`${styles.scopeTab} ${scope === tab.key ? styles.scopeTabActive : ''}`}
              onClick={() => setScope(tab.key)}
            >
              {tab.label}
              <span>{tab.count}</span>
            </button>
          ))}
        </div>
        <div className={styles.scopeRight}>
          <label htmlFor="analytics-dept" className={styles.scopeLabel}>
            所属部门
          </label>
          <Select
            id="analytics-dept"
            value={dept || undefined}
            onChange={(value) => setDept(value || '')}
            placeholder="全部部门"
            allowClear
            style={{ width: 180 }}
            options={deptOptions.map((name) => ({ label: name, value: name }))}
          />
          {hasFilter && (
            <button type="button" className={styles.clearButton} onClick={resetView}>
              <RotateCcw size={13} />
              重置视图
            </button>
          )}
        </div>
      </section>

      {error && !loaded ? (
        <div className={pageStyles.card}>
          <ErrorState title="分析数据加载失败" message={error} onRetry={() => loadEmployees()} />
        </div>
      ) : !loaded && loading ? (
        <>
          <section className={styles.kpiGrid} aria-hidden="true">
            {[0, 1, 2, 3].map((item) => (
              <div className={`${pageStyles.card} ${styles.skeletonKpi}`} key={item}>
                <span className={styles.skeletonLineShort} />
                <span className={styles.skeletonBig} />
                <span className={styles.skeletonLine} />
              </div>
            ))}
          </section>
          <div className={`${pageStyles.card} ${styles.skeletonPanel}`} aria-hidden="true">
            <span className={styles.skeletonLineShort} />
            <span className={styles.skeletonBlock} />
          </div>
        </>
      ) : (
        <>
          <section className={styles.kpiGrid} aria-label="核心指标">
            <article className={`${pageStyles.card} ${styles.kpiCard}`}>
              <div className={styles.kpiTop}>
                <span className={styles.kpiLabel}>分析人数</span>
                <span className={`${styles.kpiIcon} ${styles.iconBrand}`}>
                  <Users size={18} />
                </span>
              </div>
              <div className={styles.kpiValue}>
                {filtered.length}
                <em>人</em>
              </div>
              <div className={styles.kpiFoot}>
                覆盖 {deptStats.length} 个部门 · 在职 {metrics.active} / 离职 {metrics.resigned}
              </div>
            </article>

            <article className={`${pageStyles.card} ${styles.kpiCard}`}>
              <div className={styles.kpiTop}>
                <span className={styles.kpiLabel}>平均年龄</span>
                <span className={`${styles.kpiIcon} ${styles.iconAccent}`}>
                  <Gauge size={18} />
                </span>
              </div>
              <div className={styles.kpiValue}>
                {filtered.length ? formatNumber(metrics.avgAge) : '—'}
                <em>岁</em>
              </div>
              <div className={styles.kpiFoot}>
                {filtered.length
                  ? `中位数 ${formatNumber(metrics.medianAge)} 岁 · 区间 ${metrics.minAge}–${metrics.maxAge} 岁`
                  : '当前筛选条件下暂无数据'}
              </div>
            </article>

            <article className={`${pageStyles.card} ${styles.kpiCard}`}>
              <div className={styles.kpiTop}>
                <span className={styles.kpiLabel}>平均司龄</span>
                <span className={`${styles.kpiIcon} ${styles.iconBlue}`}>
                  <Clock3 size={18} />
                </span>
              </div>
              <div className={styles.kpiValue}>
                {filtered.length ? formatNumber(metrics.avgTenure) : '—'}
                <em>年</em>
              </div>
              <div className={styles.kpiFoot}>
                {filtered.length ? `最长司龄 ${formatNumber(metrics.maxTenure)} 年 · 离职员工算至离职日` : '当前筛选条件下暂无数据'}
              </div>
            </article>

            <article className={`${pageStyles.card} ${styles.kpiCard}`}>
              <div className={styles.kpiTop}>
                <span className={styles.kpiLabel}>资深员工</span>
                <span className={`${styles.kpiIcon} ${styles.iconGold}`}>
                  <Award size={18} />
                </span>
              </div>
              <div className={styles.kpiValue}>
                {metrics.senior}
                <em>人</em>
              </div>
              <div className={styles.kpiFoot}>
                司龄 5 年以上 · 占当前范围 {formatPercent(metrics.senior, filtered.length)}
              </div>
            </article>
          </section>

          {filtered.length === 0 ? (
            <div className={pageStyles.card}>
              <EmptyState
                title="该筛选条件下暂无员工数据"
                description={
                  scope === '离职' && !dept
                    ? '目前团队全员在职，还没有离职员工档案。切换到「全员」或「在职」查看其他分析。'
                    : '换一个部门或人员范围试试，或者重置当前视图。'
                }
                action={
                  <Button type="primary" icon={<RotateCcw size={14} />} onClick={resetView}>
                    重置视图
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <section className={styles.chartGrid}>
                <article className={`${pageStyles.card} ${styles.panel}`}>
                  <div className={pageStyles.sectionHead}>
                    <div>
                      <h2 className={pageStyles.sectionTitle}>年龄结构</h2>
                      <p className={pageStyles.sectionDesc}>按年龄段统计当前范围内的人数分布</p>
                    </div>
                    <span className={styles.panelChip}>共 {filtered.length} 人</span>
                  </div>
                  <ColumnChart
                    items={ageItems.map((item, index) => ({
                      ...item,
                      color: CHART_COLORS[index % CHART_COLORS.length],
                    }))}
                    height={230}
                    ariaLabel={`年龄结构：${ageItems.map((item) => `${item.label} ${item.value} 人`).join('，')}`}
                  />
                  {leadAgeBand && leadAgeBand.value > 0 && (
                    <div className={styles.insightNote}>
                      <Lightbulb size={15} />
                      <p>
                        主力年龄段为 <strong>{leadAgeBand.label}</strong>，共 {leadAgeBand.value} 人，占当前范围{' '}
                        {formatPercent(leadAgeBand.value, filtered.length)}。
                      </p>
                    </div>
                  )}
                </article>

                <article className={`${pageStyles.card} ${styles.panel}`}>
                  <div className={pageStyles.sectionHead}>
                    <div>
                      <h2 className={pageStyles.sectionTitle}>司龄分布</h2>
                      <p className={pageStyles.sectionDesc}>在职员工计算至今天，离职员工计算至离职日期</p>
                    </div>
                  </div>
                  <BarList
                    items={tenureItems.map((item, index) => ({
                      ...item,
                      meta: formatPercent(item.value, filtered.length),
                      color: CHART_COLORS[index % CHART_COLORS.length],
                    }))}
                    ariaLabel="司龄分布"
                  />
                  {leadTenureBand && leadTenureBand.value > 0 && (
                    <div className={styles.insightNote}>
                      <Lightbulb size={15} />
                      <p>
                        团队中 <strong>{leadTenureBand.label}</strong> 司龄的伙伴最多，共 {leadTenureBand.value} 人。
                      </p>
                    </div>
                  )}
                </article>
              </section>

              <section className={styles.chartGrid}>
                <article className={`${pageStyles.card} ${styles.panel}`}>
                  <div className={pageStyles.sectionHead}>
                    <div>
                      <h2 className={pageStyles.sectionTitle}>部门人数排行</h2>
                      <p className={pageStyles.sectionDesc}>各团队人数与平均年龄，按规模从高到低排列</p>
                    </div>
                  </div>
                  <BarList
                    items={deptStats.map((item) => ({
                      label: item.name,
                      value: item.count,
                      color: item.color,
                      meta: `平均 ${formatNumber(item.avgAge)} 岁`,
                    }))}
                    ariaLabel="部门人数排行"
                  />
                </article>

                <article className={`${pageStyles.card} ${styles.panel}`}>
                  <div className={pageStyles.sectionHead}>
                    <div>
                      <h2 className={pageStyles.sectionTitle}>入职年份趋势</h2>
                      <p className={pageStyles.sectionDesc}>按入职年份统计人数，观察团队扩张节奏</p>
                    </div>
                  </div>
                  <ColumnChart
                    items={joinTrend.map((item) => ({
                      ...item,
                      color: '#E0784B',
                    }))}
                    height={218}
                    ariaLabel={`入职年份趋势：${joinTrend.map((item) => `${item.label} 年 ${item.value} 人`).join('，')}`}
                  />
                  {peakYear && (
                    <div className={styles.insightNote}>
                      <Lightbulb size={15} />
                      <p>
                        <strong>{peakYear.label} 年</strong> 入职人数最多，共 {peakYear.value} 人。
                      </p>
                    </div>
                  )}
                </article>
              </section>

              <section className={`${pageStyles.card} ${styles.tablePanel}`}>
                <div className={pageStyles.sectionHead}>
                  <div>
                    <h2 className={pageStyles.sectionTitle}>部门画像</h2>
                    <p className={pageStyles.sectionDesc}>对比各部门人员规模、状态构成与年龄司龄特征</p>
                  </div>
                  <span className={styles.panelChip}>{deptStats.length} 个部门</span>
                </div>
                <div className={styles.tableScroll}>
                  <table className={styles.profileTable}>
                    <thead>
                      <tr>
                        <th>部门</th>
                        <th>人数</th>
                        <th>在职</th>
                        <th>离职</th>
                        <th>在职率</th>
                        <th>平均年龄</th>
                        <th>平均司龄</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deptStats.map((item) => (
                        <tr key={item.name}>
                          <td>
                            <DeptBadge name={item.name} color={item.color} />
                          </td>
                          <td>
                            <strong>{item.count}</strong>
                            <span className={styles.tableUnit}>人</span>
                          </td>
                          <td className={styles.activeCell}>{item.active}</td>
                          <td className={styles.resignedCell}>{item.resigned}</td>
                          <td>
                            <div className={styles.rateCell}>
                              <div className={styles.rateTrack} aria-hidden="true">
                                <span style={{ width: `${item.count ? (item.active / item.count) * 100 : 0}%` }} />
                              </div>
                              <span>{formatPercent(item.active, item.count)}</span>
                            </div>
                          </td>
                          <td>{formatNumber(item.avgAge)} 岁</td>
                          <td>{formatNumber(item.avgTenureYears)} 年</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
