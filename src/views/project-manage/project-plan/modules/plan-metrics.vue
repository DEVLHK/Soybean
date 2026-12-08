<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { $t } from '@/locales';
import { useProjectPlanStore } from '@/store/modules/project-plan';

defineOptions({ name: 'PlanMetrics' });

const store = useProjectPlanStore();
const { metrics } = storeToRefs(store);

const items = computed(() => [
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
  { key: 'est', label: $t('page.projectManage.projectPlan.metric.est'), value: metrics.value.estHours.toFixed(1) },
  {
    key: 'actual',
    label: $t('page.projectManage.projectPlan.metric.actual'),
    value: metrics.value.actualHours.toFixed(1)
  },
  {
    key: 'variance',
    label: $t('page.projectManage.projectPlan.metric.variance'),
    value: metrics.value.variance.toFixed(1),
    danger: metrics.value.variance > 0
  },
  {
    key: 'overdue',
    label: $t('page.projectManage.projectPlan.metric.overdue'),
    value: String(metrics.value.overdueCount)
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
