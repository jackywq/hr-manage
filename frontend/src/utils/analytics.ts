import { CHART_COLORS, DEPT_COLORS } from '@/constants';
import type { Employee } from '@/types/hr';
import { getTenureMonths, pickDeptColor } from './format';

export interface AgeBand {
  key: string;
  label: string;
  min: number;
  max: number;
}

export const AGE_BANDS: AgeBand[] = [
  { key: '16-24', label: '16–24 岁', min: 16, max: 24 },
  { key: '25-34', label: '25–34 岁', min: 25, max: 34 },
  { key: '35-44', label: '35–44 岁', min: 35, max: 44 },
  { key: '45-54', label: '45–54 岁', min: 45, max: 54 },
  { key: '55+', label: '55 岁以上', min: 55, max: 80 },
];

export interface TenureBand {
  key: string;
  label: string;
  minMonths: number;
  maxMonths: number;
}

export const TENURE_BANDS: TenureBand[] = [
  { key: 'lt1', label: '1 年以内', minMonths: 0, maxMonths: 12 },
  { key: '1-3', label: '1–3 年', minMonths: 12, maxMonths: 36 },
  { key: '3-5', label: '3–5 年', minMonths: 36, maxMonths: 60 },
  { key: '5-8', label: '5–8 年', minMonths: 60, maxMonths: 96 },
  { key: '8+', label: '8 年以上', minMonths: 96, maxMonths: Infinity },
];

export interface NamedValue {
  label: string;
  value: number;
  color?: string;
}

export interface DepartmentStat {
  name: string;
  count: number;
  active: number;
  resigned: number;
  avgAge: number;
  avgTenureYears: number;
  share: number;
  color: string;
}

export function average(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** 离职员工用离职日期计算司龄，在职员工计算至今天 */
export function getTenureEndDate(employee: Pick<Employee, 'status' | 'leaveDate'>): string | undefined {
  return employee.status === '离职' && employee.leaveDate ? employee.leaveDate : undefined;
}

export function getEmployeeTenureYears(employee: Pick<Employee, 'hireDate' | 'status' | 'leaveDate'>): number {
  return Math.max(0, getTenureMonths(employee.hireDate, getTenureEndDate(employee)) / 12);
}

export function buildAgeDistribution(employees: Employee[]): NamedValue[] {
  return AGE_BANDS.map((band, index) => ({
    label: band.label,
    value: employees.filter((item) => item.age >= band.min && item.age <= band.max).length,
    color: CHART_COLORS[index % CHART_COLORS.length],
  }));
}

export function buildTenureDistribution(employees: Employee[]): NamedValue[] {
  return TENURE_BANDS.map((band, index) => ({
    label: band.label,
    value: employees.filter((item) => {
      const months = getTenureMonths(item.hireDate, getTenureEndDate(item));
      return months >= band.minMonths && months < band.maxMonths;
    }).length,
    color: CHART_COLORS[index % CHART_COLORS.length],
  }));
}

export function buildDepartmentStats(employees: Employee[], orderedDepartments?: string[]): DepartmentStat[] {
  const names = new Set<string>(orderedDepartments || []);
  employees.forEach((item) => names.add(item.department));

  const total = employees.length;
  return Array.from(names)
    .map((name) => {
      const members = employees.filter((item) => item.department === name);
      const active = members.filter((item) => item.status === '在职').length;
      return {
        name,
        count: members.length,
        active,
        resigned: members.length - active,
        avgAge: average(members.map((item) => item.age)),
        avgTenureYears: average(members.map(getEmployeeTenureYears)),
        share: total ? members.length / total : 0,
        color: pickDeptColor(name, DEPT_COLORS),
      };
    })
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name, 'zh-CN'));
}

export function buildJoinYearTrend(employees: Employee[]): NamedValue[] {
  const counts = new Map<string, number>();
  employees.forEach((item) => {
    const year = item.hireDate?.slice(0, 4);
    if (!year) return;
    counts.set(year, (counts.get(year) || 0) + 1);
  });
  return Array.from(counts.entries())
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([year, count]) => ({ label: year, value: count }));
}
