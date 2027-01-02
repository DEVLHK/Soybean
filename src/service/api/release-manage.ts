import { request } from '../request';

const APPLY = '/releaseApply';
const MANUAL = '/releaseManual';
const WF = '/releaseWorkflow';

/** 发版管理公共基础数据（枚举、项目、角色、用户、项目岗位） */
/** KMS Secret：按目标环境的 KMS 映射与 GitLab 仓库地址 */
export function fetchGetKmsConfig() {
  return request<Api.ReleaseManage.KmsConfig>({ url: `${APPLY}/getKmsConfig`, method: 'get' });
}

/** KMS Secret：本项目的 K8s Namespace 下拉列表 */
export function fetchGetKmsNamespaces(projectId: string, targetEnv: string, releaseId?: number | null) {
  return request<Api.ReleaseManage.KmsNamespaceList>({
    url: `${APPLY}/getKmsNamespaces`,
    method: 'post',
    data: { projectId, targetEnv, ...(releaseId ? { releaseId } : {}) }
  });
}

/** KMS Secret：快捷添加 K8s Namespace（需按钮权限 B_RELEASE_APPLY::BTN_ADD_NAMESPACE） */
export function fetchAddKmsNamespace(data: {
  projectId: string;
  namespace: string;
  targetEnv: string;
  releaseId?: number;
  cnDescription?: string;
  enDescription?: string;
}) {
  return request<Api.ReleaseManage.KmsNamespaceList & { namespace: string }>({
    url: `${APPLY}/addKmsNamespace`,
    method: 'post',
    data
  });
}

/** DB Script：本项目及全局的数据库信息下拉选项 */
export function fetchGetDbOptions(projectId: string, targetEnv: string, releaseId?: number | null) {
  return request<Api.ReleaseManage.DbOptionsOutput>({
    url: `${APPLY}/getDbOptions`,
    method: 'post',
    data: { projectId, targetEnv, ...(releaseId ? { releaseId } : {}) }
  });
}

/** DB Script：添加数据库信息下拉选项（后端按字段检查独立按钮权限） */
export function fetchAddDbOption(data: {
  projectId: string;
  targetEnv: string;
  releaseId?: number;
  type: 'DB_IP' | 'DB_NAME' | 'DB_SCHEMA' | 'DB_EXEC_USER' | 'NACOS_GROUP';
  value: string;
  cnDescription: string;
  enDescription: string;
}) {
  return request<Api.ReleaseManage.DbOptionsOutput & { value: string }>({
    url: `${APPLY}/addDbOption`,
    method: 'post',
    data
  });
}

export function fetchGetReleaseOptions() {
  return request<Api.ReleaseManage.BaseOptions>({ url: `${APPLY}/getOptions`, method: 'get' });
}

export function fetchGetReleaseList(params: Api.ReleaseManage.ReleaseListParams) {
  return request<Api.ReleaseManage.ReleaseListOutput>({ url: `${APPLY}/getList`, method: 'get', params });
}

export function fetchGetReleaseDetail(id: number) {
  return request<Api.ReleaseManage.ReleaseDetail>({ url: `${APPLY}/getDetail`, method: 'get', params: { id } });
}

export function fetchSaveRelease(data: Api.ReleaseManage.ReleaseSaveBody) {
  return request<{ id: number; reqNo: string; status: Api.ReleaseManage.ReleaseStatus }>({
    url: `${APPLY}/save`,
    method: 'post',
    data
  });
}

/** 保存当前用户本人提交的交付物（多人协作，他人交付物不受影响） */
export function fetchSaveReleaseDeliverables(data: Api.ReleaseManage.DeliverablesSaveBody) {
  return request<Api.ReleaseManage.DeliverablesSaveOutput>({
    url: `${APPLY}/saveDeliverables`,
    method: 'post',
    data
  });
}

export function fetchSubmitRelease(id: number) {
  return request<{ id: number; workflowInstanceId: number; status: string }>({
    url: `${APPLY}/submit`,
    method: 'post',
    data: { id }
  });
}

export function fetchApproveRelease(data: { id: number; action: 'approve' | 'reject'; comment: string }) {
  return request<{ id: number; status: Api.ReleaseManage.ReleaseStatus }>({
    url: `${APPLY}/approve`,
    method: 'post',
    data
  });
}

export function fetchUpdateDeliverableExec(data: { itemId: number; execStatus?: string; done?: boolean }) {
  return request<{
    item: Api.ReleaseManage.Deliverable;
    progress: Api.ReleaseManage.Progress;
    releaseStatus: Api.ReleaseManage.ReleaseStatus;
    autoReleased: boolean;
  }>({
    url: `${APPLY}/updateDeliverableExec`,
    method: 'post',
    data
  });
}

export function fetchMarkReleased(id: number) {
  return request<{ id: number; status: string }>({ url: `${APPLY}/markReleased`, method: 'post', data: { id } });
}

/** 开始发版：已通过 -> 发版中 */
export function fetchStartRelease(id: number) {
  return request<{ id: number; status: Api.ReleaseManage.ReleaseStatus }>({
    url: `${APPLY}/startRelease`,
    method: 'post',
    data: { id }
  });
}

/** 发版驳回：已通过 / 发版中 -> 未提交（驳回原因必填，追加记录到备注） */
export function fetchRejectRelease(data: { id: number; reason: string }) {
  return request<{ id: number; status: Api.ReleaseManage.ReleaseStatus }>({
    url: `${APPLY}/rejectRelease`,
    method: 'post',
    data
  });
}

/** 取消发版：已通过 / 发版中 -> 已取消（取消原因选填） */
export function fetchCancelRelease(data: { id: number; reason?: string }) {
  return request<{ id: number; status: Api.ReleaseManage.ReleaseStatus }>({
    url: `${APPLY}/cancelRelease`,
    method: 'post',
    data
  });
}

/** 保存 / 修改共享给银行的资源包地址（仅已通过 / 发版中 / 已发版） */
export function fetchSavePackageShareLink(id: number, packageShareLink: string) {
  return request<{ id: number; packageShareLink: string }>({
    url: `${APPLY}/savePackageShareLink`,
    method: 'post',
    data: { id, packageShareLink }
  });
}

export function fetchDeleteRelease(id: number) {
  return request<{ deletedId: number }>({ url: `${APPLY}/delete`, method: 'post', data: { id } });
}

/** 上传交付物附件（DB Script / Nacos Config / Report Template） */
export function fetchUploadDeliverableFile(params: {
  projectId: string;
  deliverableType: string;
  fileRole: Api.ReleaseManage.DeliverableFileRole;
  file: File;
}) {
  const formData = new FormData();
  formData.append('projectId', params.projectId);
  formData.append('deliverableType', params.deliverableType);
  formData.append('fileRole', params.fileRole);
  formData.append('file', params.file, params.file.name);
  return request<Api.ReleaseManage.DeliverableFileRef & { uploadedAt: string }>({
    url: `${APPLY}/uploadDeliverableFile`,
    method: 'post',
    data: formData
  });
}

/** 删除尚未绑定发版申请的临时交付物附件 */
export function fetchDeleteDeliverableFile(fileId: number) {
  return request<{ deletedId: number }>({
    url: `${APPLY}/deleteDeliverableFile`,
    method: 'post',
    data: { fileId }
  });
}

/** 下载单个交付物附件 */
export function fetchDownloadDeliverableFile(fileId: number) {
  return request<Blob, 'blob'>({
    url: `${APPLY}/downloadDeliverableFile`,
    method: 'post',
    data: { fileId },
    responseType: 'blob'
  });
}

/** 打包下载发版申请下的全部交付物附件（.zip） */
export function fetchDownloadReleaseFilesZip(id: number) {
  return request<Blob, 'blob'>({
    url: `${APPLY}/downloadReleaseFilesZip`,
    method: 'post',
    data: { id },
    responseType: 'blob'
  });
}

/** 下载已通过审批的发版申请的发版资源包（发版 Excel + Resources，.zip） */
export function fetchDownloadReleasePackage(id: number) {
  return request<Blob, 'blob'>({
    url: `${APPLY}/downloadPackage`,
    method: 'post',
    data: { id },
    responseType: 'blob'
  });
}

export function fetchGetReleaseManuals(params: Api.ReleaseManage.ManualListParams) {
  return request<{ list: Api.ReleaseManage.ManualSummary[] }>({ url: `${MANUAL}/getList`, method: 'get', params });
}

export function fetchGetReleaseManualDetail(id: number) {
  return request<Api.ReleaseManage.ManualDetail>({ url: `${MANUAL}/getDetail`, method: 'get', params: { id } });
}

export function fetchSaveReleaseManual(data: Api.ReleaseManage.ManualSaveBody) {
  return request<{ id: number }>({ url: `${MANUAL}/save`, method: 'post', data });
}

export function fetchPublishReleaseManual(data: { id: number; contentMd?: string; changeLog: string }) {
  return request<{ id: number; version: string }>({ url: `${MANUAL}/publish`, method: 'post', data });
}

export function fetchGetReleaseManualVersions(id: number) {
  return request<{ list: Api.ReleaseManage.ManualVersion[] }>({
    url: `${MANUAL}/getVersions`,
    method: 'get',
    params: { id }
  });
}

export function fetchGetReleaseManualVersion(versionId: number) {
  return request<Api.ReleaseManage.ManualVersion>({
    url: `${MANUAL}/getVersion`,
    method: 'get',
    params: { versionId }
  });
}

export function fetchRestoreReleaseManualVersion(versionId: number) {
  return request<{ id: number; restoredFrom: string }>({
    url: `${MANUAL}/restoreVersion`,
    method: 'post',
    data: { versionId }
  });
}

/** 分享已发布的操作手册：必须重新填写共享链接，成功后状态变为已分享 */
export function fetchShareReleaseManual(data: { id: number; shareLink: string }) {
  return request<{ id: number; status: 'shared'; shareLink: string }>({
    url: `${MANUAL}/share`,
    method: 'post',
    data
  });
}

/** 删除操作手册（含全部历史版本）；已被发版申请单引用时后端拒绝 */
export function fetchDeleteReleaseManual(id: number) {
  return request<{ deletedId: number; deletedVersions: number }>({
    url: `${MANUAL}/delete`,
    method: 'post',
    data: { id }
  });
}

/** 批量导出操作手册 PDF：返回 zip 二进制流（内含每本手册一个 PDF），失败时返回 JSON 信封 */
export function fetchBatchExportReleaseManualPdf(ids: number[]) {
  return request<Blob, 'blob'>({
    url: `${MANUAL}/batchExportPdf`,
    method: 'post',
    data: { ids },
    responseType: 'blob'
  });
}

export function fetchGetReleaseWorkflows(params?: { projectId?: string; keyword?: string }) {
  return request<{ list: Api.ReleaseManage.WfTemplate[] }>({ url: `${WF}/getList`, method: 'get', params });
}

export function fetchGetReleaseWorkflowDetail(id: number) {
  return request<Api.ReleaseManage.WfTemplate>({ url: `${WF}/getDetail`, method: 'get', params: { id } });
}

export function fetchSaveReleaseWorkflow(data: Api.ReleaseManage.WfSaveBody) {
  return request<{ id: number; version: number }>({ url: `${WF}/save`, method: 'post', data });
}

export function fetchToggleReleaseWorkflow(data: { id: number; status: Api.ReleaseManage.TemplateStatus }) {
  return request<{ id: number; status: string }>({ url: `${WF}/toggleStatus`, method: 'post', data });
}

export function fetchDeleteReleaseWorkflow(id: number) {
  return request<{ deletedId: number }>({ url: `${WF}/delete`, method: 'post', data: { id } });
}
