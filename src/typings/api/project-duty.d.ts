declare namespace Api {
  namespace ProjectDuty {
    /** 原排班人考勤状态 */
    type DutyStatus = 'pending' | 'confirmed' | 'absent' | 'substitute';
    /** 替班人考勤状态 */
    type SubDutyStatus = 'pending' | 'confirmed' | 'absent';
    /** 班次类型：duty=值班 comp_leave=调休（免考勤，不计入值班/加班天数） */
    type ShiftType = 'duty' | 'comp_leave';
    /** 截图凭证归属角色 */
    type ProofRole = 'self' | 'substitute';

    interface ProjectItem {
      id: number;
      projectName: string;
      memberCount: number;
    }

    interface MemberItem {
      employeeId: number;
      empName: string;
      groupName: string;
      postName: string;
      phoneMask: string;
    }

    interface ShiftItem {
      id: number;
      deptProjectId: number;
      shiftName: string;
      shortLabel: string;
      startTime: string;
      endTime: string;
      color: string;
      sort: number;
      /** 班次类型（老数据/老接口缺省按 duty） */
      shiftType?: ShiftType;
    }

    interface SaveShiftBody {
      id?: number | null;
      deptProjectId: number;
      shiftName: string;
      shortLabel?: string;
      startTime: string;
      endTime: string;
      color: string;
      sort?: number;
      shiftType?: ShiftType;
    }

    interface DeleteShiftBody {
      id: number;
      deptProjectId: number;
    }

    interface ProofItem {
      id: number;
      fileName: string;
      url: string;
      uploadedAt: string;
      fileSize?: number;
    }

    interface RecordItem {
      recordId: number;
      employeeId: number;
      status: DutyStatus;
      checkInTime: string;
      note: string;
      proofs: ProofItem[];
      substituteEmployeeId: number | null;
      subStatus: SubDutyStatus;
      subCheckInTime: string;
      subNote: string;
      subProofs: ProofItem[];
    }

    interface DayItem {
      dayId: number;
      deptProjectId: number;
      dutyDate: string;
      shiftId: number;
      dayNote: string;
      records: RecordItem[];
    }

    interface MonthRosterParams {
      deptProjectId: number;
      month?: string;
      startDate?: string;
      endDate?: string;
    }

    interface MonthRosterOutput {
      days: DayItem[];
      serverToday: string;
    }

    interface ToggleMatrixCellBody {
      deptProjectId: number;
      dutyDate: string;
      employeeId: number;
      shiftId?: number;
    }

    interface ToggleMatrixCellOutput {
      action: 'added' | 'removed';
      day: DayItem | null;
    }

    interface SaveRecordItem {
      employeeId: number;
      status: DutyStatus;
      checkInTime: string;
      note: string;
      proofIds: number[];
      substituteEmployeeId: number | null;
      subStatus: SubDutyStatus;
      subCheckInTime: string;
      subNote: string;
      subProofIds: number[];
    }

    interface SaveDayBody {
      deptProjectId: number;
      dutyDate: string;
      shiftId: number;
      dayNote: string;
      records: SaveRecordItem[];
    }

    interface ClearDayBody {
      deptProjectId: number;
      dutyDate: string;
    }

    interface CheckInBody {
      deptProjectId: number;
      dutyDate: string;
      employeeId: number;
      origEmployeeId?: number;
      proofRole: ProofRole;
      proofIds: number[];
      note: string;
    }

    interface StatItem {
      employeeId: number;
      empName: string;
      groupName: string;
      postName: string;
      plannedDays: number;
      actualDays: number;
      absentDays: number;
      substituteDays: number;
      weekendActualDays: number;
      /** 调休天数（调休班次排班天数，免考勤，不计入上述各项） */
      compLeaveDays?: number;
    }

    interface MonthStatsOutput {
      month: string;
      list: StatItem[];
    }
  }
}
