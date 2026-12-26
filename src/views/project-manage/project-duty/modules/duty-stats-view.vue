<script setup lang="ts">
import { computed } from 'vue';
import { formatMonthLabel } from '../shared/date';

defineOptions({ name: 'DutyStatsView' });

interface Props {
  currentMonth: string;
  stats: Api.ProjectDuty.StatItem[];
  filteredMemberIds: Set<number> | null;
}

const props = defineProps<Props>();

const visibleStats = computed(() => {
  if (!props.filteredMemberIds) return props.stats;
  return props.stats.filter(s => props.filteredMemberIds!.has(s.employeeId));
});

const maxDays = computed(() => {
  let max = 1;
  for (const s of visibleStats.value) {
    if (s.plannedDays > max) max = s.plannedDays;
    if (s.actualDays > max) max = s.actualDays;
  }
  return max;
});

function pct(val: number): string {
  return `${Math.min(100, Math.round((val / maxDays.value) * 100))}%`;
}
</script>

<template>
  <div class="duty-stats-card">
    <div class="duty-stats-header">
      <div class="text-14px font-700 text-#1f2937">{{ formatMonthLabel(currentMonth) }}值班计划与实际出勤统计</div>
      <div class="text-12px text-#6b7280 mt-2px">
        对比每位成员的「计划排班天数」与「实际值班天数」（含替班出勤），便于核算调休与值班补贴；调休班次免考勤，不计入各项值班天数，单列「调休天数」
      </div>
    </div>

    <div class="duty-stats-scroll">
      <table class="duty-stats-table">
        <thead>
          <tr>
            <th class="w-125px">成员</th>
            <th class="min-w-240px">所属分组 / 岗位</th>
            <th class="w-125px">计划天数</th>
            <th class="w-125px">实际出勤</th>
            <th class="w-110px">未出勤</th>
            <th class="w-125px">替班出勤</th>
            <th class="w-140px">实际含周末</th>
            <th class="w-125px" title="调休班次排班天数：免考勤，不计入计划/实际/未出勤/替班/周末">调休天数</th>
            <th class="w-190px">实际 / 计划对比</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in visibleStats" :key="s.employeeId">
            <td class="font-600 text-#1f2937">{{ s.empName }}</td>
            <td class="text-#6b7280">{{ s.groupName }}{{ s.postName ? ` · ${s.postName}` : '' }}</td>
            <td class="text-#374151">{{ s.plannedDays }} 天</td>
            <td class="font-700 text-#009957">{{ s.actualDays }} 天</td>
            <td :class="s.absentDays > 0 ? 'font-600 text-#c21d2e' : 'text-#6b7280'">{{ s.absentDays }} 天</td>
            <td :class="s.substituteDays > 0 ? 'font-600 text-#c27400' : 'text-#6b7280'">{{ s.substituteDays }} 天</td>
            <td :class="s.weekendActualDays > 0 ? 'font-600 text-#c27400' : 'text-#6b7280'">
              {{ s.weekendActualDays }} 天
            </td>
            <td :class="(s.compLeaveDays ?? 0) > 0 ? 'font-600 text-#0f766e' : 'text-#6b7280'">
              {{ s.compLeaveDays ?? 0 }} 天
            </td>
            <td>
              <div class="progress-track">
                <div class="progress-planned" :style="{ width: pct(s.plannedDays) }" />
                <div class="progress-actual" :style="{ width: pct(s.actualDays) }" />
              </div>
            </td>
          </tr>
          <tr v-if="visibleStats.length === 0">
            <td colspan="9" class="py-32px text-center text-13px text-#9ca3af">暂无统计数据</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.duty-stats-card {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  overflow: hidden;
}

.duty-stats-header {
  flex-shrink: 0;
  padding: 14px 16px 10px;
}

.duty-stats-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.duty-stats-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 13px;
}

.duty-stats-table th {
  position: sticky;
  top: 0;
  z-index: 3;
  padding: 10px 16px;
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: #4b5563;
  background: #f9fafb;
  border-top: 1px solid #f0f0f4;
  border-bottom: 1px solid #e5e7eb;
}

.duty-stats-table td {
  padding: 12px 16px;
  border-bottom: 1px solid #f3f4f6;
}

.duty-stats-table tr:hover td {
  background: #fafbff;
}

.progress-track {
  position: relative;
  height: 8px;
  width: 100%;
  background: #f3f4f6;
  border-radius: 999px;
  overflow: hidden;
}

.progress-planned {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  background: #e0e7ff;
  border-radius: 999px;
}

.progress-actual {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  background: #646cff;
  border-radius: 999px;
  transition: width 0.25s ease;
}
</style>
