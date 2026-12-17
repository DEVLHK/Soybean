declare namespace Api {
  namespace DeptProjectDist {
    /** 项目类型：1 普通项目 2 归类（其他、待分配） */
    type ProjectType = 1 | 2;
    /** 启用状态（字符串枚举，同技能画像） */
    type Status = '1' | '2';
    /** 变更来源：编辑 / 初始化（新增员工、恢复在职、上线初始化）/ 员工删除 */
    type ChangeSource = 'EDIT' | 'INIT' | 'EMP_DELETE';

    /** 分布矩阵-在职员工（deptName 界面显示为「团队」） */
    interface MatrixEmployee {
      employeeId: number;
      empNo: string;
      empName: string;
      deptId: number;
      deptName: string;
      /** 头像地址（带 ?v= 版本）；null = 无头像 */
      avatarUrl: string | null;
    }

    /** 分布矩阵-启用的部门项目列（按 sort） */
    interface MatrixProject {
      id: number;
      projectName: string;
      projectType: ProjectType;
      isUnassigned: boolean;
      sort: number;
      /** 对该项目投入 > 0 的在职人数（SOY-5 增量，按整个项目统计） */
      investedCount?: number;
      /** 其中已挂岗位人数（SOY-5 增量） */
      attachedCount?: number;
    }

    /** 投入记录（ratioBp 为基点，10000 = 100%） */
    interface MatrixAlloc {
      employeeId: number;
      deptProjectId: number;
      ratioBp: number;
      /** 已挂岗位路径「分组 / 岗位」（SOY-5 增量），未挂为 null */
      postPath?: string | null;
    }

    /** 分布矩阵（getMatrix） */
    interface Matrix {
      employees: MatrixEmployee[];
      projects: MatrixProject[];
      allocations: MatrixAlloc[];
      /** 当前用户在本菜单的按钮码（后端可选返回） */
      buttons?: string[];
    }

    interface MatrixParams {
      deptId?: number | null;
      keyword?: string | null;
    }

    /** 保存变更：ratio 为百分数（最多两位小数）或 null 表示清空 */
    interface SaveChange {
      employeeId: number;
      deptProjectId: number;
      ratio: number | null;
    }

    interface SaveResult {
      batchId: string;
      changedCells: number;
      /** 本次保存同时删除的成员明细数（SOY-5 增量） */
      removedMemberCount?: number;
      /** 被删除明细的人员与岗位（SOY-5 增量） */
      removedMembers?: RemovedMember[];
    }

    /** 被删除的成员明细（投入设 0 / 清空时连带删除） */
    interface RemovedMember {
      employeeId: number;
      empName: string;
      deptProjectId: number;
      projectName: string;
      postPath: string;
    }

    /** 保存拦截：合计不等于 100% 的人员（E7402） */
    interface SaveIssueEmployee {
      employeeId: number;
      empName: string;
      totalBp: number;
    }

    interface ChangeLogParams {
      employeeId?: number | null;
      batchId?: string | null;
      current: number;
      size: number;
    }

    interface ChangeLogItem {
      id: number;
      batchId: string;
      createdAt: string;
      actorName: string;
      employeeId: number;
      empName: string;
      deptProjectId: number;
      projectName: string;
      oldRatioBp: number | null;
      newRatioBp: number | null;
      source: ChangeSource;
    }

    /** 投入人员（部门项目页拦截提示用） */
    interface AllocEmployee {
      employeeId: number;
      empName: string;
      status: number;
    }

    /** 部门项目行（getList） */
    interface DeptProjectItem {
      id: number;
      projectName: string;
      projectType: ProjectType;
      isUnassigned: boolean;
      sort: number;
      status: number;
      remark: string;
      allocCount: number;
      allocEmployees: AllocEmployee[];
    }

    interface DeptProjectListParams {
      status?: number | null;
      keyword?: string | null;
    }

    interface DeptProjectAddParams {
      projectName: string;
      projectType: ProjectType;
      sort?: number;
      remark?: string;
    }

    interface DeptProjectUpdateParams {
      id: number;
      projectName: string;
      projectType: ProjectType;
      remark?: string;
    }

    interface DeptProjectSetStatusParams {
      id: number;
      status: number;
    }

    interface DeptProjectSortParams {
      ids: number[];
    }

    interface DeptProjectDeleteParams {
      id: number;
    }
  }
}
