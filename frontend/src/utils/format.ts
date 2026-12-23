import dayjs from 'dayjs';
import { AVATAR_TONES } from '@/constants';

export function formatDate(value?: string | null, fallback = '—'): string {
  if (!value) return fallback;
  const date = dayjs(value);
  return date.isValid() ? date.format('YYYY-MM-DD') : value;
}

export function formatDateCN(value?: string | null, fallback = '—'): string {
  if (!value) return fallback;
  const date = dayjs(value);
  return date.isValid() ? date.format('YYYY年M月D日') : value;
}

export function formatMonthDay(value?: string | null, fallback = '—'): string {
  if (!value) return fallback;
  const date = dayjs(value);
  return date.isValid() ? date.format('M月D日') : value;
}

export function getGreeting(): string {
  const hour = dayjs().hour();
  if (hour < 6) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export function getTodayLabel(): string {
  return dayjs().format('M月D日 dddd');
}

/** 精确到月的在职时长（可为小数） */
export function getTenureMonths(hireDate: string, endDate?: string): number {
  if (!hireDate) return 0;
  const start = dayjs(hireDate);
  if (!start.isValid()) return 0;
  const end = endDate ? dayjs(endDate) : dayjs();
  if (!end.isValid() || end.isBefore(start)) return 0;
  return end.diff(start, 'month', true);
}

export function formatTenure(hireDate: string, endDate?: string): string {
  if (!hireDate) return '—';
  const total = Math.max(0, Math.floor(getTenureMonths(hireDate, endDate)));
  const years = Math.floor(total / 12);
  const months = total % 12;
  if (years === 0 && months === 0) return '不足 1 个月';
  if (years === 0) return `${months} 个月`;
  if (months === 0) return `${years} 年`;
  return `${years} 年 ${months} 个月`;
}

export function avatarChar(name: string): string {
  const trimmed = (name || '').trim();
  return trimmed ? trimmed.slice(0, 1) : '?';
}

export function getAvatarTone(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function pickDeptColor(name: string, palette: string[]): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 37 + name.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}

export function formatNumber(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 10 ** digits) / 10 ** digits;
  return String(rounded);
}

export function formatPercent(value: number, total: number): string {
  if (!total) return '0%';
  return `${Math.round((value / total) * 1000) / 10}%`;
}
