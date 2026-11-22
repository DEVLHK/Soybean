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
