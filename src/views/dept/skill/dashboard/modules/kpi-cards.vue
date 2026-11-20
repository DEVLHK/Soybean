<script setup lang="ts">
import { computed } from 'vue';
import { $t } from '@/locales';

defineOptions({
  name: 'KpiCards'
});

interface Props {
  kpi: Api.DeptSkill.DashboardKpi | null;
}

const props = defineProps<Props>();

const cards = computed(() => [
  {
    key: 'headcount',
    label: $t('page.deptSkill.dashboard.headcount'),
    value: props.kpi ? `${props.kpi.headcount}` : '-',
    icon: 'ic:round-people',
    color: '#4c7df9'
  },
  {
    key: 'coverageRate',
    label: $t('page.deptSkill.dashboard.coverageRate'),
    value: props.kpi ? `${(props.kpi.coverageRate * 100).toFixed(1)}%` : '-',
    icon: 'ic:round-data-usage',
    color: '#26deca'
  },
  {
    key: 'avgLevel',
    label: $t('page.deptSkill.common.avgLevel'),
    value: props.kpi?.avgLevel === null || props.kpi === null ? '-' : `${props.kpi.avgLevel}`,
    icon: 'ic:round-star-outline',
    color: '#f0a020'
  },
  {
    key: 'toImproveCount',
    label: $t('page.deptSkill.dashboard.toImproveCount'),
    value: props.kpi ? `${props.kpi.toImproveCount}` : '-',
    icon: 'ic:round-trending-up',
    color: '#f56a6a'
  }
]);
</script>

<template>
  <NGrid cols="2 l:4" responsive="screen" :x-gap="16" :y-gap="16">
    <NGridItem v-for="card in cards" :key="card.key">
      <NCard :bordered="false" size="small" class="card-wrapper">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-14px text-gray-400">{{ card.label }}</div>
            <div class="mt-8px text-28px font-bold">{{ card.value }}</div>
          </div>
          <div class="flex-center h-48px w-48px rounded-8px" :style="{ backgroundColor: `${card.color}1a` }">
            <SvgIcon :icon="card.icon" class="text-28px" :style="{ color: card.color }" />
          </div>
        </div>
      </NCard>
    </NGridItem>
  </NGrid>
</template>

<style scoped></style>
