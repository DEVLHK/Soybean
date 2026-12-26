<script setup lang="ts">
import { computed } from 'vue';
import type { RangeHolidayBadge } from '@/service/api/project-holiday';
import { WEEK_HEADER_MON } from '../shared/constants';
import { getCalendarCells } from '../shared/date';
import { getActualDutyItems, getDayAttendanceCount, isCompLeaveDay } from '../shared/duty';
import { getHolidayBadgeStyle } from '../shared/holiday-badge';

defineOptions({ name: 'DutyCalendarView' });

interface Props {
  currentMonth: string;
  serverToday: string;
  selectedDate: string | null;
  dayMap: Map<string, Api.ProjectDuty.DayItem>;
  memberMap: Map<number, Api.ProjectDuty.MemberItem>;
  shiftMap: Map<number, Api.ProjectDuty.ShiftItem>;
  filteredMemberIds: Set<number> | null;
  holidayMap?: Record<string, RangeHolidayBadge>;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  selectDate: [dutyDate: string];
}>();

const cells = computed(() => getCalendarCells(props.currentMonth));

/** 当日为调休班次（免考勤） */
function isCompLeaveDate(dateStr: string): boolean {
  return isCompLeaveDay(props.dayMap.get(dateStr), props.shiftMap);
}

function compLeaveCount(dateStr: string): number {
  return props.dayMap.get(dateStr)?.records.length ?? 0;
}

function cellItems(dateStr: string) {
  const all = getActualDutyItems(props.dayMap.get(dateStr), props.memberMap);
  if (!props.filteredMemberIds) return all;
  return all.filter(
    i =>
      props.filteredMemberIds!.has(i.employeeId) ||
      Boolean(i.origEmployeeId && props.filteredMemberIds!.has(i.origEmployeeId))
  );
}
</script>

<template>
  <div class="duty-cal-card">
    <div class="duty-cal-header">
      <div
        v-for="(w, idx) in WEEK_HEADER_MON"
        :key="w"
        class="duty-cal-header-cell"
        :class="{ 'is-weekend': idx >= 5 }"
      >
        {{ w }}
      </div>
    </div>

    <div class="duty-cal-grid">
      <div
        v-for="(cell, idx) in cells"
        :key="cell.dateStr ?? `blank-${idx}`"
        class="duty-cal-cell"
        :class="{
          'is-blank': !cell.dateStr,
          'is-weekend': cell.isWeekend && cell.dateStr !== serverToday,
          'is-today': cell.dateStr === serverToday,
          'is-selected': cell.dateStr && cell.dateStr === selectedDate && cell.dateStr !== serverToday
        }"
        @click="cell.dateStr && emit('selectDate', cell.dateStr)"
      >
        <template v-if="cell.dateStr">
          <div class="cal-cell-top">
            <span
              v-if="cell.dateStr && getHolidayBadgeStyle(holidayMap?.[cell.dateStr])"
              class="inline-block rounded-3px px-4px text-10px font-700 leading-15px"
              :style="{
                backgroundColor: getHolidayBadgeStyle(holidayMap?.[cell.dateStr])?.bg,
                color: getHolidayBadgeStyle(holidayMap?.[cell.dateStr])?.color
              }"
              :title="getHolidayBadgeStyle(holidayMap?.[cell.dateStr])?.title"
            >
              {{ getHolidayBadgeStyle(holidayMap?.[cell.dateStr])?.text }}
            </span>
            <span
              class="cal-day-num"
              :class="{
                'is-today': cell.dateStr === serverToday,
                'is-weekend': cell.isWeekend && cell.dateStr !== serverToday
              }"
            >
              {{ cell.day }}{{ cell.dateStr === serverToday ? ' · 今日' : '' }}
            </span>

            <div class="flex items-center gap-4px">
              <span
                v-if="isCompLeaveDate(cell.dateStr) && compLeaveCount(cell.dateStr) > 0"
                class="cal-count-tag is-comp-leave"
                title="调休人数（免考勤，不计入值班人数）"
              >
                调休 {{ compLeaveCount(cell.dateStr) }}人
              </span>
              <span
                v-else-if="getDayAttendanceCount(dayMap.get(cell.dateStr)).planned > 0"
                class="cal-count-tag"
                :class="{
                  'is-full':
                    getDayAttendanceCount(dayMap.get(cell.dateStr)).actual ===
                    getDayAttendanceCount(dayMap.get(cell.dateStr)).planned
                }"
              >
                {{ getDayAttendanceCount(dayMap.get(cell.dateStr)).actual }}/{{
                  getDayAttendanceCount(dayMap.get(cell.dateStr)).planned
                }}人
              </span>
              <span v-if="cell.isWeekend" class="cal-weekend-tag">周末</span>
            </div>
          </div>

          <div v-if="cellItems(cell.dateStr).length > 0" class="cal-pills">
            <span
              v-for="item in cellItems(cell.dateStr).slice(0, 3)"
              :key="item.key"
              class="cal-member-pill"
              :class="{
                'is-comp-leave': isCompLeaveDate(cell.dateStr),
                'is-confirmed': !isCompLeaveDate(cell.dateStr) && item.status === 'confirmed',
                'is-absent': !isCompLeaveDate(cell.dateStr) && item.status === 'absent',
                'is-sub-pending': !isCompLeaveDate(cell.dateStr) && item.status === 'pending' && item.isSubstitute,
                'is-pending': !isCompLeaveDate(cell.dateStr) && item.status === 'pending' && !item.isSubstitute
              }"
              :title="isCompLeaveDate(cell.dateStr) ? '调休 · 免考勤' : undefined"
            >
              <span :class="{ 'line-through': !isCompLeaveDate(cell.dateStr) && item.status === 'absent' }">
                {{ item.isSubstitute ? `${item.empName}(替)` : item.empName }}
              </span>
              <template v-if="!isCompLeaveDate(cell.dateStr)">
                <span v-if="item.status === 'confirmed'" class="cal-micro is-green">✓</span>
                <span v-else-if="item.status === 'absent'" class="cal-micro is-red">×</span>
              </template>
              <span v-else class="cal-comp-text">调休</span>
            </span>

            <span v-if="cellItems(cell.dateStr).length > 3" class="cal-more-pill">
              +{{ cellItems(cell.dateStr).length - 3 }}人
            </span>
          </div>

          <div v-else-if="!filteredMemberIds" class="cal-unscheduled">未排班 · 点击安排</div>

          <div v-if="dayMap.get(cell.dateStr)?.dayNote" class="cal-day-note">
            {{ dayMap.get(cell.dateStr)?.dayNote }}
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cal-member-pill.is-comp-leave {
  border: 1px solid #99f6e4;
  background: #f0fdfa;
  color: #0f766e;
}

.cal-comp-text {
  margin-left: 3px;
  font-size: 10px;
  opacity: 0.85;
}

.cal-count-tag.is-comp-leave {
  background: #ccfbf1;
  color: #0f766e;
}

.duty-cal-card {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  overflow: hidden;
}

.duty-cal-header {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
}

.duty-cal-header-cell {
  padding: 9px 0;
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: #4b5563;
}

.duty-cal-header-cell.is-weekend {
  color: #c27400;
}

.duty-cal-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  align-content: start;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.duty-cal-cell {
  min-height: 112px;
  padding: 8px;
  border-right: 1px solid #f0f0f4;
  border-bottom: 1px solid #f0f0f4;
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
  transition: background-color 0.12s;
}

.duty-cal-cell:nth-child(7n) {
  border-right: none;
}

.duty-cal-cell.is-blank {
  background: #fafafa;
  cursor: default;
}

.duty-cal-cell.is-weekend:not(.is-blank) {
  background: #fffdf7;
}

.duty-cal-cell.is-today {
  background: #f5f6ff;
  box-shadow: inset 0 0 0 1.5px #646cff;
}

.duty-cal-cell.is-selected {
  background: #eef2ff;
}

.duty-cal-cell:not(.is-blank):hover {
  background: #f5f6ff;
}

.cal-cell-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.cal-day-num {
  font-size: 12px;
  font-weight: 600;
  color: #374151;
}

.cal-day-num.is-today {
  color: #646cff;
  font-weight: 700;
}

.cal-day-num.is-weekend {
  color: #c27400;
}

.cal-count-tag {
  padding: 0 5px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  background: #f3f4f6;
  color: #6b7280;
}

.cal-count-tag.is-full {
  background: #dcfce7;
  color: #009957;
}

.cal-weekend-tag {
  padding: 0 4px;
  border-radius: 4px;
  font-size: 10px;
  background: #fef3c7;
  color: #c27400;
}

.cal-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.cal-member-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.4;
}

.cal-member-pill.is-confirmed {
  border: 1px solid #86efac;
  background: #ecfdf5;
  color: #009957;
}

.cal-member-pill.is-pending {
  border: 1px dashed #a5b4fc;
  background: #f5f6ff;
  color: #4f46e5;
}

.cal-member-pill.is-sub-pending {
  border: 1px dashed #f59e0b;
  background: #fffbeb;
  color: #b45309;
}

.cal-member-pill.is-absent {
  border: 1px solid #fca5a5;
  background: #fef2f2;
  color: #c21d2e;
}

.cal-micro {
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
  box-shadow: 0 0 0 1px #fff;
}

.cal-micro.is-green {
  background: #16a34a;
}

.cal-micro.is-red {
  background: #dc2626;
}

.cal-more-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 6px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 600;
  background: #f3f4f6;
  color: #4b5563;
}

.cal-unscheduled {
  margin-top: 6px;
  padding: 6px 8px;
  border: 1px dashed #fca5a5;
  background: #fef2f2;
  color: #c21d2e;
  border-radius: 6px;
  font-size: 11px;
  text-align: center;
}

.cal-day-note {
  margin-top: auto;
  font-size: 11px;
  color: #9ca3af;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
