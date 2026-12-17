declare namespace Api {
  namespace DeptProjectMember {
    /** 项目类型：1 普通项目 2 归类 */
    type ProjectType = 1 | 2;
    /** 结构排序方向 */
    type MoveDirection = 'up' | 'down';
    /** 变更来源仅用于展示：成员明细不写日志 */

    /** 项目选择条选项（getProjects：启用的普通项目） */
    interface ProjectOption {
      id: number;
      projectName: string;
      sort: number;
      /** 是否已有分组（空项目可复制结构） */
      hasStructure: boolean;
    }

    interface ProjectInfo {
      id: number;
      projectName: string;
    }

    interface OverviewStats {
      /** 对该项目投入 > 0 的在职人数 */
      investedCount: number;
      /** 其中已挂岗人数 */
      attachedCount: number;
      /** 未挂岗人数 = 投入 − 已挂 */
      unassignedCount: number;
      /** 已挂 > 编制的岗位数 */
      overPostCount: number;
    }

    interface MemberItem {
      employeeId: number;
      empName: string;
      /** 工号（首字头像取色用；后端成员 SQL 已查 emp_no，返回即可） */
      empNo: string;
      deptName: string;
      /** 投入基点（10000 = 100%），实时关联分布 */
      ratioBp: number;
      /** 头像地址（带 ?v= 版本）；null = 无头像 */
      avatarUrl: string | null;
    }

    interface Post {
      id: number;
      postName: string;
      headcount: number;
      sort: number;
      /** 该岗位在职成员数 */
      attachedCount: number;
      members: MemberItem[];
    }

    interface Group {
      id: number;
      groupName: string;
      sort: number;
      /** 该分组岗位数 */
      postCount: number;
      /** 该分组编制之和 */
      headcount: number;
      /** 该分组已挂之和 */
      attachedCount: number;
      posts: Post[];
    }

    /** 概览（getOverview） */
    interface Overview {
      project: ProjectInfo;
      stats: OverviewStats;
      groups: Group[];
      /** 项目内尚未挂岗位的人员 */
      unassigned: MemberItem[];
      /** 当前用户在本菜单的按钮码 */
      buttons?: string[];
    }

    interface OverviewParams {
      deptProjectId: number;
    }

    interface Candidate {
      employeeId: number;
      empName: string;
      deptName: string;
      ratioBp: number;
      /** 本项目内已挂的「分组 / 岗位」，未挂为 null */
      currentPostPath: string | null;
    }

    interface CandidatesResult {
      candidates: Candidate[];
      /** 在职、对该项目投入为 0 或无投入的人数 */
      notInvestedCount: number;
    }

    interface CandidatesParams {
      postId: number;
    }

    interface AddGroupParams {
      deptProjectId: number;
      groupName: string;
    }

    interface UpdateGroupParams {
      id: number;
      groupName: string;
    }

    interface IdResult {
      id: number;
    }

    interface DeleteGroupResult {
      /** 连带删除的空岗位数 */
      deletedPostCount: number;
    }

    interface MoveParams {
      id: number;
      direction: MoveDirection;
    }

    interface AddPostParams {
      groupId: number;
      postName: string;
      headcount: number;
    }

    interface UpdatePostParams {
      id: number;
      postName: string;
      headcount: number;
    }

    interface CopyStructureParams {
      sourceProjectId: number;
      targetProjectId: number;
    }

    interface CopyStructureResult {
      groupCount: number;
      postCount: number;
    }

    interface AddMembersParams {
      postId: number;
      /** 至少 1 个，最多 200 个 */
      employeeIds: number[];
    }

    interface AddMembersResult {
      addedCount: number;
      /** 调岗人数 */
      movedCount: number;
      /** 添加后该岗位超编人数（0 = 未超编） */
      overCount: number;
    }

    interface RemoveMemberParams {
      deptProjectId: number;
      employeeId: number;
    }

    interface RemoveMemberResult {
      removed: 0 | 1;
    }
  }
}
