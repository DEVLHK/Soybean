declare namespace Api {
  /**
   * namespace ProjectManage
   *
   * backend api module: "projectManage"
   */
  namespace ProjectManage {
    /** failed bug search params */
    interface FailedBugSearchParams {
      /** page number */
      current: number;
      /** page size */
      pageSize: number;
      /** project id, fuzzy match */
      projectId?: string | null;
      /** test fail date (timestamp of the picked day) */
      testFailDate?: number | null;
      /** bug review status: "1" reviewed, "2" not reviewed */
      bugReviewStatus?: string | null;
    }

    /** failed bug comment search params */
    interface BugCommentSearchParams {
      current?: number;
      pageSize?: number;
      projectId?: string | null;
      bugId?: string | null;
      /** test failure date (timestamp of the picked day) */
      testFailureDate?: number | null;
    }

    /** update bug comment params (located by projectId+bugId+seqNo, only changed business fields are sent) */
    interface BugCommentUpdateParams {
      projectId: string;
      bugId: string;
      seqNo: number;
      failureReasonCategory?: string;
      failureReason?: string;
      isCausedByFixing?: boolean;
      suggestion?: string;
    }

    /** failed bug record */
    interface FailedBugRecord {
      bugId: string;
      projectId: string;
      bugTitle: string;
      /** test fail date, "YYYY-MM-DD" */
      testFailDate: string;
      /** bug current status, plain string from upstream */
      bugStatus: string;
      /** bug create time, "YYYY-MM-DD HH:mm:ss" */
      bugCreateTime: string;
      lastResolver: string;
      qaOwner: string;
      /** "1" reviewed, "2" not reviewed */
      reviewStatus: '1' | '2' | null;
    }

    /** failed bug comment record (failure review comment of a bug) */
    interface FailedBugComment {
      projectId: string;
      bugId: string;
      /** bug title, joined from pms_failed_bug by backend */
      bugTitle?: string | null;
      /** bug current status, joined from pms_failed_bug by backend */
      bugStatus?: string | null;
      /** sequence number within the bug, bigger = newer */
      seqNo: number;
      /** test fail date this comment belongs to, "YYYY-MM-DD" */
      testFailureDate: string;
      lastResolver: string;
      qaOwner: string;
      /** failure reason category code, "1"-"11" */
      failureReasonCategory: string;
      /** following fields are only returned by the detail api (list api keeps light) */
      failureReason?: string;
      isCausedByFixing?: boolean;
      suggestion?: string;
      /** comment time, "YYYY-MM-DD HH:mm:ss" */
      commentDate?: string;
      commentedBy?: string;
      reviewer: string;
      /** review time, "YYYY-MM-DD HH:mm:ss" */
      reviewDate: string | null;
      /** "1" reviewed, "2" not reviewed */
      reviewStatus: '1' | '2' | null;
    }

    /** 成员任务监控汇总查询参数 */
    interface MemberTaskSummaryParams {
      current: number;
      pageSize: number;
      /** 统计日期 "YYYY-MM-DD"，缺省为今天 */
      date?: string | null;
      team?: string | null;
      member?: string | null;
      /** 逗号分隔的团队名列表，in 精确匹配（优先于 team） */
      teams?: string | null;
      /** 逗号分隔的成员账号列表，in 精确匹配（优先于 member） */
      members?: string | null;
      projectId?: string | null;
      /** 逗号分隔的项目编号列表（如 "1948,1982"），in 精确匹配 */
      projectIds?: string | null;
      /** 逗号分隔的执行 id 列表（如 "123,456"），in 精确匹配，与项目条件取交集 */
      executionIds?: string | null;
      isOverdue?: boolean | null;
      /** 到期日期 "YYYY-MM-DD"，按天匹配 */
      dueDate?: string | null;
      sortField?: string | null;
      /** asc / desc */
      sortOrder?: string | null;
    }

    /** 成员任务监控汇总记录（每成员每天一条） */
    interface MemberTaskSummaryRecord {
      member: string;
      team: string;
      /** 进行中 + 未开始 */
      uncompleted: number;
      completedYesterday: number;
      /** 今日完成任务数（统计日实时计算，缺省当天） */
      completedTodayCount: number;
      /** 今日完成任务清单（明细弹窗通过 getMemberYesterdayTaskList(type=completed) 拉取） */
      completedTodayList?: Array<{ id: number; name: string }>;
      completedLast7Days: number;
      dueToday: number;
      notDue: number;
      overdue: number;
      /** 当前挂起任务数 = holding 状态缺陷 + pause 状态任务 */
      holding: number;
      /** 上一日逾期任务数 */
      dueYesterday: number;
    }

    /** 成员任务明细查询参数 */
    interface MemberTaskDetailSearchParams {
      current?: number;
      pageSize?: number;
      projectId?: string | null;
      /** 逗号分隔的项目编号列表（如 "1948,1982"），in 精确匹配 */
      projectIds?: string | null;
      /** 逗号分隔的执行 id 列表（如 "123,456"），in 精确匹配；仅作用于明细 */
      executionIds?: string | null;
      member?: string | null;
      team?: string | null;
      /** 逗号分隔的团队名列表，in 精确匹配（优先于 team） */
      teams?: string | null;
      /** 逗号分隔的成员账号列表，in 精确匹配（优先于 member） */
      members?: string | null;
      isOverdue?: boolean | null;
      /** 到期日期（毫秒时间戳），按天匹配 */
      dueDate?: number | null;
      execution?: string | null;
      /** 到期范围过滤，口径与汇总 overdue/dueToday/notDue/holding 一致；缺省 all */
      dueRange?: 'all' | 'overdue' | 'dueToday' | 'notDue' | 'holding' | null;
      /** 排序字段（后端字段名） */
      sortField?: string | null;
      /** 排序方向：asc / desc */
      sortOrder?: string | null;
    }

    /** 成员上日逾期/完成任务清单查询参数（读每日快照） */
    interface MemberYesterdayTaskListParams {
      current?: number;
      pageSize?: number;
      /** 成员名字（精确，与快照表 member 一致） */
      member: string;
      /** overdue: 上日逾期任务清单；completed: 上日完成任务清单 */
      type: 'overdue' | 'completed';
      /** 统计日期 "YYYY-MM-DD"，缺省今天（实际取其前一天快照） */
      statDate?: string | null;
      /** 逗号分隔的项目 id 列表（如 "1948,1982"），不传则统计所有项目 */
      projectIds?: string | null;
      /** today=true 且 type=completed：返回统计日实时完成任务清单（实时取禅道，非快照） */
      today?: boolean;
    }

    /** 个人任务趋势查询参数（成员任务监控-任务趋势弹窗） */
    interface MemberTaskTrendParams {
      /** 成员账号（zentao account，精确，与快照表 member 一致） */
      member: string;
      /** 逗号分隔禅道项目 id，不传=所有项目 */
      projectIds?: string | null;
      /** 逗号分隔执行 id */
      executionIds?: string | null;
      /** 起始日期 "YYYY-MM-DD" */
      startDate?: string | null;
      /** 结束日期 "YYYY-MM-DD" */
      endDate?: string | null;
    }

    /** 个人任务趋势单日数据点 */
    interface MemberTaskTrendPoint {
      /** "YYYY-MM-DD" */
      date: string;
      /** 任务完成数 */
      completed: number;
      /** 任务逾期数 */
      overdue: number;
      /** 任务未完成数 */
      uncompleted: number;
    }

    /** 个人任务趋势响应（仅含有快照的日期，缺日跳过；当日不并入） */
    interface MemberTaskTrendResponse {
      records: MemberTaskTrendPoint[];
    }

    /** 下拉选项（label 与 value 同值；用 type alias 以获得隐式索引签名，兼容 naive-ui 的 CascaderOption/SelectOption） */
    type FilterOption = {
      label: string;
      value: string;
    };

    /** 项目→执行 二级联动选项（value 带 p-/e- 前缀区分项目与执行） */
    type ProjectExecutionOption = {
      label: string;
      value: string;
      children: FilterOption[];
    };

    /** 任务监控页搜索区下拉选项分组 */
    interface TaskMonitorFilterOptions {
      teams: FilterOption[];
      executions: FilterOption[];
      projects: FilterOption[];
      projectExecutions: ProjectExecutionOption[];
      /** label=成员名字(realname，仅展示)，value=账号(account，查询参数) */
      members: FilterOption[];
    }

    /** 成员任务明细记录 */
    interface MemberTaskDetailRecord {
      id: number;
      projectId: string;
      member: string;
      team: string;
      task: string;
      taskType: string;
      taskSource: string;
      execution: string;
      isOverdue: boolean;
      /** "YYYY-MM-DD" */
      dueDate: string;
      /** "YYYY-MM-DD HH:mm:ss" */
      createTime: string;
      status: string;
      /** 最后指派时间 "YYYY-MM-DD HH:mm:ss"，无指派记录为 null */
      lastAssignedDate: string | null;
    }

    /** ==================== 缺陷批量指派（projectManage/bugAssign，契约 docs/bug-manage/bug-assign-design.md） ==================== */

    /** 指派日志状态：0 进行中 / 1 全部成功 / 2 部分成功 / 3 全部失败 */
    type BugAssignLogStatus = '0' | '1' | '2' | '3';

    /** 缺陷批量指派下拉选项（成员/状态；项目选项为前端常量） */
    interface BugAssignFilterOptions {
      /** label=姓名(realname)，value=禅道账号 */
      members: FilterOption[];
      /** label=中文名，value=zt_bug.status（active/resolved/closed） */
      statuses: FilterOption[];
      /** 禅道缺陷链接模板，{id} 占位 */
      bugUrlTemplate: string;
    }

    /** 缺陷列表查询参数 */
    interface BugAssignListParams {
      current: number;
      pageSize: number;
      /** 逗号分隔禅道项目 id（必填） */
      projectIds: string;
      /** 逗号分隔禅道账号 */
      members?: string | null;
      /** 逗号分隔缺陷状态 */
      statuses?: string | null;
      /** 逗号分隔缺陷号（与 members/statuses 互斥，后端优先） */
      bugIds?: string | null;
    }

    /** 缺陷列表记录 */
    interface BugAssignRecord {
      bugId: number;
      projectId: string;
      bugTitle: string;
      /** "YYYY-MM-DD" */
      openedDate: string;
      /** 当前指派人（禅道账号，空=未指派） */
      currentAssignee: string;
      /** 当前指派人姓名（realname 映射，缺失回退账号） */
      currentAssigneeName: string;
      /** 最后指派时间 "YYYY-MM-DD HH:mm:ss"，无指派为 null */
      assignedDate: string | null;
      /** zt_bug.status：active/resolved/closed */
      status: string;
    }

    /** 批量指派提交参数（单次上限 100，已关闭缺陷会被后端拒绝） */
    interface BugAssignSubmitParams {
      bugIds: number[];
      /** 指派给（禅道账号，必填） */
      assignee: string;
      /** 备注（选填） */
      remark?: string;
    }

    /** 批量指派提交返回（异步：校验通过后立即返回流水号，指派在后台执行） */
    interface BugAssignResult {
      serialNo: string;
      /** 返回时固定为 "0"（进行中），完成后在指派日志中变为 1/2/3 */
      status: BugAssignLogStatus;
      totalCount: number;
    }

    /** 指派日志查询参数（时间区域为毫秒时间戳，按天含首尾） */
    interface BugAssignLogParams {
      current: number;
      pageSize: number;
      startTime?: number | null;
      endTime?: number | null;
      serialNo?: string | null;
    }

    /** 指派日志记录 */
    interface BugAssignLogRecord {
      id: number;
      serialNo: string;
      /** "YYYY-MM-DD HH:mm:ss" */
      submitTime: string;
      status: BugAssignLogStatus;
      totalCount: number;
      successCount: number;
      failCount: number;
      assignee: string;
      assigneeName: string;
      remark: string;
      /** 操作人（登录账号） */
      createBy: string;
    }

    /** 失败明细查询参数 */
    interface BugAssignFailParams {
      current: number;
      pageSize: number;
      serialNo: string;
    }

    /** 失败明细记录 */
    interface BugAssignFailRecord {
      id: number;
      serialNo: string;
      bugId: number;
      bugTitle: string;
      /** 提交时的当前指派人快照 */
      currentAssignee: string;
      /** 计划指派人 */
      plannedAssignee: string;
      failReason: string;
    }

    // ==================== 缺陷看板（projectManage/bugDashboard） ====================

    /** 缺陷看板列表查询参数 */
    interface BugDashboardListParams {
      /** 逗号分隔禅道项目 id（必填，与缺陷批量指派页一致） */
      projectIds: string;
      /** 逗号分隔禅道账号，可选 */
      members?: string | null;
      /** 逗号分隔缺陷状态，可选 */
      statuses?: string | null;
    }

    /**
     * 缺陷看板记录。
     * 前 8 个字段与 BugAssignRecord 对齐，后半为看板额外字段（后端需从禅道补齐）。
     */
    interface BugDashboardRecord {
      bugId: number;
      projectId: string;
      bugTitle: string;
      /** "YYYY-MM-DD" */
      openedDate: string;
      currentAssignee: string;
      currentAssigneeName: string;
      /** "YYYY-MM-DD HH:mm:ss"，无指派为 null */
      assignedDate: string | null;
      /** zt_bug.status：active / resolved / inprogress / pendingfortest / closed */
      status: string;
      severity?: number;
      pri?: number;
      moduleName?: string;
      /** "YYYY-MM-DD" */
      resolvedDate?: string | null;
      /** "YYYY-MM-DD" */
      closedDate?: string | null;
      activatedCount?: number;
      /** "YYYY-MM-DD" */
      activatedDate?: string | null;
      openedByName?: string;
      resolution?: string;
    }
  }
}
