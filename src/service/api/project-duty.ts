import { request } from '../request';

const PREFIX = '/projectDuty';

/** 获取可值班项目列表 */
export async function fetchGetDutyProjects() {
  const { data, error } = await request<{ list: Api.ProjectDuty.ProjectItem[] }>({
    url: `${PREFIX}/getProjects`,
    method: 'get'
  });
  return { data: data?.list ?? [], error };
}

/** 获取项目可值班成员列表 */
export async function fetchGetDutyMembers(deptProjectId: number) {
  const { data, error } = await request<{ list: Api.ProjectDuty.MemberItem[] }>({
    url: `${PREFIX}/getMembers`,
    method: 'get',
    params: { deptProjectId }
  });
  return { data: data?.list ?? [], error };
}

/** 获取项目班次配置列表（首次自动初始化默认 3 班次） */
export async function fetchGetDutyShifts(deptProjectId: number) {
  const { data, error } = await request<{ list: Api.ProjectDuty.ShiftItem[] }>({
    url: `${PREFIX}/getShifts`,
    method: 'get',
    params: { deptProjectId }
  });
  return { data: data?.list ?? [], error };
}

/** 新增或编辑班次 */
export function fetchSaveDutyShift(data: Api.ProjectDuty.SaveShiftBody) {
  return request<{ shift: Api.ProjectDuty.ShiftItem }>({
    url: `${PREFIX}/saveShift`,
    method: 'post',
    data
  });
}

/** 删除（停用）班次 */
export function fetchDeleteDutyShift(data: Api.ProjectDuty.DeleteShiftBody) {
  return request<{ deletedId: number }>({
    url: `${PREFIX}/deleteShift`,
    method: 'post',
    data
  });
}

/** 获取月度或自定义日期区间的排班与双轨考勤明细 */
export function fetchGetDutyMonthRoster(params: Api.ProjectDuty.MonthRosterParams) {
  return request<Api.ProjectDuty.MonthRosterOutput>({
    url: `${PREFIX}/getMonthRoster`,
    method: 'get',
    params
  });
}

/** 矩阵交叉格快速排班/取消排班 */
export function fetchToggleDutyMatrixCell(data: Api.ProjectDuty.ToggleMatrixCellBody) {
  return request<Api.ProjectDuty.ToggleMatrixCellOutput>({
    url: `${PREFIX}/toggleMatrixCell`,
    method: 'post',
    data
  });
}

/** 保存单日排班与双轨考勤核销（全量覆盖当日） */
export function fetchSaveDutyDay(data: Api.ProjectDuty.SaveDayBody) {
  return request<{ day: Api.ProjectDuty.DayItem | null }>({
    url: `${PREFIX}/saveDay`,
    method: 'post',
    data
  });
}

/** 清空单日排班与凭证 */
export function fetchClearDutyDay(data: Api.ProjectDuty.ClearDayBody) {
  return request<{ cleared: boolean }>({
    url: `${PREFIX}/clearDay`,
    method: 'post',
    data
  });
}

/** 上传值班出勤截图凭证（multipart/form-data） */
export function fetchUploadDutyProof(params: {
  deptProjectId: number;
  dutyDate: string;
  employeeId: number;
  proofRole: Api.ProjectDuty.ProofRole;
  file: File;
}) {
  const formData = new FormData();
  formData.append('deptProjectId', String(params.deptProjectId));
  formData.append('dutyDate', params.dutyDate);
  formData.append('employeeId', String(params.employeeId));
  formData.append('proofRole', params.proofRole);
  formData.append('file', params.file, params.file.name);

  return request<{ proof: Api.ProjectDuty.ProofItem }>({
    url: `${PREFIX}/uploadProof`,
    method: 'post',
    data: formData
  });
}

/** 删除未绑定的预上传凭证 */
export function fetchDeleteDutyProof(id: number) {
  return request<{ deletedId: number }>({
    url: `${PREFIX}/deleteProof`,
    method: 'post',
    data: { id }
  });
}

/** 今日签到/替班签到快捷提交 */
export function fetchCheckInDuty(data: Api.ProjectDuty.CheckInBody) {
  return request<{ day: Api.ProjectDuty.DayItem }>({
    url: `${PREFIX}/checkIn`,
    method: 'post',
    data
  });
}

/** 获取月度计划与实际出勤统计 */
export function fetchGetDutyMonthStats(params: { deptProjectId: number; month: string }) {
  return request<Api.ProjectDuty.MonthStatsOutput>({
    url: `${PREFIX}/getMonthStats`,
    method: 'get',
    params
  });
}
