export const DUTY_PERMS = {
  SCHEDULE: 'B_PROJ_DUTY::BTN_SCHEDULE',
  CHECKIN: 'B_PROJ_DUTY::BTN_CHECKIN',
  SHIFT_CONFIG: 'B_PROJ_DUTY::BTN_SHIFT_CONFIG'
} as const;

export type DutyViewMode = 'matrix' | 'week' | 'calendar' | 'list' | 'stats';

export const VIEW_TABS: { key: DutyViewMode; label: string }[] = [
  { key: 'matrix', label: '排班矩阵' },
  { key: 'week', label: '周视图' },
  { key: 'calendar', label: '月历(+N折叠)' },
  { key: 'list', label: '排班列表' },
  { key: 'stats', label: '值班统计' }
];

export const SHIFT_PRESET_COLORS = ['#646cff', '#0ea5e9', '#7c3aed', '#009957', '#f59e0b', '#ec4899'] as const;

export const PROOF_MAX_BYTES = 5 * 1024 * 1024;
export const PROOF_MAX_COUNT = 9;

export const WEEKDAY_SHORT = ['日', '一', '二', '三', '四', '五', '六'] as const;
export const WEEKDAY_FULL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;
export const WEEK_HEADER_MON = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;
