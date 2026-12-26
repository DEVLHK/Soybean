import { WEEKDAY_FULL, WEEKDAY_SHORT } from './constants';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseDateStr(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatMonth(year: number, monthIndex0: number): string {
  return `${year}-${pad2(monthIndex0 + 1)}`;
}

export function formatMonthLabel(monthStr: string): string {
  const [y, m] = monthStr.split('-').map(Number);
  return `${y} 年 ${m} 月`;
}

export function shiftMonthStr(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return formatMonth(d.getFullYear(), d.getMonth());
}

export interface MatrixDayMeta {
  dateStr: string;
  month: number;
  day: number;
  weekday: number;
  weekdayShort: string;
  weekdayFull: string;
  isWeekend: boolean;
}

export function getMonthDays(monthStr: string): MatrixDayMeta[] {
  const [y, m] = monthStr.split('-').map(Number);
  const total = new Date(y, m, 0).getDate();
  const list: MatrixDayMeta[] = [];
  for (let day = 1; day <= total; day += 1) {
    const d = new Date(y, m - 1, day);
    const wd = d.getDay();
    list.push({
      dateStr: `${y}-${pad2(m)}-${pad2(day)}`,
      month: m,
      day,
      weekday: wd,
      weekdayShort: WEEKDAY_SHORT[wd],
      weekdayFull: WEEKDAY_FULL[wd],
      isWeekend: wd === 0 || wd === 6
    });
  }
  return list;
}

export function getDateRangeDays(startDateStr: string, count: number): MatrixDayMeta[] {
  const list: MatrixDayMeta[] = [];
  const start = parseDateStr(startDateStr);
  for (let i = 0; i < count; i += 1) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const wd = d.getDay();
    list.push({
      dateStr: formatDate(d),
      month: d.getMonth() + 1,
      day: d.getDate(),
      weekday: wd,
      weekdayShort: WEEKDAY_SHORT[wd],
      weekdayFull: WEEKDAY_FULL[wd],
      isWeekend: wd === 0 || wd === 6
    });
  }
  return list;
}

export function getMondayOfWeek(dateStr: string): string {
  const d = parseDateStr(dateStr);
  const wd = d.getDay();
  const diff = wd === 0 ? -6 : 1 - wd;
  d.setDate(d.getDate() + diff);
  return formatDate(d);
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseDateStr(dateStr);
  d.setDate(d.getDate() + delta);
  return formatDate(d);
}

export function getWeekDays(mondayStr: string): {
  dateStr: string;
  mmdd: string;
  weekdayFull: string;
  isWeekend: boolean;
}[] {
  const list = [];
  for (let i = 0; i < 7; i += 1) {
    const ds = addDays(mondayStr, i);
    const d = parseDateStr(ds);
    const wd = d.getDay();
    list.push({
      dateStr: ds,
      mmdd: ds.slice(5),
      weekdayFull: WEEKDAY_FULL[wd],
      isWeekend: wd === 0 || wd === 6
    });
  }
  return list;
}

export function isWeekendDate(dateStr: string): boolean {
  const wd = parseDateStr(dateStr).getDay();
  return wd === 0 || wd === 6;
}

export function getWeekdayFull(dateStr: string): string {
  return WEEKDAY_FULL[parseDateStr(dateStr).getDay()];
}

/** 生成周一为首日的月历网格（前置空位 + 当月日期 + 尾补齐至 7 的倍数） */
export function getCalendarCells(monthStr: string): Array<{
  dateStr: string | null;
  day: number | null;
  isWeekend: boolean;
}> {
  const days = getMonthDays(monthStr);
  const firstWd = days[0]?.weekday ?? 1;
  const leadingBlanks = firstWd === 0 ? 6 : firstWd - 1;
  const cells: Array<{ dateStr: string | null; day: number | null; isWeekend: boolean }> = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push({ dateStr: null, day: null, isWeekend: i >= 5 });
  }
  for (const item of days) {
    cells.push({ dateStr: item.dateStr, day: item.day, isWeekend: item.isWeekend });
  }
  while (cells.length % 7 !== 0) {
    const col = cells.length % 7;
    cells.push({ dateStr: null, day: null, isWeekend: col >= 5 });
  }
  return cells;
}

export function nowHHmm(): string {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
