import type { DateKey, ListView, Severity, SortKey } from './types';

/** 示例数据统计时点，接入真实数据后改为当天 */
export const AS_OF = '2026-11-24';

/** 示例数据窗口起点（约 6 周） */
export const RANGE_START = '2026-10-13';

/** 与缺陷批量指派页相同的前端项目常量，勿另起一份名单 */
export const PROJECT_OPTIONS = [
  { label: '1982-CBL UAT', value: '1982' },
  { label: '1948-CBL SIT', value: '1948' }
];

export const DEFAULT_PROJECT_ID = '1982';

export const MODULES = ['登录认证', '贷款申请', '额度风控', '审批流程', '还款账务', '报表对账'] as const;

export const DEVS = ['陈德坤', '黄雨欣', '刘洋', '周明'] as const;

export const TESTERS = ['Afzalur Rahman', 'Al Amin', 'Muktadir Ahmed', 'Fatima Begum'] as const;

export const PEOPLE = [...DEVS, ...TESTERS] as const;

export const DEV_SET = new Set<string>(DEVS);

/** SLA：超过该天数仍为「激活」即超期 */
export const SLA: Record<Severity, number> = {
  1: 1,
  2: 3,
  3: 5,
  4: 10
};

export const SEV_FULL: Record<Severity, string> = {
  1: 'S1 严重',
  2: 'S2 主要',
  3: 'S3 一般',
  4: 'S4 细微'
};

export const STATUSES = ['激活', '已解决', '已关闭'] as const;

/** 与 bug-assign 页 bugStatusLabels 对齐：进行中视为仍激活，待测试视为已解决待验证 */
export const ZENTAO_STATUS_MAP: Record<string, '激活' | '已解决' | '已关闭'> = {
  active: '激活',
  inprogress: '激活',
  resolved: '已解决',
  pendingfortest: '已解决',
  closed: '已关闭',
  激活: '激活',
  进行中: '激活',
  已解决: '已解决',
  待测试: '已解决',
  已关闭: '已关闭'
};

export const BUG_STATUS_LABELS: Record<string, string> = {
  active: '激活',
  resolved: '已解决',
  inprogress: '进行中',
  pendingfortest: '待测试',
  closed: '已关闭'
};

export const DATE_OPTIONS: { value: DateKey; label: string }[] = [
  { value: 'all', label: '全部（近 6 周）' },
  { value: 'd7', label: '近 7 天' },
  { value: 'd14', label: '近 14 天' },
  { value: 'd30', label: '近 30 天' }
];

export const LIST_VIEW_OPTIONS: { value: ListView; label: string }[] = [
  { value: 'overdue', label: '超期未处理' },
  { value: 'high', label: '高危未关闭' },
  { value: 'reopen', label: '重新激活' }
];

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'age', label: '按激活天数' },
  { value: 'severity', label: '按严重程度' },
  { value: 'created', label: '按创建日期' }
];

export const SEVERITY_OPTIONS: { value: string; label: string }[] = [
  { value: 'all', label: '全部等级' },
  { value: '1', label: 'S1 严重' },
  { value: '2', label: 'S2 主要' },
  { value: '3', label: 'S3 一般' },
  { value: '4', label: 'S4 细微' }
];

export const AGING_BUCKETS = [
  { label: '0–3 天', lo: 0, hi: 3 },
  { label: '3–7 天', lo: 4, hi: 7 },
  { label: '7–14 天', lo: 8, hi: 14 },
  { label: '14 天以上', lo: 15, hi: 10000 }
] as const;
