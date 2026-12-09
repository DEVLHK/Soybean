<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { $t } from '@/locales';
import { useProjectPlanStore } from '@/store/modules/project-plan';

defineOptions({ name: 'PlanMetrics' });

const store = useProjectPlanStore();
const { metrics } = storeToRefs(store);

// 预估/实际/偏差三张工时卡按需求隐藏（2026-12-08），数据仍由 store 计算
interface MetricItem {
  key: string;
  label: string;
  value: string;
  danger?: boolean;
}

const items = computed<MetricItem[]>(() => [
  {
    key: 'milestones',
    label: $t('page.projectManage.projectPlan.metric.milestones'),
    value: String(metrics.value.milestoneCount)
  },
  { key: 'tasks', label: $t('page.projectManage.projectPlan.metric.tasks'), value: String(metrics.value.taskCount) },
  {
    key: 'done',
    label: $t('page.projectManage.projectPlan.metric.done'),
    value: `${metrics.value.doneCount} / ${metrics.value.taskCount}`
  },
  {
    key: 'overdue',
    label: $t('page.projectManage.projectPlan.metric.overdue'),
    value: String(metrics.value.overdueCount),
    danger: true
  }
]);
</script>

<template>
  <div class="flex flex-wrap items-stretch gap-12px">
    <div
      v-for="item in items"
      :key="item.key"
      class="flex-1 min-w-120px rd-8px b-1 b-solid b-[rgba(128,128,128,0.2)] px-12px py-8px"
    >
      <div class="text-12px op-60 lh-16px">{{ item.label }}</div>
      <div class="mt-4px text-20px lh-28px font-600" :class="item.danger ? 'text-error' : ''">
        {{ item.value }}
      </div>
    </div>
  </div>
</template>

<style scoped></style>
