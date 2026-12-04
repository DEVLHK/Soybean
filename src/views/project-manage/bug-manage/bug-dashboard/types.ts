/** 禅道缺陷监控看板 — 领域类型（可直接放入页面目录） */

export type BugStatus = '激活' | '已解决' | '已关闭';

export type DateKey = 'all' | 'd7' | 'd14' | 'd30';

export type ListView = 'overdue' | 'high' | 'reopen';

export type SortKey = 'age' | 'severity' | 'created';

export type Severity = 1 | 2 | 3 | 4;

export type StaffRole = '厂商开发' | '银行测试';

/** 列表/图表使用的统一缺陷模型 */
export interface Bug {
  id: number;
  /** 禅道项目 id，与缺陷批量指派页的 projectId 一致 */
  projectId?: string;
  title: string;
  module: string;
  severity: Severity;
  /** 显示用，如 P1 */
  priority: string;
  priorityValue: Severity;
  status: BugStatus;
  resolution: string;
  assignee: string;
  creator: string;
  /** YYYY-MM-DD */
  created: string;
  /** YYYY-MM-DD，未解决则为空字符串 */
  resolved: string;
  /** 本轮激活起始日 YYYY-MM-DD */
  cycleStart: string;
  reactivated: boolean;
  /** 激活天数（激活中按截至日，已修复按解决日） */
  age: number;
  sla: number;
  overdue: boolean;
  role: StaffRole;
}

/** 接入禅道 REST 前的精简入参（mock 与 mapper 的输出） */
export interface BugInput {
  id: number;
  projectId?: string;
  title: string;
  module: string;
  severity: Severity;
  priority: Severity;
  status: BugStatus;
  resolution: string;
  assignee: string;
  creator: string;
  created: string;
  resolved: string;
  cycleStart: string;
  reactivated: boolean;
}

export interface DashboardFilters {
  /** 空数组表示不按项目过滤（示例数据）；接入接口后默认选中 DEFAULT_PROJECT_ID */
  projectIds: string[];
  module: string;
  severity: string;
  assignee: string;
  dateKey: DateKey;
}

export interface KpiSummary {
  active: number;
  open: number;
  overdue: number;
  high: number;
  todayNew: number;
  todayRes: number;
  avg: number;
  avgN: number;
  reopened: number;
  rate: number;
  rateN: number;
  takeaway: string;
}

export interface TrendSeries {
  days: string[];
  labels: string[];
  news: number[];
  ress: number[];
  cumNew: number[];
  cumRes: number[];
  net: number[];
  gap: number[];
}

export interface OwnerRankRow {
  name: string;
  role: StaffRole;
  open: number;
  overdue: number;
  avgAge: number;
  reopened: number;
}

export interface NamedCount {
  label: string;
  value: number;
  meta?: string;
}

export interface AgingBucket {
  label: string;
  values: [number, number, number, number];
  total: number;
}

/**
 * 后端看板列表记录（追加到 Api.ProjectManage.BugDashboardRecord）。
 * 在 BugAssignRecord 字段之上补充看板所需的严重程度、模块、解决日、激活次数等。
 * 现有 fetchGetBugAssignList 不足以支撑本页，请勿直接拿来当全量快照。
 */
export interface BugDashboardRecord {
  bugId: number;
  projectId: string;
  bugTitle: string;
  openedDate: string;
  currentAssignee: string;
  currentAssigneeName: string;
  assignedDate: string | null;
  /** zt_bug.status：active / resolved / inprogress / pendingfortest / closed */
  status: string;
  severity?: number;
  pri?: number;
  moduleName?: string;
  resolvedDate?: string | null;
  closedDate?: string | null;
  activatedCount?: number;
  activatedDate?: string | null;
  openedByName?: string;
  resolution?: string;
}

/** @deprecated 仅保留给旧 mapper 兼容，新代码请用 BugDashboardRecord */
export interface ZentaoBugRaw {
  id: number;
  title: string;
  module?: number;
  moduleName?: string;
  severity?: number;
  pri?: number;
  status?: string;
  resolution?: string;
  assignedTo?: string | { account?: string; realname?: string };
  openedBy?: string | { account?: string; realname?: string };
  openedDate?: string;
  resolvedDate?: string;
  closedDate?: string;
  activatedCount?: number;
  activatedDate?: string;
}

export interface ZentaoBugList {
  page?: number;
  total?: number;
  limit?: number;
  bugs?: ZentaoBugRaw[];
}
