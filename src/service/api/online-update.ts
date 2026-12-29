import { request } from '../request';

// ==================== 系统在线升级（systemManage/onlineUpdate） ====================
// 契约来源：Requirements/online-update-系统在线升级/PROMPT-backend.md 第 7 节
// 所有接口需登录 + R_SUPER；写操作带 confirmPassword（仅放入当次请求体）

/** 状态总览（前端/后端/updater/互斥占用） */
export function fetchOnlineUpdateOverview() {
  return request<Api.OnlineUpdate.Overview>({
    url: '/systemManage/onlineUpdate/getOverview',
    method: 'get'
  });
}

/** 上传初始化（相同 sha256+size 的未完成上传可续传） */
export function fetchOnlineUpdateUploadInit(params: Api.OnlineUpdate.UploadInitParams) {
  return request<Api.OnlineUpdate.UploadInitResult>({
    url: '/systemManage/onlineUpdate/frontendUploadInit',
    method: 'post',
    data: params
  });
}

/** 分片上传（multipart：uploadId、index、file） */
export function fetchOnlineUpdateUploadChunk(params: {
  uploadId: string;
  index: number;
  file: File;
  onUploadProgress?: (event: { loaded: number; total?: number }) => void;
  signal?: AbortSignal;
}) {
  const formData = new FormData();
  formData.append('uploadId', params.uploadId);
  formData.append('index', String(params.index));
  formData.append('file', params.file);

  return request<Api.OnlineUpdate.UploadChunkResult>({
    url: '/systemManage/onlineUpdate/frontendUploadChunk',
    method: 'post',
    data: formData,
    onUploadProgress: params.onUploadProgress,
    signal: params.signal
  });
}

/** 上传完成（后端合并、校验并返回预检结果） */
export function fetchOnlineUpdateUploadComplete(uploadId: string) {
  return request<Api.OnlineUpdate.UploadCompleteResult>({
    url: '/systemManage/onlineUpdate/frontendUploadComplete',
    method: 'post',
    data: { uploadId }
  });
}

/** 发布前端（解压到 dist_releases 并原子切换软链接；进程内线程执行） */
export function fetchOnlineUpdateFrontendPublish(params: Api.OnlineUpdate.FrontendPublishParams) {
  return request<{ taskId: string }>({
    url: '/systemManage/onlineUpdate/frontendPublish',
    method: 'post',
    data: params
  });
}

/** 后端更新预检（固定命令计划 + 逐项检查 + canRun） */
export function fetchOnlineUpdateBackendPrecheck() {
  return request<Api.OnlineUpdate.BackendPrecheckResult>({
    url: '/systemManage/onlineUpdate/backendPrecheck',
    method: 'get'
  });
}

/** 执行后端更新（固定五条命令，由 oms-updater 独立单元执行） */
export function fetchOnlineUpdateBackendRun(params: {
  fetchFirst: boolean;
  keepLocalConfig: boolean;
  autoRollback: boolean;
  note?: string;
  confirmPassword: string;
}) {
  return request<{ taskId: string }>({
    url: '/systemManage/onlineUpdate/backendRun',
    method: 'post',
    data: params
  });
}

/** 回滚（前端=切换软链接；后端=reset 到任务更新前 commit） */
export function fetchOnlineUpdateRollback(params: Api.OnlineUpdate.RollbackParams) {
  return request<{ taskId: string }>({
    url: '/systemManage/onlineUpdate/rollback',
    method: 'post',
    data: params
  });
}

/** 任务历史（分页；type 不传 = 全部） */
export function fetchOnlineUpdateTaskList(params: Api.OnlineUpdate.TaskListParams) {
  return request<Api.Common.PaginatingQueryRecord<Api.OnlineUpdate.TaskListRecord>>({
    url: '/systemManage/onlineUpdate/getTaskList',
    method: 'get',
    params
  });
}

/** 任务详情（status.json 内容，含 steps 与 state） */
export function fetchOnlineUpdateTask(taskId: string) {
  return request<Api.OnlineUpdate.TaskDetail>({
    url: '/systemManage/onlineUpdate/getTask',
    method: 'get',
    params: { taskId },
    headers: { 'X-Silent-Error': '1' }
  });
}

/** 任务日志（窗口式增量拉取） */
export function fetchOnlineUpdateTaskLog(params: Api.OnlineUpdate.TaskLogParams) {
  return request<Api.OnlineUpdate.TaskLogContent | unknown[]>({
    url: '/systemManage/onlineUpdate/getTaskLog',
    method: 'get',
    params,
    headers: { 'X-Silent-Error': '1' }
  });
}
