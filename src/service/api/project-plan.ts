import { request } from '../request';

// ==================== 项目主计划（projectManage/projectPlan） ====================
// 契约来源：Soybean-backend Requirements/project-plan-项目主计划/PROMPT-backend.md 第 5、6 节
// 字段 camelCase；日期 YYYY-MM-DD 字符串；错误码段 E7xxx（E7003 版本冲突等）

// ---------- 读 ----------
// 注：后端列表型返回统一为 { records: [...] } 信封，这里在 API 层解包成数组，调用方无需关心

export async function fetchGetPlanProjectOptions() {
  const { data, error } = await request<{ records: Api.ProjectPlan.ProjectOption[] }>({
    url: '/projectManage/projectPlan/getProjectOptions',
    method: 'get'
  });
  return { data: data?.records ?? [], error };
}

export async function fetchGetPlanList(params: Api.ProjectPlan.PlanListParams) {
  const { data, error } = await request<{ records: Api.ProjectPlan.PlanSummary[] }>({
    url: '/projectManage/projectPlan/getPlanList',
    method: 'get',
    params
  });
  return { data: data?.records ?? [], error };
}

export function fetchGetPlanDetail(params: Api.ProjectPlan.PlanDetailParams) {
  return request<Api.ProjectPlan.PlanDetail>({
    url: '/projectManage/projectPlan/getPlanDetail',
    method: 'get',
    params
  });
}

export async function fetchGetPlanOwnerOptions(params: Api.ProjectPlan.OwnerOptionsParams) {
  const { data, error } = await request<{ records: Api.ProjectPlan.OwnerOption[] }>({
    url: '/projectManage/projectPlan/getPlanOwnerOptions',
    method: 'get',
    params
  });
  return { data: data?.records ?? [], error };
}

export async function fetchGetTaskAuditLogs(params: { taskId: number }) {
  const { data, error } = await request<{ records: Api.ProjectPlan.AuditLog[] }>({
    url: '/projectManage/projectPlan/getTaskAuditLogs',
    method: 'get',
    params
  });
  return { data: data?.records ?? [], error };
}

export function fetchGetPlanAuditLogs(params: Api.ProjectPlan.PlanAuditLogParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.ProjectPlan.AuditLog>>({
    url: '/projectManage/projectPlan/getPlanAuditLogs',
    method: 'get',
    params
  });
}

export async function fetchGetWorklogList(params: Api.ProjectPlan.WorklogListParams) {
  const { data, error } = await request<{ records: Api.ProjectPlan.Worklog[] }>({
    url: '/projectManage/projectPlan/getWorklogList',
    method: 'get',
    params
  });
  return { data: data?.records ?? [], error };
}

export async function fetchGetBaselineList(params: Api.ProjectPlan.BaselineListParams) {
  const { data, error } = await request<{ records: Api.ProjectPlan.Baseline[] }>({
    url: '/projectManage/projectPlan/getBaselineList',
    method: 'get',
    params
  });
  return { data: data?.records ?? [], error };
}

export function fetchGetBaselineCompare(params: Api.ProjectPlan.BaselineCompareParams) {
  return request<Api.ProjectPlan.BaselineCompare>({
    url: '/projectManage/projectPlan/getBaselineCompare',
    method: 'get',
    params
  });
}

// ---------- 写：计划 ----------
export function fetchAddPlan(data: Api.ProjectPlan.AddPlanParams) {
  return request<Api.ProjectPlan.PlanSummary>({
    url: '/projectManage/projectPlan/addPlan',
    method: 'post',
    data
  });
}

export function fetchUpdatePlan(data: Api.ProjectPlan.UpdatePlanParams) {
  return request<{ planId: number; name: string; strictDependency: boolean }>({
    url: '/projectManage/projectPlan/updatePlan',
    method: 'post',
    data
  });
}

export function fetchDeletePlan(data: Api.ProjectPlan.DeletePlanParams) {
  return request<{ planId: number }>({
    url: '/projectManage/projectPlan/deletePlan',
    method: 'post',
    data
  });
}

// ---------- 写：里程碑 ----------
export function fetchAddMilestone(data: Api.ProjectPlan.AddMilestoneParams) {
  return request<Api.ProjectPlan.Milestone>({
    url: '/projectManage/projectPlan/addMilestone',
    method: 'post',
    data
  });
}

export function fetchUpdateMilestone(data: Api.ProjectPlan.UpdateMilestoneParams) {
  return request<Api.ProjectPlan.Milestone>({
    url: '/projectManage/projectPlan/updateMilestone',
    method: 'post',
    data
  });
}

export function fetchDeleteMilestone(data: Api.ProjectPlan.DeleteMilestoneParams) {
  return request<{ deletedTasks: number }>({
    url: '/projectManage/projectPlan/deleteMilestone',
    method: 'post',
    data
  });
}

// ---------- 写：任务 ----------
export function fetchAddTask(data: Api.ProjectPlan.AddTaskParams) {
  return request<Api.ProjectPlan.Task>({
    url: '/projectManage/projectPlan/addTask',
    method: 'post',
    data
  });
}

export function fetchUpdateTask(data: Api.ProjectPlan.UpdateTaskParams) {
  return request<Api.ProjectPlan.Task>({
    url: '/projectManage/projectPlan/updateTask',
    method: 'post',
    data
  });
}

export function fetchChangeTaskStatus(data: Api.ProjectPlan.ChangeTaskStatusParams) {
  return request<Api.ProjectPlan.Task>({
    url: '/projectManage/projectPlan/changeTaskStatus',
    method: 'post',
    data
  });
}

export function fetchUpdateTaskSchedule(data: Api.ProjectPlan.UpdateTaskScheduleParams) {
  return request<Api.ProjectPlan.Task>({
    url: '/projectManage/projectPlan/updateTaskSchedule',
    method: 'post',
    data
  });
}

export function fetchSetTaskDependencies(data: Api.ProjectPlan.SetTaskDependenciesParams) {
  return request<Api.ProjectPlan.Task>({
    url: '/projectManage/projectPlan/setTaskDependencies',
    method: 'post',
    data
  });
}

export function fetchDeleteTask(data: Api.ProjectPlan.DeleteTaskParams) {
  return request<{ taskId: number }>({
    url: '/projectManage/projectPlan/deleteTask',
    method: 'post',
    data
  });
}

// ---------- 写：工时 ----------
export function fetchAddWorklog(data: Api.ProjectPlan.AddWorklogParams) {
  return request<Api.ProjectPlan.Worklog>({
    url: '/projectManage/projectPlan/addWorklog',
    method: 'post',
    data
  });
}

export function fetchUpdateWorklog(data: Api.ProjectPlan.UpdateWorklogParams) {
  return request<Api.ProjectPlan.Worklog>({
    url: '/projectManage/projectPlan/updateWorklog',
    method: 'post',
    data
  });
}

export function fetchDeleteWorklog(data: Api.ProjectPlan.DeleteWorklogParams) {
  return request<{ worklogId: number }>({
    url: '/projectManage/projectPlan/deleteWorklog',
    method: 'post',
    data
  });
}

// ---------- 写：基线 ----------
export function fetchSaveBaseline(data: Api.ProjectPlan.SaveBaselineParams) {
  return request<Api.ProjectPlan.Baseline>({
    url: '/projectManage/projectPlan/saveBaseline',
    method: 'post',
    data
  });
}
