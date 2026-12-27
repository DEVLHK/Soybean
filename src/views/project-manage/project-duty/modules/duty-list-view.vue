<script setup lang="ts">
import { computed } from 'vue';
import { NCheckbox, NPopconfirm } from 'naive-ui';
import { getMonthDays } from '../shared/date';
import {
  dayMatchesMemberFilter,
  getActualDutyItems,
  getDayAttendanceCount,
  isCompLeaveDay,
  isCompLeaveShift
} from '../shared/duty';

defineOptions({ name: 'DutyListView' });

interface Props {
  currentMonth: string;
  serverToday: string;
  dayMap: Map<string, Api.ProjectDuty.DayItem>;
  shiftMap: Map<number, Api.ProjectDuty.ShiftItem>;
  memberMap: Map<number, Api.ProjectDuty.MemberItem>;
  filteredMemberIds: Set<number> | null;
  onlyUnscheduled: boolean;
  canSchedule: boolean;
  canCheckIn: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:onlyUnscheduled': [value: boolean];
  selectDate: [dutyDate: string];
  clearDate: [dutyDate: string];
  openLightbox: [proofs: Api.ProjectDuty.ProofItem[], startIndex: number];
}>();

const rows = computed(() => {
  const days = getMonthDays(props.currentMonth);
  return days
    .map(d => {
      const day = props.dayMap.get(d.dateStr);
      const items = getActualDutyItems(day, props.memberMap);
      const counts = getDayAttendanceCount(day);
      const shift = day ? props.shiftMap.get(day.shiftId) : undefined;
      const compLeave = isCompLeaveDay(day, props.shiftMap);
      return { ...d, day, items, counts, shift, compLeave };
    })
    .filter(r => {
      if (props.onlyUnscheduled) return r.counts.planned === 0 && !r.compLeave;
      if (props.filteredMemberIds) return dayMatchesMemberFilter(r.day, props.filteredMemberIds);
      return true;
    });
});
</script>

<template>
  <div class="duty-list-card">
    <div class="duty-list-bar">
      <span class="text-13px font-600 text-#374151">共 {{ rows.length }} 条记录</span>
      <NCheckbox :checked="onlyUnscheduled" size="small" @update:checked="val => emit('update:onlyUnscheduled', val)">
        仅看未排班日期
      </NCheckbox>
    </div>

    <div class="duty-list-scroll">
      <table class="duty-list-table">
        <thead>
          <tr>
            <th class="w-145px">日期</th>
            <th class="w-80px whitespace-nowrap">类型</th>
            <th>值班人员与出勤状态</th>
            <th class="w-76px text-center">实/计</th>
            <th class="w-165px">班次</th>
            <th class="w-170px">备注</th>
            <th class="w-100px text-center whitespace-nowrap">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.dateStr" :class="{ 'is-today-row': r.dateStr === serverToday }">
            <td class="whitespace-nowrap">
              <span :class="r.dateStr === serverToday ? 'text-#646cff font-700' : 'text-#374151'">
                {{ r.dateStr }}（{{ r.weekdayFull }}）
              </span>
            </td>
            <td class="whitespace-nowrap">
              <span class="type-pill" :class="r.isWeekend ? 'is-weekend' : 'is-workday'">
                {{ r.isWeekend ? '周末' : '工作日' }}
              </span>
            </td>
            <td>
              <div v-if="r.items.length > 0" class="flex flex-wrap items-center gap-6px">
                <span v-if="r.compLeave" class="list-comp-label">调休 · 免考勤</span>
                <span
                  v-for="item in r.items"
                  :key="item.key"
                  class="list-member-pill"
                  :title="r.compLeave ? '调休 · 免考勤' : undefined"
                  :class="{
                    'is-comp-leave': r.compLeave,
                    'is-confirmed': !r.compLeave && item.status === 'confirmed',
                    'is-absent': !r.compLeave && item.status === 'absent',
                    'is-sub-pending': !r.compLeave && item.status === 'pending' && item.isSubstitute,
                    'is-pending': !r.compLeave && item.status === 'pending' && !item.isSubstitute
                  }"
                >
                  <span :class="{ 'line-through': !r.compLeave && item.status === 'absent' }">
                    {{ item.isSubstitute ? `${item.empName}（替${item.origEmpName}）` : item.empName }}
                  </span>
                  <button
                    v-if="item.proofs.length > 0"
                    type="button"
                    class="list-proof-btn"
                    @click.stop="emit('openLightbox', item.proofs, 0)"
                  >
                    图({{ item.proofs.length }})
                  </button>
                  <template v-if="!r.compLeave">
                    <span v-if="item.status === 'confirmed'" class="list-micro is-green">✓</span>
                    <span v-else-if="item.status === 'absent'" class="list-micro is-red">×</span>
                  </template>
                </span>
              </div>
              <span v-else class="text-12px text-#c21d2e">未排班</span>
            </td>
            <td class="text-center whitespace-nowrap">
              <span v-if="r.compLeave && r.items.length > 0" class="font-600 text-#0f766e">
                调休 {{ r.items.length }} 人
              </span>
              <span
                v-else-if="r.counts.planned > 0"
                class="font-600"
                :class="r.counts.actual === r.counts.planned ? 'text-#009957' : 'text-#374151'"
              >
                {{ r.counts.actual }}/{{ r.counts.planned }} 人
              </span>
              <span v-else class="text-#9ca3af">0 人</span>
            </td>
            <td class="text-12px text-#4b5563">
              <template v-if="r.shift">
                {{ r.shift.shiftName }} ({{ r.shift.startTime }}-{{ r.shift.endTime }})
                <span v-if="isCompLeaveShift(r.shift)" class="list-comp-label">免考勤</span>
              </template>
              <span v-else class="text-#9ca3af">—</span>
            </td>
            <td class="text-12px text-#6b7280">
              {{ r.day?.dayNote || '—' }}
            </td>
            <td class="text-center whitespace-nowrap">
              <div class="inline-flex items-center gap-10px">
                <button type="button" class="op-link is-primary" @click="emit('selectDate', r.dateStr)">
                  {{ (r.compLeave ? canSchedule : canSchedule || canCheckIn) ? '编辑' : '查看' }}
                </button>
                <NPopconfirm
                  v-if="canSchedule && r.counts.planned > 0"
                  positive-text="确认清空"
                  negative-text="取消"
                  @positive-click="emit('clearDate', r.dateStr)"
                >
                  <template #trigger>
                    <button type="button" class="op-link is-danger">清空</button>
                  </template>
                  确认清空 {{ r.dateStr }} 当日的全部排班与出勤凭证？
                </NPopconfirm>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.duty-list-card {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  overflow: hidden;
}

.duty-list-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid #f0f0f4;
  background: #fafafa;
}

.duty-list-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.duty-list-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 12px;
}

.duty-list-table th {
  position: sticky;
  top: 0;
  z-index: 3;
  padding: 10px 12px;
  text-align: left;
  font-weight: 600;
  color: #4b5563;
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
}

.duty-list-table td {
  padding: 10px 12px;
  border-bottom: 1px solid #f0f0f4;
  vertical-align: middle;
}

.duty-list-table tr:hover td {
  background: #fafbff;
}

.duty-list-table tr.is-today-row td {
  background: #f5f6ff;
}

.type-pill {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
}

.type-pill.is-workday {
  background: #f3f4f6;
  color: #4b5563;
}

.type-pill.is-weekend {
  background: #fef3c7;
  color: #c27400;
}

.list-member-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
}

.list-member-pill.is-confirmed {
  border: 1px solid #86efac;
  background: #ecfdf5;
  color: #009957;
}

.list-member-pill.is-pending {
  border: 1px dashed #a5b4fc;
  background: #f5f6ff;
  color: #4f46e5;
}

.list-member-pill.is-sub-pending {
  border: 1px dashed #f59e0b;
  background: #fffbeb;
  color: #b45309;
}

.list-member-pill.is-comp-leave {
  border: 1px solid #99f6e4;
  background: #f0fdfa;
  color: #0f766e;
}

.list-comp-label {
  padding: 1px 7px;
  border-radius: 999px;
  background: #ccfbf1;
  color: #0f766e;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.list-member-pill.is-absent {
  border: 1px solid #fca5a5;
  background: #fef2f2;
  color: #c21d2e;
}

.list-proof-btn {
  padding: 0 5px;
  height: 17px;
  line-height: 15px;
  font-size: 10px;
  border-radius: 999px;
  border: 1px solid #86efac;
  background: #fff;
  color: #009957;
  cursor: pointer;
}

.list-micro {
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

.list-micro.is-green {
  background: #16a34a;
}

.list-micro.is-red {
  background: #dc2626;
}

.op-link {
  border: none;
  background: transparent;
  padding: 2px 4px;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.op-link.is-primary {
  color: #646cff;
}

.op-link.is-primary:hover {
  text-decoration: underline;
}

.op-link.is-danger {
  color: #dc2626;
}

.op-link.is-danger:hover {
  text-decoration: underline;
}
</style>
