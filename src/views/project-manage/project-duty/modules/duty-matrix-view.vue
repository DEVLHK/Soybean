<script setup lang="ts">
import { computed } from 'vue';
import type { RangeHolidayBadge } from '@/service/api/project-holiday';
import { getDateRangeDays, getMonthDays } from '../shared/date';
import { getMatrixCellVisual, isCompLeaveDay } from '../shared/duty';
import { getHolidayBadgeStyle } from '../shared/holiday-badge';

defineOptions({ name: 'DutyMatrixView' });

interface Props {
  currentMonth: string;
  rangeMode: 'rolling' | 'month';
  startDate: string;
  serverToday: string;
  selectedDate: string | null;
  members: Api.ProjectDuty.MemberItem[];
  shifts: Api.ProjectDuty.ShiftItem[];
  activeShiftId: number | null;
  dayMap: Map<string, Api.ProjectDuty.DayItem>;
  shiftMap: Map<number, Api.ProjectDuty.ShiftItem>;
  memberMap: Map<number, Api.ProjectDuty.MemberItem>;
  statsMap: Map<number, Api.ProjectDuty.StatItem>;
  filteredMemberIds: Set<number> | null;
  canSchedule: boolean;
  holidayMap?: Record<string, RangeHolidayBadge>;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:activeShiftId': [shiftId: number];
  toggleCell: [dutyDate: string, employeeId: number];
  selectDate: [dutyDate: string];
}>();

const activeShiftName = computed(
  () => props.shifts.find(s => s.id === props.activeShiftId)?.shiftName ?? props.shifts[0]?.shiftName ?? '默认班次'
);

const monthDays = computed(() =>
  props.rangeMode === 'rolling' ? getDateRangeDays(props.startDate, 30) : getMonthDays(props.currentMonth)
);

const visibleMembers = computed(() => {
  if (!props.filteredMemberIds) return props.members;
  return props.members.filter(m => props.filteredMemberIds!.has(m.employeeId));
});

/** 当日为调休班次（免考勤，不计入值班在岗人数） */
function isCompLeaveDate(dateStr: string): boolean {
  return isCompLeaveDay(props.dayMap.get(dateStr), props.shiftMap);
}

/** 当日值班人数：只统计非调休班次的排班人数 */
function dayCount(dateStr: string): number {
  if (isCompLeaveDate(dateStr)) return 0;
  return props.dayMap.get(dateStr)?.records.length ?? 0;
}

/** 当日调休人数 */
function compLeaveCount(dateStr: string): number {
  if (!isCompLeaveDate(dateStr)) return 0;
  return props.dayMap.get(dateStr)?.records.length ?? 0;
}

function summaryTitle(empId: number): string {
  const s = props.statsMap.get(empId);
  return `实际出勤 ${s?.actualDays ?? 0} / 计划 ${s?.plannedDays ?? 0} 天；调休 ${s?.compLeaveDays ?? 0} 天（免考勤，不计入实/计）`;
}

type DayTone = 'legal' | 'festival' | 'makeup' | 'weekend' | 'workday';

function getDayTone(dateStr: string, isWeekend: boolean): DayTone {
  const h = props.holidayMap?.[dateStr];
  if (h) {
    if (h.holidayType === 'makeup' || h.iconType === 'work') return 'makeup';
    if (h.holidayType === 'festival' || h.iconType === 'festival') return 'festival';
    return 'legal';
  }
  return isWeekend ? 'weekend' : 'workday';
}

function onCellClick(dateStr: string, empId: number) {
  const vis = getMatrixCellVisual(props.dayMap.get(dateStr), empId, props.shiftMap, props.memberMap);
  // 调休免考勤：有排班权限时直接 toggle 取消；无权限时打开日期抽屉查看
  if (vis.compLeave) {
    if (!props.canSchedule || vis.kind !== 'self') {
      emit('selectDate', dateStr);
      return;
    }
    emit('toggleCell', dateStr, empId);
    return;
  }
  if (vis.kind === 'sub' || (vis.kind === 'self' && vis.status !== 'pending')) {
    emit('selectDate', dateStr);
    return;
  }
  if (!props.canSchedule) {
    emit('selectDate', dateStr);
    return;
  }
  emit('toggleCell', dateStr, empId);
}
</script>

<template>
  <div class="duty-matrix-card">
    <div class="duty-matrix-legend">
      <span class="text-12px text-#6b7280">
        快速排班：点击右侧班次切换（当前：
        <strong class="text-#374151">{{ activeShiftName }}</strong>
        ），再点交叉格部署；点日期表头打开考勤抽屉。
      </span>

      <div class="duty-legend-items">
        <button
          v-for="s in shifts"
          :key="s.id"
          type="button"
          class="legend-chip legend-shift-btn"
          :class="{ 'is-active': s.id === activeShiftId }"
          :style="
            s.id === activeShiftId
              ? { borderColor: s.color, backgroundColor: `${s.color}16`, color: s.color }
              : undefined
          "
          :title="`点击选择「${s.shiftName}」(${s.startTime}-${s.endTime}) 进行快速排班`"
          @click="emit('update:activeShiftId', s.id)"
        >
          <span class="legend-shift-box" :style="{ backgroundColor: s.color }">{{ s.shortLabel }}</span>
          <span>{{ s.shiftName }}</span>
          <span v-if="s.shiftType === 'comp_leave'" class="legend-comp-tag">免考勤</span>
        </button>

        <span class="legend-divider">|</span>

        <div class="legend-chip">
          <span
            class="duty-cell-badge is-solid"
            style="background: #646cff; width: 18px; height: 18px; font-size: 10px"
          >
            值
            <span class="micro-badge is-green">✓</span>
          </span>
          <span>已出勤</span>
        </div>
        <div class="legend-chip">
          <span
            class="duty-cell-badge is-dashed"
            style="border-color: #646cff; color: #646cff; width: 18px; height: 18px; font-size: 10px"
          >
            值
          </span>
          <span>计划/待确认</span>
        </div>
        <div class="legend-chip">
          <span class="duty-cell-badge is-absent" style="width: 18px; height: 18px; font-size: 10px">
            值
            <span class="micro-badge is-red">×</span>
          </span>
          <span>未出勤</span>
        </div>
        <div class="legend-chip">
          <span class="duty-cell-badge is-transferred" style="width: 18px; height: 18px; font-size: 10px">
            值
            <span class="micro-badge is-gray">转</span>
          </span>
          <span>已转出(被替)</span>
        </div>
        <div class="legend-chip">
          <span
            class="duty-cell-badge is-solid"
            style="background: #d97706; width: 18px; height: 18px; font-size: 10px"
          >
            替
            <span class="micro-badge is-green">✓</span>
          </span>
          <span>替班已出勤</span>
        </div>
        <div class="legend-chip" title="调休班次免考勤，不计入值班/加班天数，统计单列调休天数">
          <span
            class="duty-cell-badge is-comp-leave"
            style="background: #0d9488; width: 18px; height: 18px; font-size: 10px"
          >
            调
          </span>
          <span>调休 · 免考勤</span>
        </div>
      </div>
    </div>

    <div class="duty-matrix-scroll">
      <table class="duty-matrix-table">
        <thead>
          <tr>
            <th class="col-sticky-left">成员 / 分组·岗位</th>
            <th
              v-for="(d, idx) in monthDays"
              :key="d.dateStr"
              class="col-day-header"
              :class="{
                'is-weekend': getDayTone(d.dateStr, d.isWeekend) === 'weekend' && d.dateStr !== serverToday,
                'is-holiday-legal': getDayTone(d.dateStr, d.isWeekend) === 'legal' && d.dateStr !== serverToday,
                'is-holiday-festival': getDayTone(d.dateStr, d.isWeekend) === 'festival' && d.dateStr !== serverToday,
                'is-holiday-makeup': getDayTone(d.dateStr, d.isWeekend) === 'makeup' && d.dateStr !== serverToday,
                'is-today': d.dateStr === serverToday,
                'is-selected': d.dateStr === selectedDate && d.dateStr !== serverToday
              }"
              title="点击打开当日排班与出勤核销"
              @click="emit('selectDate', d.dateStr)"
            >
              <div class="day-num">
                {{ rangeMode === 'rolling' && (idx === 0 || d.day === 1) ? `${d.month}/${d.day}` : d.day }}
              </div>
              <div class="day-wd">{{ d.weekdayShort }}</div>
              <div v-if="getHolidayBadgeStyle(holidayMap?.[d.dateStr])" class="mt-2px flex justify-center">
                <span
                  class="inline-block rounded-3px px-3px text-9px font-700 leading-13px"
                  :style="{
                    backgroundColor: getHolidayBadgeStyle(holidayMap?.[d.dateStr])?.bg,
                    color: getHolidayBadgeStyle(holidayMap?.[d.dateStr])?.color
                  }"
                  :title="getHolidayBadgeStyle(holidayMap?.[d.dateStr])?.title"
                >
                  {{ getHolidayBadgeStyle(holidayMap?.[d.dateStr])?.text }}
                </span>
              </div>
            </th>
            <th class="col-summary">实/计</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="m in visibleMembers" :key="m.employeeId">
            <td class="col-sticky-left member-cell">
              <div class="member-name">{{ m.empName }}</div>
              <div class="member-group" :title="`${m.groupName}${m.postName ? ` · ${m.postName}` : ''}`">
                {{ m.groupName }}{{ m.postName ? ` · ${m.postName}` : '' }}
              </div>
            </td>

            <td
              v-for="d in monthDays"
              :key="d.dateStr"
              class="col-day-cell"
              :class="{
                'is-weekend': getDayTone(d.dateStr, d.isWeekend) === 'weekend' && d.dateStr !== serverToday,
                'is-holiday-legal': getDayTone(d.dateStr, d.isWeekend) === 'legal' && d.dateStr !== serverToday,
                'is-holiday-festival': getDayTone(d.dateStr, d.isWeekend) === 'festival' && d.dateStr !== serverToday,
                'is-holiday-makeup': getDayTone(d.dateStr, d.isWeekend) === 'makeup' && d.dateStr !== serverToday,
                'is-today': d.dateStr === serverToday,
                'is-selected': d.dateStr === selectedDate
              }"
              :title="getMatrixCellVisual(dayMap.get(d.dateStr), m.employeeId, shiftMap, memberMap).tooltip"
              @click="onCellClick(d.dateStr, m.employeeId)"
            >
              <template
                v-for="vis in [getMatrixCellVisual(dayMap.get(d.dateStr), m.employeeId, shiftMap, memberMap)]"
                :key="vis.kind + vis.status + d.dateStr"
              >
                <span v-if="vis.kind === 'empty'" class="empty-dot">·</span>

                <!-- 调休：实心柔色，不带待确认虚线与 ✓/× 角标 -->
                <span
                  v-else-if="vis.compLeave"
                  class="duty-cell-badge is-comp-leave"
                  :style="{ backgroundColor: vis.color }"
                >
                  {{ vis.label }}
                </span>

                <!-- 原排班人 -->
                <span
                  v-else-if="vis.kind === 'self' && vis.status === 'confirmed'"
                  class="duty-cell-badge is-solid"
                  :style="{ backgroundColor: vis.color }"
                >
                  {{ vis.label }}
                  <span class="micro-badge is-green">✓</span>
                </span>
                <span
                  v-else-if="vis.kind === 'self' && vis.status === 'pending'"
                  class="duty-cell-badge is-dashed"
                  :style="{ borderColor: vis.color, color: vis.color, backgroundColor: `${vis.color}12` }"
                >
                  {{ vis.label }}
                </span>
                <span v-else-if="vis.kind === 'self' && vis.status === 'absent'" class="duty-cell-badge is-absent">
                  <span class="line-through">{{ vis.label }}</span>
                  <span class="micro-badge is-red">×</span>
                </span>
                <span
                  v-else-if="vis.kind === 'self' && vis.status === 'substitute'"
                  class="duty-cell-badge is-transferred"
                >
                  {{ vis.label }}
                  <span class="micro-badge is-gray">转</span>
                </span>

                <!-- 替班人双轨 -->
                <span
                  v-else-if="vis.kind === 'sub' && vis.subStatus === 'confirmed'"
                  class="duty-cell-badge is-solid"
                  style="background-color: #d97706"
                >
                  替
                  <span class="micro-badge is-green">✓</span>
                </span>
                <span v-else-if="vis.kind === 'sub' && vis.subStatus === 'absent'" class="duty-cell-badge is-absent">
                  <span class="line-through">替</span>
                  <span class="micro-badge is-red">×</span>
                </span>
                <span v-else-if="vis.kind === 'sub'" class="duty-cell-badge is-sub-pending">替</span>
              </template>
            </td>

            <td class="col-summary" :title="summaryTitle(m.employeeId)">
              <span class="text-#009957 font-700">{{ statsMap.get(m.employeeId)?.actualDays ?? 0 }}</span>
              <span class="text-#9ca3af">/{{ statsMap.get(m.employeeId)?.plannedDays ?? 0 }}</span>
            </td>
          </tr>

          <tr v-if="visibleMembers.length === 0">
            <td :colspan="monthDays.length + 2" class="py-32px text-center text-13px text-#9ca3af">
              当前项目暂无可值班成员
            </td>
          </tr>
        </tbody>

        <tfoot>
          <tr class="summary-footer-row">
            <td class="col-sticky-left font-600 text-#4b5563">当日值班人数</td>
            <td
              v-for="d in monthDays"
              :key="d.dateStr"
              class="footer-count-cell"
              :class="{
                'is-zero': dayCount(d.dateStr) === 0 && !isCompLeaveDate(d.dateStr),
                'is-comp-leave': isCompLeaveDate(d.dateStr),
                'is-high': dayCount(d.dateStr) >= 5,
                'is-today': d.dateStr === serverToday
              }"
              :title="
                isCompLeaveDate(d.dateStr)
                  ? `调休 ${compLeaveCount(d.dateStr)} 人（免考勤，不计入值班人数）`
                  : undefined
              "
              @click="emit('selectDate', d.dateStr)"
            >
              <template v-if="isCompLeaveDate(d.dateStr)">调{{ compLeaveCount(d.dateStr) }}</template>
              <template v-else>{{ dayCount(d.dateStr) }}</template>
            </td>
            <td class="col-summary text-11px text-#9ca3af">人/日</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>

<style scoped>
.duty-matrix-card {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  overflow: hidden;
  min-width: 0;
}

.duty-matrix-legend {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 14px;
  border-bottom: 1px solid #f0f0f4;
  background: #fafafa;
}

.duty-legend-items {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: #4b5563;
}

.legend-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.legend-shift-btn {
  padding: 2px 8px 2px 4px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: #fff;
  color: #4b5563;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.15s;
}

.legend-shift-btn:hover {
  border-color: #cbd5e1;
  background: #f8fafc;
}

.legend-shift-btn.is-active {
  font-weight: 600;
  box-shadow: 0 0 0 1px currentColor;
}

.legend-shift-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 4px;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
}

.legend-divider {
  color: #d1d5db;
}

.duty-matrix-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  width: 100%;
}

.duty-matrix-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
  font-size: 12px;
}

.duty-matrix-table thead th {
  position: sticky;
  top: 0;
  z-index: 4;
}

.duty-matrix-table tfoot td {
  position: sticky;
  bottom: 0;
  z-index: 4;
  box-shadow: inset 0 1px 0 #e5e7eb;
}

.col-sticky-left {
  position: sticky;
  left: 0;
  z-index: 3;
  width: 164px;
  min-width: 164px;
  padding: 8px 12px;
  text-align: left;
  background: #fff;
  border-right: 1px solid #e5e7eb;
  border-bottom: 1px solid #f0f0f4;
}

thead .col-sticky-left {
  top: 0;
  z-index: 6;
  background: #f9fafb;
  font-weight: 600;
  color: #4b5563;
  border-bottom: 1px solid #e5e7eb;
}

tfoot .col-sticky-left {
  bottom: 0;
  z-index: 6;
}

.col-day-header {
  width: 34px;
  min-width: 32px;
  padding: 6px 2px;
  text-align: center;
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
  border-right: 1px solid #f3f4f6;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.15s;
}

.col-day-header:hover:not(.is-today) {
  background: #eef2ff;
}

.col-day-header.is-weekend {
  background: #fffbeb;
  color: #c27400;
}

.col-day-header.is-holiday-legal {
  background: #fef2f2;
  color: #dc2626;
}

.col-day-header.is-holiday-festival {
  background: #f5f3ff;
  color: #6d28d9;
}

.col-day-header.is-holiday-makeup {
  background: #f8fafc;
  color: #334155;
}

.col-day-header.is-today {
  background: #646cff;
  color: #fff;
}

.col-day-header.is-selected {
  background: #e0e7ff;
  color: #4f46e5;
}

.day-num {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
}

.day-wd {
  font-size: 10px;
  opacity: 0.85;
  line-height: 1.2;
}

.col-summary {
  width: 58px;
  min-width: 58px;
  text-align: center;
  border-left: 1px solid #e5e7eb;
  border-bottom: 1px solid #f0f0f4;
  background: #fff;
}

thead .col-summary {
  top: 0;
  z-index: 5;
  background: #f9fafb;
  font-weight: 600;
  color: #4b5563;
  border-bottom: 1px solid #e5e7eb;
}

.member-cell {
  vertical-align: middle;
}

.member-name {
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
  line-height: 1.3;
}

.member-group {
  font-size: 11px;
  color: #9ca3af;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.col-day-cell {
  height: 46px;
  padding: 2px;
  text-align: center;
  vertical-align: middle;
  border-right: 1px solid #f3f4f6;
  border-bottom: 1px solid #f0f0f4;
  cursor: pointer;
  transition: background-color 0.12s;
}

.col-day-cell:hover {
  background: #f0f2ff !important;
}

.col-day-cell.is-weekend {
  background: #fffdf5;
}

.col-day-cell.is-holiday-legal {
  background: #fff1f2;
}

.col-day-cell.is-holiday-festival {
  background: #f8f5ff;
}

.col-day-cell.is-holiday-makeup {
  background: #ffffff;
}

.col-day-cell.is-today {
  background: #f5f6ff;
}

.col-day-cell.is-selected {
  background: #eef2ff;
}

.empty-dot {
  color: #e5e7eb;
  font-size: 12px;
}

.duty-cell-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}

.duty-cell-badge.is-solid {
  color: #fff;
}

.duty-cell-badge.is-dashed {
  border: 1.5px dashed #646cff;
}

.duty-cell-badge.is-absent {
  border: 1.5px solid #dc2626;
  background: #fef2f2;
  color: #dc2626;
}

.duty-cell-badge.is-transferred {
  border: 1.5px dashed #94a3b8;
  background: #f1f5f9;
  color: #64748b;
}

.duty-cell-badge.is-sub-pending {
  border: 1.5px dashed #d97706;
  background: #fffbeb;
  color: #d97706;
}

.duty-cell-badge.is-comp-leave {
  color: #fff;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.35);
}

.legend-comp-tag {
  padding: 0 5px;
  border-radius: 999px;
  background: #ccfbf1;
  color: #0f766e;
  font-size: 10px;
  font-weight: 600;
}

.footer-count-cell.is-comp-leave {
  background: #f0fdfa;
  color: #0f766e;
}

.micro-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 11px;
  height: 11px;
  border-radius: 99px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 8px;
  font-weight: 800;
  color: #fff;
  line-height: 1;
  box-shadow: 0 0 0 1px #fff;
}

.micro-badge.is-green {
  background: #16a34a;
}

.micro-badge.is-red {
  background: #dc2626;
}

.micro-badge.is-gray {
  background: #64748b;
}

.summary-footer-row td {
  height: 36px;
  background: #fafafa;
  border-top: 1px solid #e5e7eb;
}

.summary-footer-row .col-sticky-left {
  background: #fafafa;
}

.footer-count-cell {
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: #374151;
  border-right: 1px solid #f3f4f6;
  cursor: pointer;
}

.footer-count-cell.is-zero {
  background: #fee2e2;
  color: #c21d2e;
}

.footer-count-cell.is-high {
  background: #e0e7ff;
  color: #4f46e5;
}

.footer-count-cell.is-today {
  background: #e0e7ff;
  color: #4f46e5;
}
</style>
