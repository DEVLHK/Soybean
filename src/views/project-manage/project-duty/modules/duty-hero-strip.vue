<script setup lang="ts">
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import { getWeekdayFull } from '../shared/date';
import { getActualDutyItems, getDayAttendanceCount, isCompLeaveDay } from '../shared/duty';
import type { ActualDutyDisplayItem } from '../shared/duty';

defineOptions({ name: 'DutyHeroStrip' });

interface Props {
  serverToday: string;
  todayDay: Api.ProjectDuty.DayItem | undefined;
  shiftMap: Map<number, Api.ProjectDuty.ShiftItem>;
  memberMap: Map<number, Api.ProjectDuty.MemberItem>;
  unscheduledCount: number;
  canSchedule: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  openCheckIn: [item: ActualDutyDisplayItem];
  openLightbox: [proofs: Api.ProjectDuty.ProofItem[], startIndex: number];
  viewUnscheduled: [];
  editToday: [];
}>();

const weekdayText = computed(() => (props.serverToday ? getWeekdayFull(props.serverToday) : ''));
const shift = computed(() => (props.todayDay ? props.shiftMap.get(props.todayDay.shiftId) : undefined));
const counts = computed(() => getDayAttendanceCount(props.todayDay));
const items = computed(() => getActualDutyItems(props.todayDay, props.memberMap));
/** 今日为调休班次：免考勤，不计入计划/签到人数 */
const isCompLeaveToday = computed(() => isCompLeaveDay(props.todayDay, props.shiftMap));
</script>

<template>
  <div class="duty-hero">
    <div class="duty-hero-main">
      <div class="duty-hero-summary">
        <span>今日值班 · {{ serverToday }}（{{ weekdayText }}）</span>
        <template v-if="todayDay && isCompLeaveToday && items.length > 0">
          <span>· 今日调休 {{ items.length }} 人（免考勤，不计入值班人数）</span>
          <span v-if="shift">· {{ shift.shiftName }} ({{ shift.startTime }}-{{ shift.endTime }})</span>
          <span v-if="todayDay.dayNote" class="text-#4b5563">· {{ todayDay.dayNote }}</span>
        </template>
        <template v-else-if="todayDay && counts.planned > 0">
          <span>· 计划 {{ counts.planned }} 人，实际已签到 {{ counts.actual }}/{{ counts.planned }} 人</span>
          <span v-if="shift">· {{ shift.shiftName }} ({{ shift.startTime }}-{{ shift.endTime }})</span>
          <span v-if="todayDay.dayNote" class="text-#4b5563">· {{ todayDay.dayNote }}</span>
        </template>
        <span v-else class="text-#c21d2e">· 今日暂未安排值班人员</span>
      </div>

      <div v-if="items.length > 0" class="duty-hero-capsules">
        <template v-for="item in items" :key="item.key">
          <!-- 调休：免考勤，不显示签到按钮与考勤状态 -->
          <div v-if="isCompLeaveToday" class="hero-pill is-comp-leave">
            <span class="font-600">{{ item.empName }}</span>
            <span>调休 · 免考勤</span>
          </div>

          <!-- 已出勤（含替班已出勤） -->
          <div v-if="item.status === 'confirmed'" class="hero-pill is-confirmed">
            <span class="font-600">
              {{ item.isSubstitute ? `${item.empName}（替${item.origEmpName}）` : item.empName }}
            </span>
            <span>✓ {{ item.checkInTime || '--:--' }}</span>
            <button
              v-if="item.proofs.length > 0"
              type="button"
              class="hero-proof-btn"
              @click="emit('openLightbox', item.proofs, 0)"
            >
              图({{ item.proofs.length }})
            </button>
          </div>

          <!-- 未出勤 -->
          <div v-else-if="item.status === 'absent'" class="hero-pill is-absent">
            <span class="line-through font-600">
              {{ item.isSubstitute ? `${item.empName}（替${item.origEmpName}）` : item.empName }}
            </span>
            <span>× 未出勤</span>
          </div>

          <!-- 替班待签到 -->
          <div v-else-if="item.isSubstitute" class="hero-pill is-sub-pending">
            <span class="font-600">{{ item.empName }}（替{{ item.origEmpName }}）</span>
            <button type="button" class="hero-action-btn is-amber" @click="emit('openCheckIn', item)">
              替班签到传图
            </button>
          </div>

          <!-- 本人待签到 -->
          <div v-else class="hero-pill is-pending">
            <span class="font-600">{{ item.empName }}</span>
            <button type="button" class="hero-action-btn is-primary" @click="emit('openCheckIn', item)">
              签到传图
            </button>
          </div>
        </template>
      </div>
    </div>

    <div class="duty-hero-actions">
      <button v-if="unscheduledCount > 0" type="button" class="hero-unscheduled-btn" @click="emit('viewUnscheduled')">
        本月有 {{ unscheduledCount }} 天未排班 · 查看
      </button>
      <NButton v-if="canSchedule" size="small" secondary @click="emit('editToday')">调整今日值班</NButton>
    </div>
  </div>
</template>

<style scoped>
.hero-pill.is-comp-leave {
  background: #f0fdfa;
  border: 1px solid #99f6e4;
  color: #0f766e;
}

.duty-hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-left: 3px solid #646cff;
  border-radius: 10px;
}

.duty-hero-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.duty-hero-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #6b7280;
  line-height: 1.4;
}

.duty-hero-capsules {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.hero-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 1.4;
}

.hero-pill.is-confirmed {
  border: 1px solid #4ade80;
  background: #ecfdf5;
  color: #009957;
}

.hero-pill.is-pending {
  border: 1px solid #c7d2fe;
  background: #eef2ff;
  color: #4f46e5;
}

.hero-pill.is-sub-pending {
  border: 1px solid #f59e0b;
  background: #fffbeb;
  color: #b45309;
}

.hero-pill.is-absent {
  border: 1px solid #fca5a5;
  background: #fef2f2;
  color: #c21d2e;
}

.hero-proof-btn {
  padding: 0 6px;
  height: 18px;
  line-height: 16px;
  font-size: 11px;
  color: #009957;
  background: #fff;
  border: 1px solid #86efac;
  border-radius: 999px;
  cursor: pointer;
}

.hero-proof-btn:hover {
  background: #dcfce7;
}

.hero-action-btn {
  padding: 1px 8px;
  height: 20px;
  line-height: 18px;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
  border: none;
  border-radius: 999px;
  cursor: pointer;
}

.hero-action-btn.is-primary {
  background: #646cff;
}

.hero-action-btn.is-primary:hover {
  background: #5259e8;
}

.hero-action-btn.is-amber {
  background: #d97706;
}

.hero-action-btn.is-amber:hover {
  background: #b45309;
}

.duty-hero-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.hero-unscheduled-btn {
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid #fca5a5;
  background: #fef2f2;
  color: #c21d2e;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.hero-unscheduled-btn:hover {
  background: #fee2e2;
}
</style>
