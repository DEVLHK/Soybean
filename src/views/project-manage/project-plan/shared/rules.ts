/**
 * 业务规则纯函数（DESIGN.md 第 3 节）：状态流转、联动进度、严格依赖、依赖环检测、超期。
 * 仅做前端预判与提示，后端为最终裁决（E7101/E7102/E7103/E7104）。
 */

type Task = Api.ProjectPlan.Task;
type TaskStatus = Api.ProjectPlan.TaskStatus;

/** 3.1 允许流转表 */
export const ALLOW: Record<TaskStatus, TaskStatus[]> = {
  wait: ['doing', 'cancel'],
  doing: ['pause', 'done', 'cancel'],
  pause: ['doing', 'cancel'],
  done: ['doing', 'closed'],
  closed: ['doing'],
  cancel: ['wait']
};

export function canFlow(from: TaskStatus, to: TaskStatus): boolean {
  if (from === to) return true;
  return ALLOW[from].includes(to);
}

export interface MoveResult {
  ok: boolean;
  /** 不通过时的提示键后缀（由调用方映射为 i18n 文案） */
  msgKind?: 'badFlow' | 'depBlocked' | 'depNames';
  /** 被严格依赖阻断时的前置任务编号列表 */
  blockedBy?: string[];
  /** 联动后的进度（供乐观更新参考；后端为最终值） */
  progress: number;
}

/** 3.2 进度联动（预判；后端落库为准） */
export function linkedProgress(fromStatus: TaskStatus, to: TaskStatus, currentProgress: number): number {
  if (to === 'done' || to === 'closed') return 100;
  if (to === 'wait') return 0;
  if (to === 'doing' && (fromStatus === 'done' || fromStatus === 'closed') && currentProgress >= 100) return 90;
  return currentProgress;
}

/** 前置是否全部 done/closed（cancel 不阻塞；strict=false 不检查） */
export function checkMove(task: Task, to: TaskStatus, allTasks: Task[], strict: boolean): MoveResult {
  const progress = linkedProgress(task.status, to, task.progress);

  if (!canFlow(task.status, to)) {
    return { ok: false, msgKind: 'badFlow', progress };
  }

  if (strict && to === 'doing') {
    const idToTask = new Map(allTasks.map(t => [t.taskId, t]));
    const blockers = (task.predecessorIds ?? [])
      .map(id => idToTask.get(id))
      .filter((t): t is Task => Boolean(t) && t!.status !== 'cancel' && !['done', 'closed'].includes(t!.status))
      .map(t => taskCode(t));
    if (blockers.length) {
      return { ok: false, msgKind: 'depBlocked', blockedBy: blockers, progress };
    }
  }

  return { ok: true, progress };
}

/** 显示编号 T01… */
export function taskCode(task: Pick<Task, 'taskNo'>): string {
  return `T${String(task.taskNo).padStart(2, '0')}`;
}

/** 任务排序比较器：开始时间 → 结束时间 → 任务编号（计划表 / 甘特 / Excel 导出共用同一规则） */
export function compareTaskSchedule(a: Task, b: Task): number {
  return a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate) || a.taskNo - b.taskNo;
}

/** 里程碑显示编号 M1… */
export function milestoneCode(msNo: number): string {
  return `M${msNo}`;
}

/** task_dep 的邻接表：taskId -> 前置 ids */
export type DepMap = Map<number, number[]>;

/**
 * 判断把 `predId` 加入 `taskId` 的前置集合后是否形成环
 *（沿"后继 -> 前置"方向走，若从 pred 能回到 task 则成环）。
 */
export function wouldCreateCycle(taskId: number, predId: number, deps: DepMap): boolean {
  if (taskId === predId) return true;
  // 沿前置方向 DFS：从 predId 出发，若能到达 taskId 则成环
  const visited = new Set<number>();
  const stack = [predId];
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === taskId) return true;
    if (visited.has(cur)) continue;
    visited.add(cur);
    for (const p of deps.get(cur) ?? []) {
      stack.push(p);
    }
  }
  return false;
}

/** 全量环检测（保存整组前置时用） */
export function hasCycle(taskId: number, preds: number[], deps: DepMap): boolean {
  const merged: DepMap = new Map(deps);
  merged.set(taskId, preds);
  for (const p of preds) {
    if (wouldCreateCycle(taskId, p, merged)) return true;
  }
  return false;
}

/** 3.5/计划表：任务是否超期（结束 < 今天 且状态不在 done/closed/cancel） */
export function isTaskOverdue(task: Pick<Task, 'endDate' | 'status'>, today: string): boolean {
  return task.endDate < today && !['done', 'closed', 'cancel'].includes(task.status);
}

/** 里程碑超期：截止 < 今天 且状态不是 achieved */
export function isMilestoneOverdue(
  m: { dueDate: string; status: Api.ProjectPlan.MilestoneStatus },
  today: string
): boolean {
  return m.dueDate < today && m.status !== 'achieved';
}

/** 里程碑汇总：按未取消任务预估工时加权进度 + 求和 */
export interface MilestoneSummary {
  estHours: number;
  actualHours: number;
  variance: number;
  weightedProgress: number;
  /** 参考状态小字：全部取消 / 全部完成 / 部分完成 / 未开始（仅展示） */
  refStatus: 'allDone' | 'allCancel' | 'partial' | 'notStarted' | 'empty';
}

export function summarizeMilestone(tasks: Task[]): MilestoneSummary {
  const valid = tasks.filter(t => t.status !== 'cancel');
  if (!valid.length) {
    return {
      estHours: 0,
      actualHours: 0,
      variance: 0,
      weightedProgress: 0,
      refStatus: tasks.length ? 'allCancel' : 'empty'
    };
  }
  const est = valid.reduce((s, t) => s + (t.estHours ?? 0), 0);
  const actual = tasks.reduce((s, t) => s + (t.actualHours ?? 0), 0);
  const weighted = est > 0 ? valid.reduce((s, t) => s + ((t.estHours ?? 0) * t.progress) / 100 / est, 0) * 100 : 0;
  const allDone = valid.every(t => ['done', 'closed'].includes(t.status));
  const started = valid.some(t => ['doing', 'pause', 'done', 'closed'].includes(t.status));
  const refStatus: MilestoneSummary['refStatus'] = allDone ? 'allDone' : started ? 'partial' : 'notStarted';
  return {
    estHours: est,
    actualHours: actual,
    variance: actual - est,
    weightedProgress: Math.round(weighted),
    refStatus
  };
}
