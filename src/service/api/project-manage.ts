import { getMockBugs } from '@/views/project-manage/bug-manage/bug-dashboard/mock/bugs';
import type { Bug } from '@/views/project-manage/bug-manage/bug-dashboard/types';
import { enrichBugs, mapDashboardRecords } from '@/views/project-manage/bug-manage/bug-dashboard/utils';
import { request } from '../request';

/** get failed bug list */
export function fetchGetFailedBugList(params: Api.ProjectManage.FailedBugSearchParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.ProjectManage.FailedBugRecord>>({
    url: '/projectManage/failedBug/getBugList',
    method: 'get',
    params
  });
}

/** get failed bug comment list (paginated, searchable) */
export function fetchGetBugCommentList(params: Api.ProjectManage.BugCommentSearchParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.ProjectManage.FailedBugComment>>({
    url: '/projectManage/failedBug/getBugCommentList',
    method: 'get',
    params
  });
}

/** get failed bug comment detail (full fields incl. reason/suggestion/commenter) */
export function fetchGetBugCommentDetail(
  params: Pick<Api.ProjectManage.FailedBugComment, 'projectId' | 'bugId' | 'seqNo'>
) {
  return request<Api.ProjectManage.FailedBugComment>({
    url: '/projectManage/failedBug/getBugCommentDetail',
    method: 'get',
    params
  });
}

/** update bug comment (located by joint key projectId+bugId+seqNo) */
export function fetchUpdateBugComment(data: Api.ProjectManage.BugCommentUpdateParams) {
  return request<null>({
    url: '/projectManage/failedBug/updateBugComment',
    method: 'post',
    data
  });
}

/** review failed bug (locate by joint key projectId + bugId) */
export function fetchReviewBug(data: Pick<Api.ProjectManage.FailedBugRecord, 'projectId' | 'bugId'>) {
  return request<null>({
    url: '/projectManage/failedBug/reviewBug',
    method: 'post',
    data
  });
}

/** get member task monitoring summary (aggregated per member for a date) */
export function fetchGetMemberTaskSummary(params: Api.ProjectManage.MemberTaskSummaryParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.ProjectManage.MemberTaskSummaryRecord>>({
    url: '/projectManage/taskMonitor/getMemberTaskSummary',
    method: 'get',
    params
  });
}

/** get member task monitoring detail list (paginated) */
export function fetchGetMemberTaskDetail(params: Api.ProjectManage.MemberTaskDetailSearchParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.ProjectManage.MemberTaskDetailRecord>>({
    url: '/projectManage/taskMonitor/getMemberTaskDetail',
    method: 'get',
    params
  });
}

/** get member's yesterday overdue/completed task list (paginated, from daily snapshot) */
export function fetchGetMemberYesterdayTaskList(params: Api.ProjectManage.MemberYesterdayTaskListParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.ProjectManage.MemberTaskDetailRecord>>({
    url: '/projectManage/taskMonitor/getMemberYesterdayTaskList',
    method: 'get',
    params
  });
}

/** get task monitor search filter options (teams/executions, loaded once per page init) */
export function fetchGetTaskMonitorFilterOptions() {
  return request<Api.ProjectManage.TaskMonitorFilterOptions>({
    url: '/projectManage/taskMonitor/getFilterOptions',
    method: 'get'
  });
}

// ==================== 缺陷批量指派（projectManage/bugAssign） ====================

/** get bug assign filter options (members/statuses/zentao bug url template; project options are frontend constants) */
export function fetchGetBugAssignFilterOptions() {
  return request<Api.ProjectManage.BugAssignFilterOptions>({
    url: '/projectManage/bugAssign/getFilterOptions',
    method: 'get'
  });
}

/** get assignable bug list (paginated, fixed sort by openedDate asc) */
export function fetchGetBugAssignList(params: Api.ProjectManage.BugAssignListParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.ProjectManage.BugAssignRecord>>({
    url: '/projectManage/bugAssign/getBugList',
    method: 'get',
    params
  });
}

/** batch assign bugs (via zentao api; per-bug success/fail, max 100 per submit) */
export function fetchAssignBugs(data: Api.ProjectManage.BugAssignSubmitParams) {
  return request<Api.ProjectManage.BugAssignResult>({
    url: '/projectManage/bugAssign/assignBugs',
    method: 'post',
    data
  });
}

/** get bug assign log list (paginated, sorted by submitTime desc) */
export function fetchGetBugAssignLogList(params: Api.ProjectManage.BugAssignLogParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.ProjectManage.BugAssignLogRecord>>({
    url: '/projectManage/bugAssign/getAssignLogList',
    method: 'get',
    params
  });
}

/** get failed detail list of one assign log (paginated, failed rows only) */
export function fetchGetBugAssignFailList(params: Api.ProjectManage.BugAssignFailParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.ProjectManage.BugAssignFailRecord>>({
    url: '/projectManage/bugAssign/getAssignLogFailList',
    method: 'get',
    params
  });
}

// ==================== 缺陷看板（projectManage/bugDashboard） ====================

function useMock(): boolean {
  return import.meta.env.VITE_BUG_DASHBOARD_USE_MOCK !== 'N';
}

export interface FetchBugDashboardResult {
  error: Error | null;
  data: Bug[] | null;
}

/** 看板列表查询参数（项目 id 与缺陷批量指派页同样用逗号分隔） */
export type BugDashboardListParams = Api.ProjectManage.BugDashboardListParams;

/**
 * 拉取看板缺陷快照。
 *
 * 真实接口：GET /projectManage/bugDashboard/getBugList
 * 成员/状态/禅道链接模板请复用已有 fetchGetBugAssignFilterOptions，不要重复封装。
 */
export async function fetchGetBugDashboardList(
  params: Api.ProjectManage.BugDashboardListParams
): Promise<FetchBugDashboardResult> {
  if (useMock()) {
    return { error: null, data: enrichBugs(getMockBugs()) };
  }

  const { data, error } = await request<Api.ProjectManage.BugDashboardRecord[]>({
    url: '/projectManage/bugDashboard/getBugList',
    method: 'get',
    params
  });

  if (error) return { error, data: null };

  return { error: null, data: enrichBugs(mapDashboardRecords(data ?? [])) };
}

// ==================== 个人任务趋势（projectManage/taskMonitor） ====================

/**
 * get one member's task trend (completed/overdue/uncompleted per day).
 *
 * 后端契约：GET /projectManage/taskMonitor/getMemberTaskTrend
 * - member：成员账号（zentao account，精确，与快照表 member 一致）
 * - projectIds / executionIds：逗号分隔，可空（空=所有项目）
 * - startDate / endDate："YYYY-MM-DD"（含首尾；当日不并入，只读每日快照）
 * - 出参 data：`{ records: [{ date, completed, overdue, uncompleted }] }`（仅含快照存在的日期）
 */
export function fetchGetMemberTaskTrend(params: Api.ProjectManage.MemberTaskTrendParams) {
  return request<Api.ProjectManage.MemberTaskTrendResponse>({
    url: '/projectManage/taskMonitor/getMemberTaskTrend',
    method: 'get',
    params
  });
}
