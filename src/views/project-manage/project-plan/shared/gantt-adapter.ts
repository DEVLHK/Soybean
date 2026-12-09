/**
 * store 模型 ⇄ dhtmlx-gantt 数据映射（DESIGN.md 第 5 节）。
 * 关键：库内日期为闭区间（含结束日），dhtmlx end_date 为开区间：入 +1 天，回写 −1 天。
 */
import dayjs from 'dayjs';
import type { Gantt, ZoomLevel as DhtmlxZoomLevel } from 'dhtmlx-gantt';
import { OVERDUE_COLORS, STATUS_COLORS } from './constants';
import type { ZoomLevel } from './constants';
import { compareTaskSchedule, taskCode } from './rules';

type Task = Api.ProjectPlan.Task;
type Milestone = Api.ProjectPlan.Milestone;
/** 独立甘特实例（每次挂载经 Gantt.getGanttInstance() 创建；不要用全局单例） */
type GanttInstance = ReturnType<typeof Gantt.getGanttInstance>;

export interface GanttTaskRow {
  id: string;
  text: string;
  start_date: string;
  end_date: string;
  progress: number;
  parent?: string;
  type?: string;
  color?: string;
  progress_color?: string;
  open?: boolean;
  /** 业务 id（milestoneId / taskId），事件回查用 */
  kind?: 'milestone' | 'task';
  bizId?: number;
  /** 里程碑显示状态色 */
  milestoneStatus?: Api.ProjectPlan.MilestoneStatus;
  /** 是否超期（红色系） */
  overdue?: boolean;
}

export interface GanttLink {
  id: string;
  source: number;
  target: number;
  type: '0';
}

/** 闭区间 → 开区间（+1 天） */
export function toGanttEnd(endDate: string): string {
  return dayjs(endDate).add(1, 'day').format('YYYY-MM-DD');
}

/** 开区间 → 闭区间（−1 天） */
export function fromGanttEnd(endDate: Date | string): string {
  return dayjs(endDate).subtract(1, 'day').format('YYYY-MM-DD');
}

export function barColors(task: Task, overdue: boolean): [string, string] {
  if (overdue) return OVERDUE_COLORS;
  return STATUS_COLORS[task.status];
}

/** 里程碑分组行（方案 A：type=milestone 于截止日，任务挂 parent） */
export function buildGanttData(
  milestones: Milestone[],
  tasks: Task[],
  isOverdue: (task: Task) => boolean,
  gantt: GanttInstance
): { data: GanttTaskRow[]; links: GanttLink[] } {
  const msById = new Map(milestones.map(m => [m.milestoneId, m]));
  const data: GanttTaskRow[] = [];

  for (const ms of milestones) {
    const color = ms.status === 'achieved' ? '#18A058' : ms.status === 'delayed' ? '#CF1322' : '#FAAD14';
    data.push({
      id: `m-${ms.milestoneId}`,
      text: `◆ ${ms.name}`,
      start_date: ms.dueDate,
      end_date: toGanttEnd(ms.dueDate),
      progress: 0,
      type: String(gantt.config.types.milestone),
      color,
      open: true,
      kind: 'milestone',
      bizId: ms.milestoneId,
      milestoneStatus: ms.status
    });
  }

  // 任务行与计划表同一排序规则：开始时间 → 结束时间 → 任务编号
  const sortedTasks = [...tasks].sort(compareTaskSchedule);

  for (const t of sortedTasks) {
    const [light, dark] = barColors(t, isOverdue(t));
    data.push({
      id: `t-${t.taskId}`,
      text: `${taskCode(t)} ${t.name}`,
      start_date: t.startDate,
      end_date: toGanttEnd(t.endDate),
      progress: t.progress / 100,
      parent: `m-${t.milestoneId}`,
      color: light,
      progress_color: dark,
      kind: 'task',
      bizId: t.taskId,
      overdue: isOverdue(t)
    });
  }

  const links: GanttLink[] = [];
  let linkSeed = 1;
  for (const t of tasks) {
    for (const pred of t.predecessorIds) {
      // 只在两个端点都在当前视图时连线
      const hasPred = tasks.some(x => x.taskId === pred);
      const hasTarget = msById.has(t.milestoneId);
      if (hasPred && hasTarget) {
        links.push({ id: `l-${linkSeed}`, source: pred, target: t.taskId, type: '0' });
        linkSeed += 1;
      }
    }
  }

  return { data, links };
}

/** 天/周/月/季/年五档缩放（沿用旧页配置思路；绑定到传入实例的日期工具） */
export function zoomLevels(gantt: GanttInstance): DhtmlxZoomLevel[] {
  return [
    { name: 'day', scale_height: 48, scales: [{ unit: 'day', step: 1, format: '%d %M' }] },
    {
      name: 'week',
      scale_height: 48,
      scales: [
        {
          unit: 'week',
          step: 1,
          format(date: Date) {
            const fmt = gantt.date.date_to_str('%m-%d');
            return `${fmt(gantt.date.add(date, -6, 'day'))} ~ ${fmt(date)}`;
          }
        },
        { unit: 'day', step: 1, format: '%d' }
      ]
    },
    {
      name: 'month',
      scale_height: 48,
      min_column_width: 18,
      scales: [
        { unit: 'month', format: '%Y-%m' },
        { unit: 'day', step: 1, format: '%d' }
      ]
    },
    {
      name: 'quarter',
      scale_height: 48,
      min_column_width: 110,
      scales: [
        {
          unit: 'quarter',
          step: 1,
          format(date: Date) {
            const yearStr = `${new Date(date).getFullYear()}`;
            const fmt = gantt.date.date_to_str('%M');
            const endDate = gantt.date.add(gantt.date.add(date, 3, 'month'), -1, 'day');
            return `${yearStr} ${fmt(date)} - ${fmt(endDate)}`;
          }
        },
        { unit: 'week', step: 1, format: '%m-%d' }
      ]
    },
    {
      name: 'year',
      scale_height: 48,
      min_column_width: 150,
      scales: [
        { unit: 'year', format: '%Y' },
        { unit: 'month', format: '%Y-%m' }
      ]
    }
  ];
}

export function applyZoom(gantt: GanttInstance, level: ZoomLevel) {
  gantt.ext.zoom.setLevel(level);
}

/** 日期解析：YYYY-MM-DD → Date（gantt xml_date 已配置） */
export function parseDate(gantt: GanttInstance, dateStr: string): Date {
  return gantt.date.parseDate(dateStr, 'xml_date');
}
