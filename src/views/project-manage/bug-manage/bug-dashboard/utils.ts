import { AS_OF, DEV_SET, MODULES, RANGE_START, SEV_FULL, SLA, ZENTAO_STATUS_MAP, AGING_BUCKETS } from './constants';
import type {
  AgingBucket,
  Bug,
  BugDashboardRecord,
  BugInput,
  DashboardFilters,
  DateKey,
  KpiSummary,
  ListView,
  NamedCount,
  OwnerRankRow,
  Severity,
  SortKey,
  TrendSeries,
  ZentaoBugRaw
} from './types';

export function ymd(md: string, year = '2026'): string {
  return md ? `${year}-${md}` : '';
}

function parseDay(s: string): number {
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  return Date.UTC(y, m - 1, d) / 86400000;
}

export function daysBetween(a: string, b: string): number {
  return Math.round(parseDay(b) - parseDay(a));
}

export function addDays(s: string, n: number): string {
  const t = Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)) + n);
  const d = new Date(t);
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mo}-${day}`;
}

export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  let d = from;
  while (d <= to) {
    out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

export function mdLabel(s: string): string {
  return `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;
}

export function roleOf(name: string): Bug['role'] {
  return DEV_SET.has(name) ? '厂商开发' : '银行测试';
}

export function displayName(person: string | { account?: string; realname?: string } | undefined): string {
  if (!person) return '';
  if (typeof person === 'string') return person;
  return person.realname || person.account || '';
}

export function toDateKey(value?: string): string {
  if (!value) return '';
  return value.slice(0, 10);
}

export function rangeStartOf(key: DateKey, asOf = AS_OF): string {
  if (key === 'all') return RANGE_START;
  const n = key === 'd7' ? 6 : key === 'd14' ? 13 : 29;
  return addDays(asOf, -n);
}

export function sparseLabel(i: number, n: number, text: string): string {
  if (n <= 8) return text;
  const marks = new Set<number>([0, n - 1]);
  for (let k = 1; k <= 4; k += 1) marks.add(Math.round((k * (n - 1)) / 5));
  return marks.has(i) ? text : '';
}

export function isSeverity(n: number): n is Severity {
  return n === 1 || n === 2 || n === 3 || n === 4;
}

export function enrichBug(input: BugInput, asOf = AS_OF): Bug {
  const sla = SLA[input.severity];
  const age =
    input.status === '激活'
      ? daysBetween(input.cycleStart, asOf)
      : input.resolved
        ? daysBetween(input.cycleStart, input.resolved)
        : daysBetween(input.cycleStart, asOf);

  return {
    ...input,
    priority: `P${input.priority}`,
    priorityValue: input.priority,
    age,
    sla,
    overdue: input.status === '激活' && age > sla,
    role: roleOf(input.assignee)
  };
}

export function enrichBugs(inputs: BugInput[], asOf = AS_OF): Bug[] {
  return inputs.map(item => enrichBug(item, asOf));
}

export function mapZentaoBugs(raws: ZentaoBugRaw[]): BugInput[] {
  return raws.map(raw => {
    const severity = isSeverity(Number(raw.severity)) ? (Number(raw.severity) as Severity) : 3;
    const priority = isSeverity(Number(raw.pri)) ? (Number(raw.pri) as Severity) : severity;
    const statusKey = String(raw.status || 'active');
    const status = ZENTAO_STATUS_MAP[statusKey] ?? '激活';
    const created = toDateKey(raw.openedDate);
    const resolved = toDateKey(raw.resolvedDate);
    const reactivated = Number(raw.activatedCount || 0) > 0;
    const cycleStart = toDateKey(raw.activatedDate) || created;

    return {
      id: Number(raw.id),
      title: raw.title || '',
      module: raw.moduleName || (raw.module ? `模块 ${raw.module}` : '未分模块'),
      severity,
      priority,
      status,
      resolution: raw.resolution || '',
      assignee: displayName(raw.assignedTo),
      creator: displayName(raw.openedBy),
      created,
      resolved: status === '激活' ? '' : resolved,
      cycleStart,
      reactivated
    };
  });
}

/** 将本系统后端看板记录映射为页面模型（优先使用，不再直连禅道 REST） */
export function mapDashboardRecords(rows: BugDashboardRecord[]): BugInput[] {
  return rows.map(row => {
    const severity = isSeverity(Number(row.severity)) ? (Number(row.severity) as Severity) : 3;
    const priority = isSeverity(Number(row.pri)) ? (Number(row.pri) as Severity) : severity;
    const status = ZENTAO_STATUS_MAP[String(row.status || 'active')] ?? '激活';
    const created = toDateKey(row.openedDate);
    const resolved = toDateKey(row.resolvedDate || row.closedDate || undefined);
    const reactivated = Number(row.activatedCount || 0) > 0;
    const cycleStart = toDateKey(row.activatedDate || undefined) || created;

    return {
      id: Number(row.bugId),
      projectId: row.projectId,
      title: row.bugTitle || '',
      module: row.moduleName || '未分模块',
      severity,
      priority,
      status,
      resolution: row.resolution || '',
      assignee: row.currentAssigneeName || row.currentAssignee || '',
      creator: row.openedByName || '',
      created,
      resolved: status === '激活' ? '' : resolved,
      cycleStart,
      reactivated
    };
  });
}

export function filterBugs(bugs: Bug[], filters: DashboardFilters, asOf = AS_OF): Bug[] {
  const start = rangeStartOf(filters.dateKey, asOf);
  return bugs.filter(bug => {
    if (filters.projectIds.length && bug.projectId && !filters.projectIds.includes(bug.projectId)) return false;
    if (filters.module !== 'all' && bug.module !== filters.module) return false;
    if (filters.severity !== 'all' && String(bug.severity) !== filters.severity) return false;
    if (filters.assignee !== 'all' && bug.assignee !== filters.assignee) return false;
    if (bug.created < start) return false;
    return true;
  });
}

export function summarizeKpis(filtered: Bug[], asOf = AS_OF): KpiSummary {
  const active = filtered.filter(b => b.status === '激活');
  const open = filtered.filter(b => b.status !== '已关闭');
  const overdue = active.filter(b => b.overdue);
  const high = open.filter(b => b.severity <= 2);
  const todayNew = filtered.filter(b => b.created === asOf).length;
  const todayRes = filtered.filter(b => b.resolved === asOf).length;
  const fixed = filtered.filter(b => b.resolved);
  const avg = fixed.length === 0 ? 0 : fixed.reduce((s, b) => s + b.age, 0) / fixed.length;
  const reopened = filtered.filter(b => b.reactivated).length;
  const denom = filtered.filter(b => b.resolved || b.reactivated).length;
  const rate = denom === 0 ? 0 : (reopened / denom) * 100;

  const counts: Record<string, number> = {};
  overdue.forEach(b => {
    counts[b.assignee] = (counts[b.assignee] || 0) + 1;
  });
  let worst = '';
  let worstN = 0;
  Object.keys(counts).forEach(name => {
    if (counts[name] > worstN) {
      worst = name;
      worstN = counts[name];
    }
  });

  const takeaway =
    overdue.length === 0
      ? ''
      : `当前有 ${overdue.length} 个超期未处理缺陷，${worst}名下 ${worstN} 个，数量最多。建议先催办仍卡着的 S1/S2，再清理激活超过 14 天的积压。`;

  return {
    active: active.length,
    open: open.length,
    overdue: overdue.length,
    high: high.length,
    todayNew,
    todayRes,
    avg,
    avgN: fixed.length,
    reopened,
    rate,
    rateN: denom,
    takeaway
  };
}

export function buildTrend(filtered: Bug[], dateKey: DateKey, asOf = AS_OF): TrendSeries {
  const start = rangeStartOf(dateKey, asOf);
  const days = eachDay(start, asOf);
  const news: number[] = [];
  const ress: number[] = [];
  days.forEach(d => {
    news.push(filtered.filter(b => b.created === d).length);
    ress.push(filtered.filter(b => b.resolved === d).length);
  });

  const cumNew: number[] = [];
  const cumRes: number[] = [];
  const net: number[] = [];
  const gap: number[] = [];
  let runningNew = 0;
  let runningRes = 0;
  days.forEach((_, i) => {
    runningNew += news[i];
    runningRes += ress[i];
    cumNew.push(runningNew);
    cumRes.push(runningRes);
    net.push(news[i] - ress[i]);
    gap.push(runningNew - runningRes);
  });

  return {
    days,
    labels: days.map((d, i) => sparseLabel(i, days.length, mdLabel(d))),
    news,
    ress,
    cumNew,
    cumRes,
    net,
    gap
  };
}

export function severityParts(filtered: Bug[]): NamedCount[] {
  return ([1, 2, 3, 4] as Severity[])
    .map(s => ({ label: SEV_FULL[s], value: filtered.filter(b => b.severity === s).length }))
    .filter(item => item.value > 0);
}

export function statusParts(filtered: Bug[]): NamedCount[] {
  return (['激活', '已解决', '已关闭'] as const)
    .map(s => ({ label: s, value: filtered.filter(b => b.status === s).length }))
    .filter(item => item.value > 0);
}

export function moduleBars(filtered: Bug[]): NamedCount[] {
  return MODULES.map(m => {
    const value = filtered.filter(b => b.module === m).length;
    const open = filtered.filter(b => b.module === m && b.status !== '已关闭').length;
    return { label: m, value, meta: `未关闭 ${open}` };
  })
    .filter(item => item.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function ownerRank(filtered: Bug[], asOf = AS_OF): OwnerRankRow[] {
  const names = Array.from(new Set(filtered.map(b => b.assignee)));
  return names
    .map(name => {
      const mine = filtered.filter(b => b.assignee === name);
      const open = mine.filter(b => b.status !== '已关闭');
      const overdue = mine.filter(b => b.overdue);
      const active = mine.filter(b => b.status === '激活');
      const ageBase = active.length > 0 ? active : open;
      const avgAge =
        ageBase.length === 0
          ? 0
          : ageBase.reduce((s, b) => {
              const days = b.status === '激活' ? b.age : b.resolved ? daysBetween(b.resolved, asOf) : b.age;
              return s + days;
            }, 0) / ageBase.length;
      return {
        name,
        role: roleOf(name),
        open: open.length,
        overdue: overdue.length,
        avgAge,
        reopened: mine.filter(b => b.reactivated).length
      };
    })
    .filter(r => r.open > 0 || r.overdue > 0)
    .sort((a, b) => b.overdue - a.overdue || b.open - a.open || b.avgAge - a.avgAge);
}

export function agingBuckets(filtered: Bug[]): AgingBucket[] {
  return AGING_BUCKETS.map(bucket => {
    const items = filtered.filter(b => b.status === '激活' && b.age >= bucket.lo && b.age <= bucket.hi);
    const values: [number, number, number, number] = [
      items.filter(b => b.severity === 1).length,
      items.filter(b => b.severity === 2).length,
      items.filter(b => b.severity === 3).length,
      items.filter(b => b.severity === 4).length
    ];
    return { label: bucket.label, values, total: values.reduce((s, n) => s + n, 0) };
  });
}

export function listBugs(filtered: Bug[], view: ListView, sortKey: SortKey): Bug[] {
  const rows =
    view === 'overdue'
      ? filtered.filter(b => b.overdue)
      : view === 'high'
        ? filtered.filter(b => b.severity <= 2 && b.status !== '已关闭')
        : filtered.filter(b => b.reactivated);

  return rows.slice().sort((a, b) => {
    if (sortKey === 'severity') return a.severity - b.severity || b.age - a.age || a.id - b.id;
    if (sortKey === 'created') return a.created < b.created ? 1 : a.created > b.created ? -1 : b.age - a.age;
    return b.age - a.age || a.severity - b.severity || a.id - b.id;
  });
}

export function listCounts(filtered: Bug[]): Record<ListView, number> {
  return {
    overdue: filtered.filter(b => b.overdue).length,
    high: filtered.filter(b => b.severity <= 2 && b.status !== '已关闭').length,
    reopen: filtered.filter(b => b.reactivated).length
  };
}

export function nudgeTextFor(bug: Bug): string {
  if (bug.status === '已解决') {
    return `【缺陷催办】${bug.assignee}，#${bug.id}「${bug.title}」已解决，正待你验证关闭。严重程度 ${SEV_FULL[bug.severity]}，优先级 ${bug.priority}。请尽快在禅道里回归并关闭，避免验证积压。谢谢。`;
  }
  const late = bug.overdue ? `，已超过处理时限（${bug.sla} 天）` : `，处理时限为 ${bug.sla} 天`;
  return `【缺陷催办】${bug.assignee}，你名下的 #${bug.id}「${bug.title}」当前为激活状态，严重程度 ${SEV_FULL[bug.severity]}，优先级 ${bug.priority}，已激活 ${bug.age} 天${late}。请尽快处理并在禅道更新状态。谢谢。`;
}

export function formatRate(kpi: KpiSummary): string {
  return kpi.rateN === 0 ? '—' : `${Math.round(kpi.rate * 10) / 10}%`;
}

export function formatAvg(kpi: KpiSummary): string {
  return kpi.avgN === 0 ? '—' : `${kpi.avg.toFixed(1)} 天`;
}
