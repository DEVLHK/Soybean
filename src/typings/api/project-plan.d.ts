declare namespace Api {
  namespace ProjectPlan {
    type TaskStatus = 'wait' | 'doing' | 'pause' | 'done' | 'closed' | 'cancel';
    type MilestoneStatus = 'pending' | 'active' | 'achieved' | 'delayed';
    /** 优先级：1（最高）– 4 */
    type Priority = 1 | 2 | 3 | 4;
    type CompareKind = 'added' | 'removed' | 'changed' | 'same';
    type AuditAction =
      | 'STATUS_CHANGE'
      | 'STATUS_OVERRIDE'
      | 'DELETE_TASK'
      | 'DELETE_MILESTONE'
      | 'SAVE_BASELINE'
      | 'TOGGLE_STRICT'
      | string;

    interface ProjectOption {
      projectId: string;
      projectName: string;
    }

    interface PlanSummary {
      planId: number;
      projectId: string;
      name: string;
      strictDependency: boolean;
      updatedAt?: string | null;
      milestoneCount: number;
      taskCount: number;
    }

    interface Milestone {
      milestoneId: number;
      msNo: number;
      /** 显示编号 M1…（= M + msNo） */
      code?: string;
      name: string;
      dueDate: string;
      status: MilestoneStatus;
      sortNo: number;
      version: number;
      taskCount?: number;
    }

    interface Task {
      taskId: number;
      taskNo: number;
      /** 显示编号 T01…（= T + taskNo） */
      code?: string;
      milestoneId: number;
      name: string;
      ownerAccount: string;
      ownerName?: string | null;
      startDate: string;
      endDate: string;
      estHours: number;
      actualHours: number;
      progress: number;
      status: TaskStatus;
      priority: Priority;
      predecessorIds: number[];
      sortNo: number;
      version: number;
    }

    interface Me {
      userId: number;
      userName: string;
      isAdmin: boolean;
    }

    interface PlanDetail {
      plan: {
        planId: number;
        projectId: string;
        projectName?: string | null;
        name: string;
        strictDependency: boolean;
        updatedAt?: string | null;
      };
      milestones: Milestone[];
      tasks: Task[];
      me: Me;
    }

    interface OwnerOption {
      account: string;
      realname: string;
    }

    interface AuditLog {
      logId: number;
      action: AuditAction;
      fromStatus?: string | null;
      toStatus?: string | null;
      override?: boolean;
      reason?: string | null;
      actorName?: string;
      actorRole?: string;
      createdAt?: string;
    }

    interface Worklog {
      worklogId: number;
      taskId: number;
      workDate: string;
      hours: number;
      note?: string | null;
      userId: number;
      userName?: string;
      createdAt?: string;
      updatedBy?: string | null;
      updatedAt?: string | null;
    }

    interface Baseline {
      baselineId: number;
      versionNo: number;
      verLabel: string;
      name: string;
      savedBy?: string | null;
      savedByName?: string | null;
      savedAt?: string | null;
      taskCount?: number;
      milestoneCount?: number;
    }

    interface BaselineCompareRow {
      kind: CompareKind;
      taskId: number;
      code?: string;
      name: string;
      milestoneId?: number | null;
      bStart?: string | null;
      cStart?: string | null;
      dStartDays?: number | null;
      bEnd?: string | null;
      cEnd?: string | null;
      dEndDays?: number | null;
      bEst?: number | null;
      cEst?: number | null;
      dEst?: number | null;
      actualHours?: number | null;
    }

    interface BaselineCompareMilestone {
      milestoneId: number;
      name: string;
      baseDue?: string | null;
      curDue?: string | null;
      dueOffsetDays?: number | null;
    }

    interface BaselineCompare {
      baseline: Baseline;
      summary: { added: number; removed: number; changed: number; same: number };
      rows: BaselineCompareRow[];
      milestones: BaselineCompareMilestone[];
    }

    // ==================== 入参 ====================

    type PlanListParams = { projectId: string };
    type PlanDetailParams = { planId: number };
    type OwnerOptionsParams = { planId?: number; projectId?: string };

    interface AddPlanParams {
      projectId: string;
      name: string;
    }
    interface UpdatePlanParams {
      planId: number;
      name?: string;
      strictDependency?: boolean;
    }
    type DeletePlanParams = { planId: number };

    interface AddMilestoneParams {
      planId: number;
      name: string;
      dueDate: string;
      status?: MilestoneStatus;
    }
    interface UpdateMilestoneParams {
      milestoneId: number;
      name: string;
      dueDate: string;
      status: MilestoneStatus;
      version: number;
    }
    interface DeleteMilestoneParams {
      milestoneId: number;
      cascade?: boolean;
    }

    interface AddTaskParams {
      planId: number;
      milestoneId: number;
      name: string;
      ownerAccount: string;
      startDate: string;
      endDate: string;
      estHours: number;
      progress?: number;
      priority: Priority;
      predecessorIds?: number[];
    }
    interface UpdateTaskParams extends Omit<AddTaskParams, 'planId'> {
      taskId: number;
      version: number;
      status: TaskStatus;
      overrideReason?: string;
    }
    interface ChangeTaskStatusParams {
      taskId: number;
      toStatus: TaskStatus;
      version: number;
      overrideReason?: string;
    }
    interface UpdateTaskScheduleParams {
      taskId: number;
      startDate: string;
      endDate: string;
      version: number;
    }
    interface SetTaskDependenciesParams {
      taskId: number;
      predecessorIds: number[];
      version: number;
    }
    type DeleteTaskParams = { taskId: number };

    interface WorklogListParams {
      planId?: number;
      taskId?: number;
      startDate?: string;
      endDate?: string;
    }
    interface AddWorklogParams {
      taskId: number;
      workDate: string;
      hours: number;
      note?: string;
    }
    interface UpdateWorklogParams {
      worklogId: number;
      workDate: string;
      hours: number;
      note?: string;
    }
    type DeleteWorklogParams = { worklogId: number };

    interface SaveBaselineParams {
      planId: number;
      name?: string;
    }
    type BaselineListParams = { planId: number };
    type BaselineCompareParams = { planId: number; baselineId: number };

    interface PlanAuditLogParams {
      planId: number;
      current: number;
      size: number;
      action?: string;
      taskId?: number;
    }
  }
}
