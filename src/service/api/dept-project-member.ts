import { request } from '../request';

// ==================== 项目成员明细（deptManage/projectMember） ====================
// 契约来源：Soybean-backend Requirements/project-member-项目成员明细/PROMPT-backend.md 第 5、6 节
// 与 dept-project-dist.ts 成对（接口前缀同为 /deptManage/，模块按 D25 挂在「项目管理」菜单下）

/** 项目选择条选项（启用的普通项目，hasStructure = 是否已有分组） */
export function fetchProjectMemberProjects() {
  return request<{ projects: Api.DeptProjectMember.ProjectOption[] }>({
    url: '/deptManage/projectMember/getProjects',
    method: 'get'
  });
}

/** 概览：项目 + 统计 + 分组岗位树（含成员）+ 未挂岗位人员 + 按钮码 */
export function fetchProjectMemberOverview(params: Api.DeptProjectMember.OverviewParams) {
  return request<Api.DeptProjectMember.Overview>({
    url: '/deptManage/projectMember/getOverview',
    method: 'get',
    params: cleanParams(params)
  });
}

/** 添加成员候选：在职、对该项目投入 > 0、尚未挂在该岗位 */
export function fetchProjectMemberCandidates(params: Api.DeptProjectMember.CandidatesParams) {
  return request<Api.DeptProjectMember.CandidatesResult>({
    url: '/deptManage/projectMember/getCandidates',
    method: 'get',
    params: cleanParams(params)
  });
}

/** 新增分组（排在项目分组末尾；重名 E7421） */
export function fetchProjectMemberAddGroup(data: Api.DeptProjectMember.AddGroupParams) {
  return request<Api.DeptProjectMember.IdResult>({
    url: '/deptManage/projectMember/addGroup',
    method: 'post',
    data
  });
}

/** 编辑分组（重名 E7421） */
export function fetchProjectMemberUpdateGroup(data: Api.DeptProjectMember.UpdateGroupParams) {
  return request<Api.DeptProjectMember.IdResult>({
    url: '/deptManage/projectMember/updateGroup',
    method: 'post',
    data
  });
}

/** 删除分组（有在职成员 E7423 带 memberCount；连带删除空岗位与停用员工明细） */
export function fetchProjectMemberDeleteGroup(data: { id: number }) {
  return request<Api.DeptProjectMember.DeleteGroupResult>({
    url: '/deptManage/projectMember/deleteGroup',
    method: 'post',
    data
  });
}

/** 分组上移 / 下移（与相邻项交换 sort；边界无操作成功） */
export function fetchProjectMemberMoveGroup(data: Api.DeptProjectMember.MoveParams) {
  return request<Api.DeptProjectMember.IdResult>({
    url: '/deptManage/projectMember/moveGroup',
    method: 'post',
    data
  });
}

/** 新增岗位（headcount 1–999，E7428；分组内重名 E7422） */
export function fetchProjectMemberAddPost(data: Api.DeptProjectMember.AddPostParams) {
  return request<Api.DeptProjectMember.IdResult>({
    url: '/deptManage/projectMember/addPost',
    method: 'post',
    data
  });
}

/** 编辑岗位（改小编制不拦截，超编只提示） */
export function fetchProjectMemberUpdatePost(data: Api.DeptProjectMember.UpdatePostParams) {
  return request<Api.DeptProjectMember.IdResult>({
    url: '/deptManage/projectMember/updatePost',
    method: 'post',
    data
  });
}

/** 删除岗位（有在职成员 E7424 带 memberCount；连带删除停用员工明细） */
export function fetchProjectMemberDeletePost(data: { id: number }) {
  return request<Api.DeptProjectMember.IdResult>({
    url: '/deptManage/projectMember/deletePost',
    method: 'post',
    data
  });
}

/** 岗位上移 / 下移（只在同一分组内交换） */
export function fetchProjectMemberMovePost(data: Api.DeptProjectMember.MoveParams) {
  return request<Api.DeptProjectMember.IdResult>({
    url: '/deptManage/projectMember/movePost',
    method: 'post',
    data
  });
}

/** 复制结构（分组 + 岗位 + 编制，不含成员；目标已有分组 E7426、源无分组 E7427） */
export function fetchProjectMemberCopyStructure(data: Api.DeptProjectMember.CopyStructureParams) {
  return request<Api.DeptProjectMember.CopyStructureResult>({
    url: '/deptManage/projectMember/copyStructure',
    method: 'post',
    data
  });
}

/** 添加成员（批量 ≤200；调岗计入 movedCount；超编计入 overCount 不拦截） */
export function fetchProjectMemberAddMembers(data: Api.DeptProjectMember.AddMembersParams) {
  return request<Api.DeptProjectMember.AddMembersResult>({
    url: '/deptManage/projectMember/addMembers',
    method: 'post',
    data
  });
}

/** 移除成员（投入不动，回到未挂岗位；幂等） */
export function fetchProjectMemberRemoveMember(data: Api.DeptProjectMember.RemoveMemberParams) {
  return request<Api.DeptProjectMember.RemoveMemberResult>({
    url: '/deptManage/projectMember/removeMember',
    method: 'post',
    data
  });
}

/**
 * 剔除查询参数中的无效值（null/undefined/空串/NaN）：FastAPI(Pydantic) 对空串的
 * 整数参数会校验失败并返回 HTTP 422（非信封响应），必须在发送前过滤（同 dept-skill 口径）。
 */
function cleanParams<T extends object>(params: T): T {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) =>
        value !== null && value !== undefined && value !== '' && !(typeof value === 'number' && Number.isNaN(value))
    )
  ) as T;
}
