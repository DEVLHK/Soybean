declare namespace Api {
  namespace DeptSkill {
    /** 启用状态（字符串："1" 启用 / "2" 停用） */
    type SkillStatus = '1' | '2';

    /** 通用键值选项 */
    interface LabelValue<T = string> {
      label: string;
      value: T;
    }

    /** 部门树选项（getFilterOptions.departments，NTreeSelect 可直接使用） */
    interface DeptTreeOption {
      label: string;
      value: number;
      children?: DeptTreeOption[];
    }

    /** 筛选选项（getFilterOptions） */
    interface FilterOptions {
      departments: DeptTreeOption[];
      positions: LabelValue<string>[];
      categories: LabelValue<number>[];
    }

    /** 全部技能（getAllSkills） */
    interface AllSkillItem {
      id: number;
      skillName: string;
      categoryId: number;
      categoryName: string;
      sort: number;
    }

    // ==================== 部门 ====================

    /** 部门树节点（getDepartmentTree） */
    interface DepartmentTreeNode {
      id: number;
      deptName: string;
      /** 0 表示顶级部门 */
      parentId: number;
      sort: number;
      status: SkillStatus;
      remark: string;
      /** 仅统计直属员工 */
      employeeCount: number;
      createBy: string;
      createTime: string;
      updateBy: string;
      updateTime: string;
      children: DepartmentTreeNode[];
    }

    /** 部门新增/编辑参数 */
    interface DepartmentOperateParams {
      id?: number;
      deptName: string;
      /** 0 表示顶级部门 */
      parentId: number;
      sort: number;
      status: SkillStatus;
      remark: string;
    }

    // ==================== 员工 ====================

    /** 员工列表查询参数（分页） */
    interface EmployeeSearchParams {
      current: number;
      pageSize: number;
      /** 模糊匹配姓名、工号、岗位 */
      keyword?: string | null;
      /** 包含下级部门 */
      deptId?: number | null;
      position?: string | null;
      status?: SkillStatus | null;
    }

    /** 员工记录 */
    interface EmployeeRecord {
      id: number;
      empNo: string;
      empName: string;
      deptId: number;
      deptName: string;
      /** 如 "研发部/后端组" */
      deptPath: string;
      position: string;
      /** 出参为 "YYYY-MM-DD"，入参为毫秒时间戳 */
      hireDate: string;
      email: string;
      phone: string;
      status: SkillStatus;
      remark: string;
      skillCount: number;
      avgLevel: number | null;
      /** 头像地址（/static/avatar/…，带 ?v= 版本）；null = 无头像 */
      avatarUrl: string | null;
      avatarVer: number;
      createBy: string;
      createTime: string;
      updateBy: string;
      updateTime: string;
    }

    /** 员工技能条目（getEmployeeDetail.skills） */
    interface EmployeeSkillItem {
      skillId: number;
      skillName: string;
      categoryId: number;
      categoryName: string;
      /** 1–5 */
      level: number;
      certified: boolean;
      certName: string;
      remark: string;
      updateBy: string;
      updateTime: string;
    }

    /** 类别雷达条目（getEmployeeDetail.categoryRadar） */
    interface CategoryRadarItem {
      categoryId: number;
      categoryName: string;
      employeeAvg: number;
      deptAvg: number;
      targetLevel: number;
    }

    /** 员工详情 */
    interface EmployeeDetail extends EmployeeRecord {
      skills: EmployeeSkillItem[];
      categoryRadar: CategoryRadarItem[];
    }

    /** 员工新增/编辑参数（hireDate 为毫秒时间戳；只更新非 null 字段） */
    interface EmployeeOperateParams {
      id?: number;
      empNo: string;
      empName: string;
      deptId: number | null;
      position: string;
      hireDate: number | null;
      email: string;
      phone: string;
      status: SkillStatus;
      remark: string;
    }

    /** 删除员工/技能返回（同一事务删除的员工技能条数） */
    interface DeletedEmployeeSkillsResult {
      deletedEmployeeSkills: number;
    }

    // ==================== 员工技能保存 ====================

    /** 保存的技能条目 */
    interface SaveEmployeeSkillItem {
      skillId: number;
      /** 1–5 */
      level: number;
      certified: boolean;
      certName: string;
      remark: string;
    }

    /** 保存员工技能参数（提交列表即为最终全集，后端差异处理） */
    interface SaveEmployeeSkillsParams {
      employeeId: number;
      skills: SaveEmployeeSkillItem[];
    }

    /** 保存结果（差异统计） */
    interface SaveEmployeeSkillsResult {
      inserted: number;
      updated: number;
      deleted: number;
    }

    // ==================== 技能库 ====================

    /** 技能类别（getCategoryList） */
    interface SkillCategory {
      id: number;
      categoryName: string;
      sort: number;
      status: SkillStatus;
      skillCount: number;
      updateTime: string;
    }

    /** 类别新增/编辑参数 */
    interface SkillCategoryOperateParams {
      id?: number;
      categoryName: string;
      sort: number;
      status: SkillStatus;
    }

    /** 技能列表查询参数（分页） */
    interface SkillSearchParams {
      current: number;
      pageSize: number;
      categoryId?: number | null;
      keyword?: string | null;
      status?: SkillStatus | null;
    }

    /** 技能记录 */
    interface SkillRecord {
      id: number;
      skillName: string;
      categoryId: number;
      categoryName: string;
      description: string;
      sort: number;
      status: SkillStatus;
      /** 已评估该技能的员工数 */
      employeeCount: number;
      updateBy: string;
      updateTime: string;
    }

    /** 技能新增/编辑参数 */
    interface SkillOperateParams {
      id?: number;
      categoryId: number | null;
      skillName: string;
      description: string;
      sort: number;
      status: SkillStatus;
    }

    // ==================== 看板 ====================

    /** 看板共用筛选参数（多选逗号拼接，均可为空） */
    interface DashboardFilter {
      /** 如 "1,3"，包含所选部门全部下级 */
      deptIds?: string | null;
      positions?: string | null;
    }

    /** 看板 KPI */
    interface DashboardKpi {
      headcount: number;
      skillCount: number;
      /** 0–1，前端转百分比显示 */
      coverageRate: number;
      /** R 为空时为 null */
      avgLevel: number | null;
      toImproveCount: number;
    }

    /** 热力图技能列 */
    interface HeatmapSkill {
      id: number;
      skillName: string;
      categoryName: string;
    }

    /** 热力图员工行（levels 的 key 为技能 id 字符串，未评估不出现） */
    interface HeatmapRow {
      employeeId: number;
      empName: string;
      empNo: string;
      deptName: string;
      /** 头像地址（带 ?v= 版本）；null = 无头像 */
      avatarUrl: string | null;
      levels: Record<string, number>;
    }

    /** 员工×技能热力图 */
    interface SkillHeatmap {
      skills: HeatmapSkill[];
      rows: HeatmapRow[];
    }

    /** 上传 / 移除员工头像的返回 */
    interface EmployeeAvatarResult {
      employeeId: number;
      avatarUrl: string | null;
      avatarVer: number;
    }

    /** 雷达维度 */
    type SkillRadarDimension = 'category' | 'skill';

    /** 雷达条目 */
    interface SkillRadarItem {
      id: number;
      name: string;
      avgLevel: number;
      targetLevel: number;
    }

    /** Top 技能条目 */
    interface TopSkillItem {
      skillId: number;
      skillName: string;
      masteredCount: number;
    }

    /** 类别分布条目（count 为评估记录数） */
    interface CategoryDistributionItem {
      categoryId: number;
      categoryName: string;
      count: number;
    }

    /** 技能缺口条目 */
    interface SkillGapItem {
      skillId: number;
      skillName: string;
      categoryName: string;
      expertCount: number;
      minExperts: number;
    }

    /** 部门对比类别 */
    interface DeptCompareCategory {
      id: number;
      name: string;
    }

    /** 部门对比行（values 的 key 为类别 id 字符串，无评估为 null） */
    interface DeptCompareDepartment {
      deptId: number;
      deptName: string;
      headcount: number;
      values: Record<string, number | null>;
    }

    /** 部门对比 */
    interface DeptCompare {
      targetLevel: number;
      categories: DeptCompareCategory[];
      departments: DeptCompareDepartment[];
    }

    // ==================== 参数设置 ====================

    /** 技能设置 */
    interface SkillSetting {
      /** 1.0–5.0 */
      targetLevel: number;
      /** 1–5 */
      expertLevel: number;
      /** 0–999 */
      gapAlertMinExperts: number;
      /** 1–5 */
      masteredLevel: number;
      updateBy: string;
      updateTime: string | null;
    }

    /** 更新技能设置参数 */
    interface UpdateSkillSettingParams {
      targetLevel: number;
      expertLevel: number;
      gapAlertMinExperts: number;
      masteredLevel: number;
    }
  }
}
