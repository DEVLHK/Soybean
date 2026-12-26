<script setup lang="ts">
import { computed } from 'vue';
import { NButton, NSelect } from 'naive-ui';
import { VIEW_TABS } from '../shared/constants';
import type { DutyViewMode } from '../shared/constants';
import { addDays, formatMonthLabel } from '../shared/date';

defineOptions({ name: 'DutyToolbar' });

interface Props {
  projects: Api.ProjectDuty.ProjectItem[];
  projectId: number | null;
  members: Api.ProjectDuty.MemberItem[];
  filterGroupName: string | null;
  filterPostName: string | null;
  filterMemberId: number | null;
  viewMode: DutyViewMode;
  currentMonth: string;
  weekMonday: string;
  matrixRangeMode: 'rolling' | 'month';
  matrixStartDate: string;
  shiftCount: number;
  canShiftConfig: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:projectId': [value: number];
  'update:filterGroupName': [value: string | null];
  'update:filterPostName': [value: string | null];
  'update:filterMemberId': [value: number | null];
  'update:viewMode': [value: DutyViewMode];
  prevPeriod: [];
  nextPeriod: [];
  goTodayPeriod: [];
  goMatrixRolling: [];
  openShiftModal: [];
}>();

const projectOptions = computed(() =>
  props.projects.map(p => ({
    label: `${p.projectName} (${p.memberCount}人)`,
    value: p.id
  }))
);

const groupOptions = computed(() => {
  const counts = new Map<string, number>();
  for (const m of props.members) {
    const g = m.groupName || '未分组';
    counts.set(g, (counts.get(g) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([name, cnt]) => ({
    label: `${name} (${cnt}人)`,
    value: name
  }));
});

const postOptions = computed(() => {
  const counts = new Map<string, number>();
  for (const m of props.members) {
    const g = m.groupName || '未分组';
    if (props.filterGroupName && g !== props.filterGroupName) continue;
    const p = m.postName || '未设置岗位';
    counts.set(p, (counts.get(p) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([name, cnt]) => ({
    label: `${name} (${cnt}人)`,
    value: name
  }));
});

const memberOptions = computed(() =>
  props.members
    .filter(m => {
      const g = m.groupName || '未分组';
      const p = m.postName || '未设置岗位';
      if (props.filterGroupName && g !== props.filterGroupName) return false;
      if (props.filterPostName && p !== props.filterPostName) return false;
      return true;
    })
    .map(m => ({
      label: `${m.empName}（${m.groupName || '未分组'}${m.postName ? ` · ${m.postName}` : ''}）`,
      value: m.employeeId
    }))
);

const periodLabel = computed(() => {
  if (props.viewMode === 'matrix' && props.matrixRangeMode === 'rolling') {
    return `${props.matrixStartDate} ~ ${addDays(props.matrixStartDate, 29)}`;
  }
  if (props.viewMode === 'week') {
    return `${props.weekMonday} ~ ${addDays(props.weekMonday, 6)}`;
  }
  return formatMonthLabel(props.currentMonth);
});
</script>

<template>
  <div class="duty-toolbar">
    <div class="duty-toolbar-left">
      <span class="duty-toolbar-title">项目值班表</span>

      <NSelect
        :value="projectId"
        :options="projectOptions"
        size="small"
        class="w-220px"
        placeholder="选择项目"
        @update:value="val => val && emit('update:projectId', Number(val))"
      />

      <div class="duty-period-nav">
        <NButton size="small" secondary class="px-8px" @click="emit('prevPeriod')">
          {{
            viewMode === 'week' ? '‹ 上周' : viewMode === 'matrix' && matrixRangeMode === 'rolling' ? '‹ 前一周' : '‹'
          }}
        </NButton>
        <span class="duty-period-label">{{ periodLabel }}</span>
        <NButton size="small" secondary class="px-8px" @click="emit('nextPeriod')">
          {{
            viewMode === 'week' ? '下周 ›' : viewMode === 'matrix' && matrixRangeMode === 'rolling' ? '后一周 ›' : '›'
          }}
        </NButton>
        <NButton
          v-if="viewMode === 'matrix'"
          size="small"
          :type="matrixRangeMode === 'rolling' ? 'primary' : 'default'"
          secondary
          @click="emit('goMatrixRolling')"
        >
          近30天
        </NButton>
        <NButton
          size="small"
          :type="viewMode === 'matrix' && matrixRangeMode === 'month' ? 'primary' : 'default'"
          secondary
          @click="emit('goTodayPeriod')"
        >
          {{ viewMode === 'week' ? '本周' : '本月' }}
        </NButton>
      </div>
    </div>

    <div class="duty-toolbar-right">
      <NSelect
        :value="filterGroupName"
        :options="groupOptions"
        size="small"
        clearable
        filterable
        class="w-140px"
        placeholder="全部分组"
        @update:value="val => emit('update:filterGroupName', val ? String(val) : null)"
      />

      <NSelect
        :value="filterPostName"
        :options="postOptions"
        size="small"
        clearable
        filterable
        class="w-140px"
        placeholder="全部岗位"
        @update:value="val => emit('update:filterPostName', val ? String(val) : null)"
      />

      <NSelect
        :value="filterMemberId"
        :options="memberOptions"
        size="small"
        clearable
        filterable
        class="w-170px"
        placeholder="全部项目成员"
        @update:value="val => emit('update:filterMemberId', val ? Number(val) : null)"
      />

      <div class="duty-view-tabs" role="tablist">
        <button
          v-for="tab in VIEW_TABS"
          :key="tab.key"
          type="button"
          class="duty-view-tab"
          :class="{ 'is-active': viewMode === tab.key }"
          @click="emit('update:viewMode', tab.key)"
        >
          {{ tab.label }}
        </button>
      </div>

      <NButton v-if="canShiftConfig" size="small" secondary @click="emit('openShiftModal')">
        班次配置 ({{ shiftCount }})
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.duty-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
}

.duty-toolbar-left,
.duty-toolbar-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.duty-toolbar-title {
  font-size: 15px;
  font-weight: 700;
  color: #1f2937;
  white-space: nowrap;
}

.duty-period-nav {
  display: flex;
  align-items: center;
  gap: 6px;
}

.duty-period-label {
  min-width: 96px;
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
  white-space: nowrap;
}

.duty-view-tabs {
  display: inline-flex;
  align-items: center;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.duty-view-tab {
  height: 28px;
  padding: 0 11px;
  font-size: 12px;
  font-weight: 500;
  color: #4b5563;
  background: transparent;
  border: none;
  border-right: 1px solid #e5e7eb;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.15s,
    color 0.15s;
}

.duty-view-tab:last-child {
  border-right: none;
}

.duty-view-tab:hover:not(.is-active) {
  background: #f3f4f6;
  color: #1f2937;
}

.duty-view-tab.is-active {
  background: #646cff;
  color: #fff;
  font-weight: 600;
}
</style>
