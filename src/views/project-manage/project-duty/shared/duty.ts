import { getServiceBaseURL } from '@/utils/service';
import { PROOF_MAX_BYTES } from './constants';
import { isWeekendDate } from './date';

function proofBaseURL(): string {
  const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
  return getServiceBaseURL(import.meta.env, isHttpProxy).baseURL;
}

/** 拼接凭证静态图访问地址（与员工头像同一套 baseURL 规则） */
export function resolveProofUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^(blob:|data:|https?:)/i.test(url)) return url;
  const base = proofBaseURL();
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** 前端上传前轻量校验（格式 + 大小） */
export function validateProofFile(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const extOk = /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!/^image\/(png|jpeg|webp)$/.test(mime) && !extOk) {
    return `文件「${file.name}」格式不支持，仅支持 PNG / JPG / WEBP`;
  }
  if (file.size > PROOF_MAX_BYTES) {
    return `文件「${file.name}」超过 5MB 上限`;
  }
  return null;
}

/** 调休班次类型值（common_code DUTY_SHIFT_TYPE） */
export const COMP_LEAVE_SHIFT_TYPE = 'comp_leave';
/** 调休默认标记色 */
export const COMP_LEAVE_COLOR = '#0d9488';

export function isCompLeaveShift(shift: Api.ProjectDuty.ShiftItem | undefined | null): boolean {
  return shift?.shiftType === COMP_LEAVE_SHIFT_TYPE;
}

/** 当日班次是否为调休（班次按天存放在 day.shiftId，记录表无独立班次） */
export function isCompLeaveDay(
  day: Api.ProjectDuty.DayItem | undefined,
  shiftMap: Map<number, Api.ProjectDuty.ShiftItem>
): boolean {
  if (!day) return false;
  return isCompLeaveShift(shiftMap.get(day.shiftId));
}

/** 实际出勤条目（用于 Hero Strip、周视图、月历、排班列表） */
export interface ActualDutyDisplayItem {
  key: string;
  isSubstitute: boolean;
  /** 实际值班人ID（替班时为替班人ID，否则为原排班人ID） */
  employeeId: number;
  empName: string;
  groupName: string;
  postName: string;
  /** 原排班人ID（替班时用于 checkIn origEmployeeId 与展示） */
  origEmployeeId: number;
  origEmpName: string;
  /** 实际状态：pending | confirmed | absent */
  status: Api.ProjectDuty.SubDutyStatus;
  checkInTime: string;
  note: string;
  proofs: Api.ProjectDuty.ProofItem[];
}

export function getActualDutyItems(
  day: Api.ProjectDuty.DayItem | undefined,
  memberMap: Map<number, Api.ProjectDuty.MemberItem>
): ActualDutyDisplayItem[] {
  if (!day || !day.records.length) return [];
  const items: ActualDutyDisplayItem[] = [];
  for (const rec of day.records) {
    const origMember = memberMap.get(rec.employeeId);
    const origName = origMember?.empName ?? `成员#${rec.employeeId}`;
    if (rec.status === 'substitute' && rec.substituteEmployeeId) {
      const subMember = memberMap.get(rec.substituteEmployeeId);
      const subName = subMember?.empName ?? `成员#${rec.substituteEmployeeId}`;
      items.push({
        key: `sub-${rec.employeeId}-${rec.substituteEmployeeId}`,
        isSubstitute: true,
        employeeId: rec.substituteEmployeeId,
        empName: subName,
        groupName: subMember?.groupName ?? '未分组',
        postName: subMember?.postName ?? '',
        origEmployeeId: rec.employeeId,
        origEmpName: origName,
        status: rec.subStatus || 'pending',
        checkInTime: rec.subCheckInTime || '',
        note: rec.subNote || '',
        proofs: rec.subProofs ?? []
      });
    } else {
      items.push({
        key: `self-${rec.employeeId}`,
        isSubstitute: false,
        employeeId: rec.employeeId,
        empName: origName,
        groupName: origMember?.groupName ?? '未分组',
        postName: origMember?.postName ?? '',
        origEmployeeId: rec.employeeId,
        origEmpName: origName,
        status: rec.status === 'substitute' ? 'pending' : rec.status,
        checkInTime: rec.checkInTime || '',
        note: rec.note || '',
        proofs: rec.proofs ?? []
      });
    }
  }
  return items;
}

/** 矩阵单元格派生状态 */
export interface MatrixCellVisual {
  kind: 'empty' | 'self' | 'sub';
  label: string;
  color: string;
  status: Api.ProjectDuty.DutyStatus;
  subStatus?: Api.ProjectDuty.SubDutyStatus;
  tooltip: string;
  origEmpName?: string;
  subEmpName?: string;
  /** 当日为调休班次：实心柔色展示，不带考勤状态/角标 */
  compLeave?: boolean;
}

export function getMatrixCellVisual(
  day: Api.ProjectDuty.DayItem | undefined,
  employeeId: number,
  shiftMap: Map<number, Api.ProjectDuty.ShiftItem>,
  memberMap: Map<number, Api.ProjectDuty.MemberItem>
): MatrixCellVisual {
  if (!day) {
    return { kind: 'empty', label: '', color: '#646cff', status: 'pending', tooltip: '点击快速排班' };
  }
  const shift = shiftMap.get(day.shiftId);
  const shiftColor = shift?.color || '#646cff';
  const shiftLabel = shift?.shortLabel || shift?.shiftName?.slice(0, 1) || '值';
  const shiftName = shift?.shiftName || '值班';
  const compLeave = isCompLeaveShift(shift);

  // 1. 作为原排班人
  const selfRec = day.records.find(r => r.employeeId === employeeId);
  if (selfRec && compLeave) {
    return {
      kind: 'self',
      label: shiftLabel,
      color: shift?.color || COMP_LEAVE_COLOR,
      status: 'pending',
      compLeave: true,
      tooltip: `${shiftName} · 调休 · 免考勤（点击取消排班）`
    };
  }
  if (selfRec) {
    if (selfRec.status === 'substitute') {
      const subName = selfRec.substituteEmployeeId
        ? (memberMap.get(selfRec.substituteEmployeeId)?.empName ?? `成员#${selfRec.substituteEmployeeId}`)
        : '替班人';
      return {
        kind: 'self',
        label: shiftLabel,
        color: shiftColor,
        status: 'substitute',
        subEmpName: subName,
        tooltip: `${shiftName} · 已转出给 ${subName}`
      };
    }
    const statusText =
      selfRec.status === 'confirmed'
        ? `已出勤 ${selfRec.checkInTime || ''}`.trim()
        : selfRec.status === 'absent'
          ? '未出勤'
          : '计划/待确认';
    return {
      kind: 'self',
      label: shiftLabel,
      color: shiftColor,
      status: selfRec.status,
      tooltip: `${shiftName} · ${statusText}`
    };
  }

  // 2. 作为替班人（双轨同步）
  const subForRec = compLeave
    ? undefined
    : day.records.find(r => r.status === 'substitute' && r.substituteEmployeeId === employeeId);
  if (subForRec) {
    const origName = memberMap.get(subForRec.employeeId)?.empName ?? `成员#${subForRec.employeeId}`;
    const subStatus = subForRec.subStatus || 'pending';
    const subText =
      subStatus === 'confirmed'
        ? `替班已出勤 ${subForRec.subCheckInTime || ''}`.trim()
        : subStatus === 'absent'
          ? '替班未出勤'
          : '替班待签到';
    return {
      kind: 'sub',
      label: '替',
      color: '#d97706',
      status: 'substitute',
      subStatus,
      origEmpName: origName,
      tooltip: `替 ${origName} · ${subText}`
    };
  }

  return { kind: 'empty', label: '', color: shiftColor, status: 'pending', tooltip: '点击快速排班' };
}

/** 判断某天是否命中成员集合筛选（含集合内成员作为替班人的日期） */
export function dayMatchesMemberFilter(
  day: Api.ProjectDuty.DayItem | undefined,
  allowedIds: Set<number> | null
): boolean {
  if (!allowedIds) return true;
  if (!day) return false;
  return day.records.some(
    r =>
      allowedIds.has(r.employeeId) ||
      (r.status === 'substitute' && Boolean(r.substituteEmployeeId && allowedIds.has(r.substituteEmployeeId)))
  );
}

/** 当日实际出勤人数与计划人数 */
export function getDayAttendanceCount(day: Api.ProjectDuty.DayItem | undefined): { actual: number; planned: number } {
  if (!day || !day.records.length) return { actual: 0, planned: 0 };
  const planned = day.records.length;
  let actual = 0;
  for (const r of day.records) {
    if (r.status === 'confirmed') actual += 1;
    else if (r.status === 'substitute' && r.subStatus === 'confirmed') actual += 1;
  }
  return { actual, planned };
}

/** 本地纯函数计算月度统计（与后端 DESIGN §3.3 口径完全一致，用于实时联动与降级兜底） */
export function computeMonthStats(
  members: Api.ProjectDuty.MemberItem[],
  days: Api.ProjectDuty.DayItem[],
  monthStr?: string,
  shiftMap?: Map<number, Api.ProjectDuty.ShiftItem>
): Api.ProjectDuty.StatItem[] {
  const map = new Map<number, Api.ProjectDuty.StatItem>();
  for (const m of members) {
    map.set(m.employeeId, {
      employeeId: m.employeeId,
      empName: m.empName,
      groupName: m.groupName,
      postName: m.postName,
      plannedDays: 0,
      actualDays: 0,
      absentDays: 0,
      substituteDays: 0,
      weekendActualDays: 0,
      compLeaveDays: 0
    });
  }
  for (const day of days) {
    if (monthStr && !day.dutyDate.startsWith(monthStr)) continue;
    const weekend = isWeekendDate(day.dutyDate);
    const compLeave = isCompLeaveDay(day, shiftMap ?? new Map());
    for (const r of day.records) {
      const orig = map.get(r.employeeId);
      if (compLeave) {
        // 调休：只计原排班人的调休天数，不计入计划/实际/未出勤/替班/周末
        if (orig) orig.compLeaveDays = (orig.compLeaveDays ?? 0) + 1;
        continue;
      }
      if (orig) {
        orig.plannedDays += 1;
        if (r.status === 'confirmed') {
          orig.actualDays += 1;
          if (weekend) orig.weekendActualDays += 1;
        } else if (r.status === 'absent') {
          orig.absentDays += 1;
        }
      }
      if (r.status === 'substitute' && r.substituteEmployeeId) {
        const sub = map.get(r.substituteEmployeeId);
        if (sub) {
          if (r.subStatus === 'confirmed') {
            sub.actualDays += 1;
            sub.substituteDays += 1;
            if (weekend) sub.weekendActualDays += 1;
          } else if (r.subStatus === 'absent') {
            sub.absentDays += 1;
          }
        }
      }
    }
  }
  return members.map(m => map.get(m.employeeId)!);
}
