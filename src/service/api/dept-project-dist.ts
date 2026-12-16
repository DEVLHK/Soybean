import { request } from '../request';

// ==================== 人员项目分布 + 部门项目（deptManage/projectDist、deptManage/deptProject） ====================
// 契约来源：Requirements/staff-project-dist-人员项目分布/PROMPT-backend.md 第 5、6 节
// ratio 字段为百分数（最多两位小数）；ratioBp 为整数基点（10000 = 100%），整数运算不要用浮点比较

/**
 * 剔除查询参数中的无效值（null/undefined/空串/NaN）：FastAPI(Pydantic) 对 `deptId=` 这类
 * 空串参数会校验失败并返回 HTTP 422（非信封响应），必须在发送前过滤掉（同 dept-skill 口径）。
 */
function cleanParams<T extends object>(params: T): T {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) =>
        value !== null && value !== undefined && value !== '' && !(typeof value === 'number' && Number.isNaN(value))
    )
  ) as T;
}

/** 分布矩阵（在职员工 × 启用项目 × 投入） */
export function fetchProjectDistMatrix(params: Api.DeptProjectDist.MatrixParams) {
  return request<Api.DeptProjectDist.Matrix>({
    url: '/deptManage/projectDist/getMatrix',
    method: 'get',
    params: cleanParams(params)
  });
}

/** 保存分布（只提交变化的单元格；合计不等于 100% 的人员拦截 E7402，data 带人员） */
export function fetchProjectDistSaveAllocations(data: { changes: Api.DeptProjectDist.SaveChange[] }) {
  return request<Api.DeptProjectDist.SaveResult>({
    url: '/deptManage/projectDist/saveAllocations',
    method: 'post',
    data
  });
}

/** 变更记录（分页，按时间倒序） */
export function fetchProjectDistChangeLog(params: Api.DeptProjectDist.ChangeLogParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.DeptProjectDist.ChangeLogItem>>({
    url: '/deptManage/projectDist/getChangeLog',
    method: 'get',
    params: cleanParams(params)
  });
}

/** 部门项目列表（含投入人数与投入人员；后端包 {records}，API 层解包） */
export async function fetchDeptProjectList(params: Api.DeptProjectDist.DeptProjectListParams) {
  const { data, error } = await request<{ records: Api.DeptProjectDist.DeptProjectItem[] }>({
    url: '/deptManage/deptProject/getList',
    method: 'get',
    params: cleanParams(params)
  });
  return { data: data?.records ?? [], error };
}

/** 新增部门项目（名称唯一，重复 E7411；默认启用、排最后） */
export function fetchDeptProjectAdd(data: Api.DeptProjectDist.DeptProjectAddParams) {
  return request<null>({
    url: '/deptManage/deptProject/add',
    method: 'post',
    data
  });
}

/** 编辑部门项目（「待分配」不允许改类型） */
export function fetchDeptProjectUpdate(data: Api.DeptProjectDist.DeptProjectUpdateParams) {
  return request<null>({
    url: '/deptManage/deptProject/update',
    method: 'post',
    data
  });
}

/** 停用 / 启用（停用有投入 E7413 带人员；「待分配」E7414） */
export function fetchDeptProjectSetStatus(data: Api.DeptProjectDist.DeptProjectSetStatusParams) {
  return request<null>({
    url: '/deptManage/deptProject/setStatus',
    method: 'post',
    data
  });
}

/** 排序（ids 为全部项目按新顺序） */
export function fetchDeptProjectSort(data: Api.DeptProjectDist.DeptProjectSortParams) {
  return request<null>({
    url: '/deptManage/deptProject/sort',
    method: 'post',
    data
  });
}

/** 删除（有投入 E7412 带人员；「待分配」E7414） */
export function fetchDeptProjectDelete(data: Api.DeptProjectDist.DeptProjectDeleteParams) {
  return request<null>({
    url: '/deptManage/deptProject/delete',
    method: 'post',
    data
  });
}
