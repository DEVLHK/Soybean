<script setup lang="ts">
import { computed } from 'vue';
import type { RangeHolidayBadge } from '@/service/api/project-holiday';
import { getWeekDays } from '../shared/date';
import { getActualDutyItems, getDayAttendanceCount, isCompLeaveDay } from '../shared/duty';
import { getHolidayBadgeStyle } from '../shared/holiday-badge';

defineOptions({ name: 'DutyWeekView' });

interface Props {
  weekMonday: string;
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
  openLightbox: [proofs: Api.ProjectDuty.ProofItem[], startIndex: number];
}>();

const days = computed(() => getWeekDays(props.weekMonday));

/** 当日为调休班次（免考勤） */
function isCompLeaveDate(dateStr: string): boolean {
  return isCompLeaveDay(props.dayMap.get(dateStr), props.shiftMap);
}

function compLeaveCount(dateStr: string): number {
  return props.dayMap.get(dateStr)?.records.length ?? 0;
}

function filteredItems(dateStr: string) {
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
  <div class="duty-week-grid">
    <div
      v-for="d in days"
      :key="d.dateStr"
      class="week-col"
      :class="{
        'is-today': d.dateStr === serverToday,
        'is-selected': d.dateStr === selectedDate && d.dateStr !== serverToday
      }"
    >
      <div
        class="week-col-header"
        :class="{
          'is-today': d.dateStr === serverToday,
          'is-weekend': d.isWeekend && d.dateStr !== serverToday
        }"
      >
        <div>
          <div class="text-12px font-600">{{ d.weekdayFull }}{{ d.dateStr === serverToday ? ' · 今日' : '' }}</div>
          <div class="mt-2px flex-y-center gap-4px text-12px font-700">
            <span>{{ d.mmdd }}</span>
            <span
              v-if="getHolidayBadgeStyle(holidayMap?.[d.dateStr])"
              class="inline-block rounded-3px px-4px text-10px font-700 leading-15px"
              :style="{
                backgroundColor: getHolidayBadgeStyle(holidayMap?.[d.dateStr])?.bg,
                color: getHolidayBadgeStyle(holidayMap?.[d.dateStr])?.color
              }"
              :title="getHolidayBadgeStyle(holidayMap?.[d.dateStr])?.title"
            >
              {{ getHolidayBadgeStyle(holidayMap?.[d.dateStr])?.text }} · {{ holidayMap?.[d.dateStr]?.name }}
            </span>
          </div>
        </div>
        <span
          v-if="isCompLeaveDate(d.dateStr)"
          class="week-count-pill is-comp-leave"
          title="调休人数（免考勤，不计入值班人数）"
        >
          调休 {{ compLeaveCount(d.dateStr) }}人
        </span>
        <span v-else class="week-count-pill">
          {{ getDayAttendanceCount(dayMap.get(d.dateStr)).actual }}/{{
            getDayAttendanceCount(dayMap.get(d.dateStr)).planned
          }}人
        </span>
      </div>

      <div class="week-col-body">
        <div v-if="dayMap.get(d.dateStr)?.dayNote" class="week-day-note">
          {{ dayMap.get(d.dateStr)?.dayNote }}
        </div>

        <div
          v-for="item in filteredItems(d.dateStr)"
          :key="item.key"
          class="week-member-card"
          :class="{
            'is-comp-leave': isCompLeaveDate(d.dateStr),
            'is-confirmed': !isCompLeaveDate(d.dateStr) && item.status === 'confirmed',
            'is-absent': !isCompLeaveDate(d.dateStr) && item.status === 'absent',
            'is-sub-pending': !isCompLeaveDate(d.dateStr) && item.status === 'pending' && item.isSubstitute,
            'is-pending': !isCompLeaveDate(d.dateStr) && item.status === 'pending' && !item.isSubstitute
          }"
        >
          <template v-if="!isCompLeaveDate(d.dateStr)">
            <span v-if="item.status === 'confirmed'" class="week-micro-badge is-green">✓</span>
            <span v-else-if="item.status === 'absent'" class="week-micro-badge is-red">×</span>
          </template>

          <div class="week-card-top">
            <span
              class="week-card-name"
              :class="{ 'line-through': !isCompLeaveDate(d.dateStr) && item.status === 'absent' }"
            >
              {{ item.isSubstitute ? `${item.empName}（替${item.origEmpName}）` : item.empName }}
            </span>
            <button
              v-if="item.proofs.length > 0"
              type="button"
              class="week-proof-pill"
              @click.stop="emit('openLightbox', item.proofs, 0)"
            >
              图({{ item.proofs.length }})
            </button>
          </div>

          <div class="week-card-sub">
            {{ item.groupName }}{{ item.postName ? ` · ${item.postName}` : '' }} ·
            <template v-if="isCompLeaveDate(d.dateStr)">调休 · 免考勤</template>
            <template v-else-if="item.status === 'confirmed'">
              {{ item.isSubstitute ? '替班已出勤' : '已出勤' }} {{ item.checkInTime }}
            </template>
            <template v-else-if="item.status === 'absent'">未出勤</template>
            <template v-else>{{ item.isSubstitute ? '替班待签到' : '待确认' }}</template>
          </div>

          <div v-if="item.isSubstitute" class="week-card-orig">原排班：{{ item.origEmpName }}（已转出）</div>
        </div>

        <div v-if="filteredItems(d.dateStr).length === 0" class="week-empty-hint">未排班</div>
      </div>

      <button type="button" class="week-col-footer" @click="emit('selectDate', d.dateStr)">调整当日排班</button>
    </div>
  </div>
</template>

<style scoped>
.week-member-card.is-comp-leave {
  border: 1px solid #99f6e4;
  border-left: 3px solid #0d9488;
  background: #f0fdfa;
  color: #0f766e;
}

.week-count-pill.is-comp-leave {
  background: #ccfbf1;
  color: #0f766e;
}

.week-col-header.is-today .week-count-pill.is-comp-leave {
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
}

.duty-week-grid {
  height: 100%;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 1100px) {
  .duty-week-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .week-col {
    height: auto;
    min-height: 360px;
  }
}

.week-col {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  overflow: hidden;
}

.week-col.is-today {
  border: 1.5px solid #646cff;
}

.week-col.is-selected {
  border-color: #646cff;
}

.week-col-header {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 10px 12px;
  background: #f9fafb;
  border-bottom: 1px solid #f0f0f4;
  color: #1f2937;
}

.week-col-header.is-weekend {
  background: #fff7ed;
}

.week-col-header.is-today {
  background: #646cff;
  color: #fff;
}

.week-count-pill {
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(100, 108, 255, 0.12);
  color: #4f46e5;
  white-space: nowrap;
}

.week-col-header.is-today .week-count-pill {
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
}

.week-col-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.week-day-note {
  font-size: 11px;
  color: #6b7280;
  line-height: 1.4;
  padding: 0 2px;
}

.week-member-card {
  position: relative;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 12px;
}

.week-member-card.is-confirmed {
  border: 1px solid #86efac;
  background: #f0fdf4;
}

.week-member-card.is-pending {
  border: 1px dashed #a5b4fc;
  background: #f5f6ff;
}

.week-member-card.is-sub-pending {
  border: 1px dashed #f59e0b;
  background: #fffbeb;
}

.week-member-card.is-absent {
  border: 1px solid #fca5a5;
  background: #fef2f2;
}

.week-micro-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  width: 15px;
  height: 15px;
  border-radius: 99px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 800;
  color: #fff;
  box-shadow: 0 0 0 1.5px #fff;
}

.week-micro-badge.is-green {
  background: #16a34a;
}

.week-micro-badge.is-red {
  background: #dc2626;
}

.week-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
}

.week-card-name {
  font-weight: 600;
  font-size: 12px;
  line-height: 1.35;
}

.week-member-card.is-confirmed .week-card-name {
  color: #009957;
}

.week-member-card.is-pending .week-card-name {
  color: #4f46e5;
}

.week-member-card.is-sub-pending .week-card-name {
  color: #b45309;
}

.week-member-card.is-absent .week-card-name {
  color: #c21d2e;
}

.week-proof-pill {
  flex-shrink: 0;
  padding: 0 6px;
  height: 18px;
  line-height: 16px;
  font-size: 10px;
  border-radius: 999px;
  border: 1px solid #86efac;
  background: #fff;
  color: #009957;
  cursor: pointer;
}

.week-card-sub {
  margin-top: 3px;
  font-size: 11px;
  color: #6b7280;
  line-height: 1.3;
}

.week-card-orig {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px dashed rgba(0, 0, 0, 0.08);
  font-size: 10px;
  color: #9ca3af;
}

.week-empty-hint {
  margin: auto;
  padding: 12px;
  font-size: 12px;
  color: #d1d5db;
  text-align: center;
}

.week-col-footer {
  flex-shrink: 0;
  padding: 9px;
  text-align: center;
  font-size: 12px;
  color: #646cff;
  background: #fff;
  border: none;
  border-top: 1px solid #f0f0f4;
  cursor: pointer;
}

.week-col-footer:hover {
  background: #f5f6ff;
}
</style>
