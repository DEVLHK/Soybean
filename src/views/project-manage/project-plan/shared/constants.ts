/** 视图内部类型与常量（接口类型在 Api.ProjectPlan） */

export type ZoomLevel = 'day' | 'week' | 'month' | 'quarter' | 'year';
export type ViewMode = 'table' | 'gantt' | 'kanban';

/** 上次选择（项目/计划），不复用已废弃的 project-plan-data */
export const SELECTION_STORAGE_KEY = 'project-plan-selection';

/** 任务状态 → UI-SPEC 0.2 */
export const TASK_STATUS_ORDER: Api.ProjectPlan.TaskStatus[] = ['wait', 'doing', 'pause', 'done', 'closed', 'cancel'];

export const MILESTONE_STATUS_ORDER: Api.ProjectPlan.MilestoneStatus[] = ['pending', 'active', 'achieved', 'delayed'];

export const PRIORITY_ORDER: Api.ProjectPlan.Priority[] = [1, 2, 3, 4];

/** 甘特/Excel 共用颜色（UI-SPEC 0.3）：浅/底色 + 深色/字色 */
export const STATUS_COLORS: Record<Api.ProjectPlan.TaskStatus, [string, string]> = {
  wait: ['#D0D0D0', '#8A8A8A'],
  doing: ['#B3B6FF', '#646CFF'],
  pause: ['#FFE0A3', '#FAAD14'],
  done: ['#A8D8F0', '#4098FC'],
  closed: ['#8FCF9A', '#18A058'],
  cancel: ['#E0E0E0', '#888888']
};

export const OVERDUE_COLORS: [string, string] = ['#F5B5B5', '#CF1322'];
export const TODAY_COLUMN_BG = '#FFE8E8';
export const TODAY_HEADER_BG = '#CF1322';
export const MILESTONE_BG = '#FAAD14';
export const MILESTONE_TEXT = '#3D2A00';

/** Excel 状态单元格底/字色（DESIGN 8.2） */
export const EXCEL_STATUS_FILL: Record<Api.ProjectPlan.TaskStatus, [string, string]> = {
  wait: ['#F0F0F0', '#5C5C5C'],
  doing: ['#D6D7FF', '#2F338F'],
  pause: ['#FFE9C2', '#8A5A00'],
  done: ['#D6EFFF', '#1A5A8A'],
  closed: ['#C6EFC0', '#1B7A2A'],
  cancel: ['#E8E8E8', '#888888']
};

export const EXCEL_MS_FILL: Record<Api.ProjectPlan.MilestoneStatus, [string, string]> = {
  pending: ['#F0F0F0', '#5C5C5C'],
  active: ['#FFE9C2', '#8A5A00'],
  achieved: ['#C6EFC0', '#1B7A2A'],
  delayed: ['#FAD4D4', '#A8071A']
};

export const EXCEL_HEADER_BG = '#2B2F6B';
export const EXCEL_TITLE_BG = '#646CFF';
export const EXCEL_MILESTONE_ROW_BG = '#F0F0F5';

/** 甘特图缩放档位类型（dhtmlx zoom levels 在 gantt-adapter 里构建） */
export type GanttZoomLevel = 'day' | 'week' | 'month' | 'quarter' | 'year';

export const ZOOM_LEVELS: GanttZoomLevel[] = ['day', 'week', 'month', 'quarter', 'year'];

/** 看板六列即六状态（按 TASK_STATUS_ORDER） */

export function taskStatusColor(status: Api.ProjectPlan.TaskStatus): [string, string] {
  return STATUS_COLORS[status];
}

export function msStatusColor(status: Api.ProjectPlan.MilestoneStatus): string {
  switch (status) {
    case 'pending':
      return '#8A8A8A';
    case 'active':
      return '#FAAD14';
    case 'achieved':
      return '#18A058';
    case 'delayed':
      return '#CF1322';
    default:
      return '#8A8A8A';
  }
}

export function priorityColor(priority: Api.ProjectPlan.Priority): string {
  return priority === 1 ? '#CF1322' : '#8A8A8A';
}
