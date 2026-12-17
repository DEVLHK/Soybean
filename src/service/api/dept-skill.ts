/**
 * 部门管理>技能画像 API（契约见 docs/skill-profile/dept_manage/api-contract.md v3）
 *
 * 约定：接口前缀 /deptManage/skill/（无 /api）；查询 GET + query，写操作 POST + JSON body；
 * 分页入参 current + pageSize；多选参数逗号拼接；日期入参毫秒时间戳。
 */
import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';

const PREFIX = '/deptManage/skill';

/**
 * 剔除查询参数中的无效值（null/undefined/空串/NaN）：FastAPI(Pydantic) 对 `deptId=`、
 * `deptId=NaN` 这类参数会校验失败并返回 HTTP 422（非信封响应），必须在发送前过滤掉。
 */
function cleanParams<T extends object>(params: T): T {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) =>
        value !== null && value !== undefined && value !== '' && !(typeof value === 'number' && Number.isNaN(value))
    )
  ) as T;
}

/** 统一返回形状，供调用方泛型推断 */
type DeptSkillFlat<T> = Promise<FlatResponseData<App.Service.Response<unknown>, T>>;

// ==================== 下拉选项 ====================

/** 获取筛选选项（部门树/岗位/类别） */
export function fetchSkillFilterOptions(): DeptSkillFlat<Api.DeptSkill.FilterOptions> {
  return request<Api.DeptSkill.FilterOptions>({
    url: `${PREFIX}/getFilterOptions`,
    method: 'get'
  });
}

/** 获取全部技能 */
export function fetchAllSkills(status: Api.DeptSkill.SkillStatus = '1'): DeptSkillFlat<Api.DeptSkill.AllSkillItem[]> {
  return request<Api.DeptSkill.AllSkillItem[]>({
    url: `${PREFIX}/getAllSkills`,
    method: 'get',
    params: { status }
  });
}

// ==================== 部门 ====================

/** 获取部门树（不分页） */
export function fetchSkillDepartmentTree(
  deptName?: string | null,
  status?: Api.DeptSkill.SkillStatus | null
): DeptSkillFlat<Api.DeptSkill.DepartmentTreeNode[]> {
  return request<Api.DeptSkill.DepartmentTreeNode[]>({
    url: `${PREFIX}/getDepartmentTree`,
    method: 'get',
    params: cleanParams({ deptName, status })
  });
}

/** 新增部门 */
export function fetchAddSkillDepartment(
  params: Omit<Api.DeptSkill.DepartmentOperateParams, 'id'>
): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/addDepartment`,
    method: 'post',
    data: params
  });
}

/** 编辑部门 */
export function fetchUpdateSkillDepartment(params: Api.DeptSkill.DepartmentOperateParams): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/updateDepartment`,
    method: 'post',
    data: params
  });
}

/** 删除部门（部门下有员工或子部门时返回 E3005） */
export function fetchDeleteSkillDepartment(id: number): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/deleteDepartment`,
    method: 'post',
    data: { id }
  });
}

// ==================== 员工 ====================

/** 分页获取员工列表 */
export function fetchSkillEmployeeList(
  params: Api.DeptSkill.EmployeeSearchParams
): DeptSkillFlat<Api.Common.PaginatingQueryRecord<Api.DeptSkill.EmployeeRecord>> {
  return request<Api.Common.PaginatingQueryRecord<Api.DeptSkill.EmployeeRecord>>({
    url: `${PREFIX}/getEmployeeList`,
    method: 'get',
    params: cleanParams(params)
  });
}

/** 获取员工详情（含技能清单与类别雷达） */
export function fetchSkillEmployeeDetail(id: number): DeptSkillFlat<Api.DeptSkill.EmployeeDetail> {
  return request<Api.DeptSkill.EmployeeDetail>({
    url: `${PREFIX}/getEmployeeDetail`,
    method: 'get',
    params: { id }
  });
}

/** 新增员工 */
export function fetchAddSkillEmployee(
  params: Omit<Api.DeptSkill.EmployeeOperateParams, 'id'>
): DeptSkillFlat<{ id: number }> {
  return request<{ id: number }>({
    url: `${PREFIX}/addEmployee`,
    method: 'post',
    data: params
  });
}

/** 编辑员工（只更新非 null 字段） */
export function fetchUpdateSkillEmployee(params: Api.DeptSkill.EmployeeOperateParams): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/updateEmployee`,
    method: 'post',
    data: params
  });
}

// ==================== 员工头像 ====================

/** 上传员工头像（multipart：employeeId + file；后端统一重编码 256×256 WEBP） */
export function fetchUploadEmployeeAvatar(params: {
  employeeId: number;
  file: Blob;
}): DeptSkillFlat<Api.DeptSkill.EmployeeAvatarResult> {
  const formData = new FormData();
  formData.append('employeeId', String(params.employeeId));
  formData.append('file', params.file, 'avatar.webp');

  return request<Api.DeptSkill.EmployeeAvatarResult>({
    url: `${PREFIX}/uploadEmployeeAvatar`,
    method: 'post',
    data: formData
  });
}

/** 移除员工头像（幂等：本来无头像时直接成功、avatarVer 不变） */
export function fetchDeleteEmployeeAvatar(employeeId: number): DeptSkillFlat<Api.DeptSkill.EmployeeAvatarResult> {
  return request<Api.DeptSkill.EmployeeAvatarResult>({
    url: `${PREFIX}/deleteEmployeeAvatar`,
    method: 'post',
    data: { employeeId }
  });
}

/** 删除员工（同一事务删除其全部技能评估） */
export function fetchDeleteSkillEmployee(id: number): DeptSkillFlat<Api.DeptSkill.DeletedEmployeeSkillsResult> {
  return request<Api.DeptSkill.DeletedEmployeeSkillsResult>({
    url: `${PREFIX}/deleteEmployee`,
    method: 'post',
    data: { id }
  });
}

/** 批量删除员工（任一 id 不存在则整体不删） */
export function fetchBatchDeleteSkillEmployee(ids: number[]): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/batchDeleteEmployee`,
    method: 'post',
    data: { ids }
  });
}

// ==================== 员工技能 ====================

/** 保存员工技能（提交列表为最终全集，后端差异处理） */
export function fetchSaveEmployeeSkills(
  params: Api.DeptSkill.SaveEmployeeSkillsParams
): DeptSkillFlat<Api.DeptSkill.SaveEmployeeSkillsResult> {
  return request<Api.DeptSkill.SaveEmployeeSkillsResult>({
    url: `${PREFIX}/saveEmployeeSkills`,
    method: 'post',
    data: params
  });
}

// ==================== 技能库 ====================

/** 获取技能类别列表（不分页） */
export function fetchSkillCategoryList(
  status?: Api.DeptSkill.SkillStatus | null
): DeptSkillFlat<Api.DeptSkill.SkillCategory[]> {
  return request<Api.DeptSkill.SkillCategory[]>({
    url: `${PREFIX}/getCategoryList`,
    method: 'get',
    params: cleanParams({ status })
  });
}

/** 新增技能类别 */
export function fetchAddSkillCategory(
  params: Omit<Api.DeptSkill.SkillCategoryOperateParams, 'id'>
): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/addCategory`,
    method: 'post',
    data: params
  });
}

/** 编辑技能类别 */
export function fetchUpdateSkillCategory(params: Api.DeptSkill.SkillCategoryOperateParams): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/updateCategory`,
    method: 'post',
    data: params
  });
}

/** 删除技能类别（类别下仍有技能时返回 E3004） */
export function fetchDeleteSkillCategory(id: number): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/deleteCategory`,
    method: 'post',
    data: { id }
  });
}

/** 分页获取技能列表 */
export function fetchSkillList(
  params: Api.DeptSkill.SkillSearchParams
): DeptSkillFlat<Api.Common.PaginatingQueryRecord<Api.DeptSkill.SkillRecord>> {
  return request<Api.Common.PaginatingQueryRecord<Api.DeptSkill.SkillRecord>>({
    url: `${PREFIX}/getSkillList`,
    method: 'get',
    params: cleanParams(params)
  });
}

/** 新增技能 */
export function fetchAddSkill(params: Omit<Api.DeptSkill.SkillOperateParams, 'id'>): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/addSkill`,
    method: 'post',
    data: params
  });
}

/** 编辑技能 */
export function fetchUpdateSkill(params: Api.DeptSkill.SkillOperateParams): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/updateSkill`,
    method: 'post',
    data: params
  });
}

/** 删除技能（同一事务删除相关员工技能记录） */
export function fetchDeleteSkill(id: number): DeptSkillFlat<Api.DeptSkill.DeletedEmployeeSkillsResult> {
  return request<Api.DeptSkill.DeletedEmployeeSkillsResult>({
    url: `${PREFIX}/deleteSkill`,
    method: 'post',
    data: { id }
  });
}

// ==================== 看板 ====================

/** 看板 KPI */
export function fetchDashboardKpi(filter: Api.DeptSkill.DashboardFilter): DeptSkillFlat<Api.DeptSkill.DashboardKpi> {
  return request<Api.DeptSkill.DashboardKpi>({
    url: `${PREFIX}/getDashboardKpi`,
    method: 'get',
    params: cleanParams(filter)
  });
}

/** 员工×技能热力图 */
export function fetchSkillHeatmap(filter: Api.DeptSkill.DashboardFilter): DeptSkillFlat<Api.DeptSkill.SkillHeatmap> {
  return request<Api.DeptSkill.SkillHeatmap>({
    url: `${PREFIX}/getSkillHeatmap`,
    method: 'get',
    params: cleanParams(filter)
  });
}

/** 部门平均与目标雷达（dimension 默认 category） */
export function fetchSkillRadar(
  filter: Api.DeptSkill.DashboardFilter,
  dimension: Api.DeptSkill.SkillRadarDimension = 'category'
): DeptSkillFlat<Api.DeptSkill.SkillRadarItem[]> {
  return request<Api.DeptSkill.SkillRadarItem[]>({
    url: `${PREFIX}/getSkillRadar`,
    method: 'get',
    params: cleanParams({ ...filter, dimension })
  });
}

/** Top 技能（默认 10，最大 50） */
export function fetchTopSkills(
  filter: Api.DeptSkill.DashboardFilter,
  limit = 10
): DeptSkillFlat<Api.DeptSkill.TopSkillItem[]> {
  return request<Api.DeptSkill.TopSkillItem[]>({
    url: `${PREFIX}/getTopSkills`,
    method: 'get',
    params: cleanParams({ ...filter, limit })
  });
}

/** 技能类别分布（count 为评估记录数） */
export function fetchCategoryDistribution(
  filter: Api.DeptSkill.DashboardFilter
): DeptSkillFlat<Api.DeptSkill.CategoryDistributionItem[]> {
  return request<Api.DeptSkill.CategoryDistributionItem[]>({
    url: `${PREFIX}/getCategoryDistribution`,
    method: 'get',
    params: cleanParams(filter)
  });
}

/** 技能缺口预警 */
export function fetchSkillGaps(filter: Api.DeptSkill.DashboardFilter): DeptSkillFlat<Api.DeptSkill.SkillGapItem[]> {
  return request<Api.DeptSkill.SkillGapItem[]>({
    url: `${PREFIX}/getSkillGaps`,
    method: 'get',
    params: cleanParams(filter)
  });
}

/** 部门对比 */
export function fetchDeptCompare(filter: Api.DeptSkill.DashboardFilter): DeptSkillFlat<Api.DeptSkill.DeptCompare> {
  return request<Api.DeptSkill.DeptCompare>({
    url: `${PREFIX}/getDeptCompare`,
    method: 'get',
    params: cleanParams(filter)
  });
}

/**
 * 导出技能矩阵 CSV（blob）
 *
 * 成功时 `data` 为 Blob；出错时后端仍返回 JSON 信封，此时 `data` 为含信封内容的
 * application/json Blob，由调用方解析提示。
 */
export function fetchExportSkillMatrix(filter: Api.DeptSkill.DashboardFilter): DeptSkillFlat<Blob> {
  return request<Blob, 'blob'>({
    url: `${PREFIX}/exportSkillMatrix`,
    method: 'get',
    params: cleanParams(filter),
    responseType: 'blob'
  });
}

// ==================== 参数设置 ====================

/** 获取技能设置（库中无记录时返回默认值） */
export function fetchSkillSetting(): DeptSkillFlat<Api.DeptSkill.SkillSetting> {
  return request<Api.DeptSkill.SkillSetting>({
    url: `${PREFIX}/getSkillSetting`,
    method: 'get'
  });
}

/** 更新技能设置 */
export function fetchUpdateSkillSetting(params: Api.DeptSkill.UpdateSkillSettingParams): DeptSkillFlat<null> {
  return request<null>({
    url: `${PREFIX}/updateSkillSetting`,
    method: 'post',
    data: params
  });
}
