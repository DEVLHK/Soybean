import { computed, ref, shallowRef } from 'vue';
import { defineStore } from 'pinia';
import type { AxiosError } from 'axios';
import type { FlatResponseData } from '@sa/axios';
import {
  fetchAddMilestone,
  fetchAddPlan,
  fetchAddTask,
  fetchAddWorklog,
  fetchChangeTaskStatus,
  fetchDeleteMilestone,
  fetchDeletePlan,
  fetchDeleteTask,
  fetchDeleteWorklog,
  fetchGetBaselineCompare,
  fetchGetBaselineList,
  fetchGetPlanDetail,
  fetchGetPlanList,
  fetchGetPlanOwnerOptions,
  fetchGetPlanProjectOptions,
  fetchGetTaskAuditLogs,
  fetchGetWorklogList,
  fetchSaveBaseline,
  fetchSetTaskDependencies,
  fetchUpdateMilestone,
  fetchUpdatePlan,
  fetchUpdateTask,
  fetchUpdateTaskSchedule,
  fetchUpdateWorklog
} from '@/service/api';
import { SELECTION_STORAGE_KEY } from '@/views/project-manage/project-plan/shared/constants';

type ApiData<T> = FlatResponseData<any, T>;

/** 从 flat error 里取后端错误码（信封在 error.response.data.code） */
export function errCode(error: unknown): string | null {
  const e = error as AxiosError<{ code?: string }> | null;
  return e?.response?.data?.code ?? null;
}

/** 上次选择 */
function loadSelection(): { projectId: string | null; planId: number | null } {
  try {
    const raw = localStorage.getItem(SELECTION_STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as { projectId?: string; planId?: number };
      return { projectId: saved.projectId ?? null, planId: saved.planId ?? null };
    }
  } catch {
    // ignore
  }
  return { projectId: null, planId: null };
}

function saveSelection(projectId: string | null, planId: number | null) {
  try {
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify({ projectId, planId }));
  } catch {
    // ignore
  }
}

export const useProjectPlanStore = defineStore('project-plan', () => {
  // ---------- 选择与列表 ----------
  const projects = ref<Api.ProjectPlan.ProjectOption[]>([]);
  const projectId = ref<string | null>(null);
  const plans = ref<Api.ProjectPlan.PlanSummary[]>([]);
  const planId = ref<number | null>(null);

  // ---------- 当前计划数据 ----------
  const plan = shallowRef<Api.ProjectPlan.PlanDetail['plan'] | null>(null);
  const milestones = ref<Api.ProjectPlan.Milestone[]>([]);
  const tasks = ref<Api.ProjectPlan.Task[]>([]);
  const me = shallowRef<Api.ProjectPlan.Me>({ userId: 0, userName: '', isAdmin: false });
  const ownerOptions = ref<Api.ProjectPlan.OwnerOption[]>([]);

  // ---------- 工时 / 基线 ----------
  /** 按任务加载的工时（taskId -> 记录列表） */
  const worklogsByTask = ref<Record<number, Api.ProjectPlan.Worklog[]>>({});
  const baselines = ref<Api.ProjectPlan.Baseline[]>([]);
  const selectedBaselineId = ref<number | null>(null);
  const compare = shallowRef<Api.ProjectPlan.BaselineCompare | null>(null);

  // ---------- 视图状态 ----------
  const viewMode = ref<'table' | 'gantt' | 'kanban'>('table');
  const zoom = ref<'day' | 'week' | 'month' | 'quarter' | 'year'>('week');
  const filters = ref<{ milestoneId: number | null; ownerAccount: string | null }>({
    milestoneId: null,
    ownerAccount: null
  });

  // ---------- 写操作防重（taskId -> 进行中） ----------
  const pendingTaskOps = new Set<number>();
  function lockTask(taskId: number): boolean {
    if (pendingTaskOps.has(taskId)) return false;
    pendingTaskOps.add(taskId);
    return true;
  }
  function unlockTask(taskId: number) {
    pendingTaskOps.delete(taskId);
  }

  const detailLoading = ref(false);

  // ---------- getters：筛选 + 指标 ----------
  const today = computed(() => {
    const d = new Date();
    const pad = (v: number) => String(v).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });

  function isTaskOverdue(task: Api.ProjectPlan.Task): boolean {
    return task.endDate < today.value && !['done', 'closed', 'cancel'].includes(task.status);
  }

  const visibleTasks = computed(() =>
    tasks.value.filter(
      t =>
        (!filters.value.milestoneId || t.milestoneId === filters.value.milestoneId) &&
        (!filters.value.ownerAccount || t.ownerAccount === filters.value.ownerAccount)
    )
  );

  const visibleMilestones = computed(() =>
    filters.value.milestoneId
      ? milestones.value.filter(m => m.milestoneId === filters.value.milestoneId)
      : milestones.value
  );

  const metrics = computed(() => {
    const list = visibleTasks.value;
    const est = list.reduce((s, t) => s + (t.estHours ?? 0), 0);
    const actual = list.reduce((s, t) => s + (t.actualHours ?? 0), 0);
    return {
      milestoneCount: visibleMilestones.value.length,
      taskCount: list.length,
      doneCount: list.filter(t => ['done', 'closed'].includes(t.status)).length,
      estHours: est,
      actualHours: actual,
      variance: actual - est,
      overdueCount: list.filter(isTaskOverdue).length
    };
  });

  function tasksOfMilestone(milestoneId: number) {
    return visibleTasks.value.filter(t => t.milestoneId === milestoneId);
  }

  function taskById(taskId: number) {
    return tasks.value.find(t => t.taskId === taskId) ?? null;
  }

  // ---------- actions：项目与计划 ----------
  async function loadProjects() {
    const { data, error } = await fetchGetPlanProjectOptions();
    if (!error && data) {
      projects.value = data;
    }
    return { data, error };
  }

  async function loadPlans(project: string) {
    const { data, error } = await fetchGetPlanList({ projectId: project });
    if (!error && data) {
      plans.value = data;
    }
    return { data, error };
  }

  function clearPlanData() {
    plan.value = null;
    milestones.value = [];
    tasks.value = [];
    ownerOptions.value = [];
    worklogsByTask.value = {};
    baselines.value = [];
    selectedBaselineId.value = null;
    compare.value = null;
    filters.value = { milestoneId: null, ownerAccount: null };
  }

  async function selectProject(project: string | null) {
    projectId.value = project;
    planId.value = null;
    clearPlanData();
    saveSelection(project, null);
    if (!project) {
      plans.value = [];
      return;
    }
    await loadPlans(project);
    // 只有一份计划时自动选中
    if (plans.value.length === 1) {
      await selectPlan(plans.value[0].planId);
    }
  }

  async function loadOwnerOptions(targetPlanId: number, project?: string) {
    const { data, error } = await fetchGetPlanOwnerOptions(
      project ? { planId: targetPlanId, projectId: project } : { planId: targetPlanId }
    );
    if (!error && data) {
      ownerOptions.value = data;
    }
  }

  async function selectPlan(id: number | null) {
    planId.value = id;
    clearPlanData();
    saveSelection(projectId.value, id);
    if (!id) return;

    detailLoading.value = true;
    const { data, error } = await fetchGetPlanDetail({ planId: id });
    detailLoading.value = false;
    if (error || !data) return;

    plan.value = data.plan;
    milestones.value = [...data.milestones].sort((a, b) => a.sortNo - b.sortNo || a.msNo - b.msNo);
    tasks.value = [...data.tasks].sort((a, b) => a.sortNo - b.sortNo || a.taskNo - b.taskNo);
    me.value = data.me;
    void loadOwnerOptions(id, data.plan.projectId);
    void loadBaselines(id);
  }

  async function reloadDetail() {
    if (planId.value) await selectPlan(planId.value);
  }

  /** 用返回对象更新任务（写操作成功后） */
  function applyTask(task: Api.ProjectPlan.Task) {
    const idx = tasks.value.findIndex(t => t.taskId === task.taskId);
    if (idx >= 0) {
      tasks.value.splice(idx, 1, task);
    } else {
      tasks.value.push(task);
    }
  }

  function removeTaskLocal(taskId: number) {
    tasks.value = tasks.value.filter(t => t.taskId !== taskId);
  }

  function applyMilestone(ms: Api.ProjectPlan.Milestone) {
    const idx = milestones.value.findIndex(m => m.milestoneId === ms.milestoneId);
    if (idx >= 0) {
      milestones.value.splice(idx, 1, ms);
    } else {
      milestones.value.push(ms);
    }
  }

  // ---------- actions：计划 ----------
  async function addPlan(name: string) {
    if (!projectId.value) return { data: null, error: true } as unknown as ApiData<Api.ProjectPlan.PlanSummary>;
    const resp = await fetchAddPlan({ projectId: projectId.value, name });
    if (!resp.error && resp.data) {
      plans.value = [...plans.value, resp.data];
      await selectPlan(resp.data.planId);
    }
    return resp;
  }

  async function renamePlan(name: string) {
    if (!planId.value)
      return { data: null, error: true } as unknown as ApiData<{
        planId: number;
        name: string;
        strictDependency: boolean;
      }>;
    const resp = await fetchUpdatePlan({ planId: planId.value, name });
    if (!resp.error && resp.data) {
      if (plan.value) plan.value = { ...plan.value, name: resp.data.name };
      const idx = plans.value.findIndex(p => p.planId === planId.value);
      if (idx >= 0) plans.value.splice(idx, 1, { ...plans.value[idx], name: resp.data.name });
    }
    return resp;
  }

  async function deletePlan() {
    if (!planId.value) return { data: null, error: true } as unknown as ApiData<{ planId: number }>;
    const currentId = planId.value;
    const resp = await fetchDeletePlan({ planId: currentId });
    if (!resp.error && resp.data) {
      plans.value = plans.value.filter(p => p.planId !== currentId);
      await selectProject(projectId.value);
    }
    return resp;
  }

  async function toggleStrict(value: boolean) {
    if (!planId.value) return;
    const resp = await fetchUpdatePlan({ planId: planId.value, strictDependency: value });
    if (!resp.error && resp.data && plan.value) {
      plan.value = { ...plan.value, strictDependency: resp.data.strictDependency };
    }
  }

  // ---------- actions：里程碑 ----------
  async function addMilestone(input: { name: string; dueDate: string; status?: Api.ProjectPlan.MilestoneStatus }) {
    if (!planId.value) return { data: null, error: true } as unknown as ApiData<Api.ProjectPlan.Milestone>;
    const resp = await fetchAddMilestone({ planId: planId.value, ...input });
    if (!resp.error && resp.data) {
      applyMilestone(resp.data);
    }
    return resp;
  }

  async function updateMilestone(input: Api.ProjectPlan.UpdateMilestoneParams) {
    const resp = await fetchUpdateMilestone(input);
    if (!resp.error && resp.data) {
      applyMilestone(resp.data);
    }
    return resp;
  }

  async function deleteMilestone(milestoneId: number, cascade?: boolean) {
    const resp = await fetchDeleteMilestone({ milestoneId, cascade });
    if (!resp.error && resp.data) {
      tasks.value = tasks.value.filter(t => t.milestoneId !== milestoneId);
      milestones.value = milestones.value.filter(m => m.milestoneId !== milestoneId);
    }
    return resp;
  }

  // ---------- actions：任务 ----------
  async function addTask(input: Omit<Api.ProjectPlan.AddTaskParams, 'planId'>) {
    if (!planId.value) return { data: null, error: true } as unknown as ApiData<Api.ProjectPlan.Task>;
    const resp = await fetchAddTask({ planId: planId.value, ...input });
    if (!resp.error && resp.data) {
      applyTask(resp.data);
    }
    return resp;
  }

  async function updateTask(input: Api.ProjectPlan.UpdateTaskParams) {
    const taskId = input.taskId;
    if (!lockTask(taskId)) return { data: null, error: true } as unknown as ApiData<Api.ProjectPlan.Task>;
    try {
      const resp = await fetchUpdateTask(input);
      if (!resp.error && resp.data) {
        applyTask(resp.data);
      } else if (errCode(resp.error) === 'E7003') {
        await reloadDetail();
      }
      return resp;
    } finally {
      unlockTask(taskId);
    }
  }

  async function changeTaskStatus(input: Api.ProjectPlan.ChangeTaskStatusParams) {
    const taskId = input.taskId;
    if (!lockTask(taskId)) return { data: null, error: true } as unknown as ApiData<Api.ProjectPlan.Task>;
    try {
      const resp = await fetchChangeTaskStatus(input);
      if (!resp.error && resp.data) {
        applyTask(resp.data);
      } else if (errCode(resp.error) === 'E7003') {
        await reloadDetail();
      }
      return resp;
    } finally {
      unlockTask(taskId);
    }
  }

  async function updateTaskSchedule(input: Api.ProjectPlan.UpdateTaskScheduleParams) {
    const taskId = input.taskId;
    if (!lockTask(taskId)) return { data: null, error: true } as unknown as ApiData<Api.ProjectPlan.Task>;
    try {
      const resp = await fetchUpdateTaskSchedule(input);
      if (!resp.error && resp.data) {
        applyTask(resp.data);
      } else if (errCode(resp.error) === 'E7003') {
        await reloadDetail();
      }
      return resp;
    } finally {
      unlockTask(taskId);
    }
  }

  async function setTaskDependencies(input: Api.ProjectPlan.SetTaskDependenciesParams) {
    const taskId = input.taskId;
    if (!lockTask(taskId)) return { data: null, error: true } as unknown as ApiData<Api.ProjectPlan.Task>;
    try {
      const resp = await fetchSetTaskDependencies(input);
      if (!resp.error && resp.data) {
        applyTask(resp.data);
      }
      return resp;
    } finally {
      unlockTask(taskId);
    }
  }

  async function deleteTask(taskId: number) {
    const resp = await fetchDeleteTask({ taskId });
    if (!resp.error && resp.data) {
      removeTaskLocal(taskId);
      // 其他任务对它的前置引用清理（后端已清理，前端同步）
      tasks.value = tasks.value.map(t =>
        t.predecessorIds.includes(taskId) ? { ...t, predecessorIds: t.predecessorIds.filter(id => id !== taskId) } : t
      );
    }
    return resp;
  }

  // ---------- actions：工时 ----------
  async function loadWorklogs(taskId: number) {
    const { data, error } = await fetchGetWorklogList({ taskId });
    if (!error && data) {
      worklogsByTask.value = { ...worklogsByTask.value, [taskId]: data };
      // 实际工时以工时汇总为准刷新到任务上（actualHours 由后端维护，这里仅前端即时刷新）
      const sum = data.reduce((s, w) => s + (w.hours ?? 0), 0);
      const task = taskById(taskId);
      if (task) {
        applyTask({ ...task, actualHours: Math.round(sum * 10) / 10 });
      }
    }
    return { data, error };
  }

  async function addWorklog(input: Api.ProjectPlan.AddWorklogParams) {
    const resp = await fetchAddWorklog(input);
    if (!resp.error && resp.data) {
      await loadWorklogs(input.taskId);
    }
    return resp;
  }

  async function updateWorklog(input: Api.ProjectPlan.UpdateWorklogParams) {
    const resp = await fetchUpdateWorklog(input);
    if (!resp.error && resp.data) {
      await loadWorklogs(resp.data.taskId);
    }
    return resp;
  }

  async function deleteWorklog(worklogId: number, taskId: number) {
    const resp = await fetchDeleteWorklog({ worklogId });
    if (!resp.error && resp.data) {
      await loadWorklogs(taskId);
    }
    return resp;
  }

  // ---------- actions：基线 ----------
  async function loadBaselines(targetPlanId: number) {
    const { data, error } = await fetchGetBaselineList({ planId: targetPlanId });
    if (!error && data) {
      baselines.value = data;
    }
  }

  async function saveBaseline(name?: string) {
    if (!planId.value) return { data: null, error: true } as unknown as ApiData<Api.ProjectPlan.Baseline>;
    const resp = await fetchSaveBaseline({ planId: planId.value, name });
    if (!resp.error && resp.data) {
      baselines.value = [resp.data, ...baselines.value];
      await selectBaseline(resp.data.baselineId);
    }
    return resp;
  }

  async function selectBaseline(baselineId: number | null) {
    selectedBaselineId.value = baselineId;
    if (!baselineId || !planId.value) {
      compare.value = null;
      return;
    }
    const { data, error } = await fetchGetBaselineCompare({ planId: planId.value, baselineId });
    if (!error && data) {
      compare.value = data;
    } else {
      compare.value = null;
    }
  }

  // ---------- actions：审计日志 ----------
  async function loadTaskAuditLogs(taskId: number) {
    const { data, error } = await fetchGetTaskAuditLogs({ taskId });
    return { data: error ? null : (data ?? []), error };
  }

  return {
    // state
    projects,
    projectId,
    plans,
    planId,
    plan,
    milestones,
    tasks,
    me,
    ownerOptions,
    worklogsByTask,
    baselines,
    selectedBaselineId,
    compare,
    viewMode,
    zoom,
    filters,
    detailLoading,
    today,
    // getters
    visibleTasks,
    visibleMilestones,
    metrics,
    // helpers
    tasksOfMilestone,
    taskById,
    isTaskOverdue,
    applyTask,
    applyMilestone,
    deleteTask,
    // actions
    loadProjects,
    loadPlans,
    selectProject,
    selectPlan,
    reloadDetail,
    addPlan,
    renamePlan,
    deletePlan,
    toggleStrict,
    addMilestone,
    updateMilestone,
    deleteMilestone,
    addTask,
    updateTask,
    changeTaskStatus,
    updateTaskSchedule,
    setTaskDependencies,
    loadWorklogs,
    addWorklog,
    updateWorklog,
    deleteWorklog,
    loadBaselines,
    saveBaseline,
    selectBaseline,
    loadTaskAuditLogs
  };
});
