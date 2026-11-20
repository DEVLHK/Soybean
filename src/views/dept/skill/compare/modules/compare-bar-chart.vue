<script setup lang="ts">
import { watch } from 'vue';
import { $t } from '@/locales';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';

defineOptions({
  name: 'CompareBarChart'
});

interface Props {
  compare: Api.DeptSkill.DeptCompare | null;
}

const props = defineProps<Props>();

const colors = ['#4c7df9', '#26deca', '#f0a020', '#f56a6a', '#8e9dff', '#5da8ff'];

function buildOption(): ECOption {
  const compare = props.compare;
  const categories = compare?.categories ?? [];
  const departments = compare?.departments ?? [];

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { bottom: 0 },
    color: colors,
    grid: { left: 8, right: 16, top: 24, bottom: 40, containLabel: true },
    xAxis: {
      type: 'category',
      data: categories.map(category => category.name),
      axisLabel: { fontSize: 11, interval: 0 }
    },
    yAxis: { type: 'value', max: 5 },
    series: departments.map((dept, index) => ({
      name: dept.deptName,
      type: 'bar' as const,
      barMaxWidth: 22,
      data: categories.map(category => dept.values[`${category.id}`] ?? null),
      // 目标线只挂在第一个系列上，避免重复
      ...(index === 0 && compare
        ? {
            markLine: {
              silent: true,
              symbol: 'none',
              lineStyle: { type: 'dashed', color: '#f56a6a' },
              label: { formatter: `${$t('page.deptSkill.compare.targetLevel')}: ${compare.targetLevel}` },
              data: [{ yAxis: compare.targetLevel }]
            }
          }
        : {})
    }))
  };
}

const { domRef, updateOptions } = useEcharts<ECOption>(buildOption);

watch(
  () => props.compare,
  async () => {
    await updateOptions(() => buildOption());
  },
  { deep: true }
);
</script>

<template>
  <div ref="domRef" class="h-400px overflow-hidden" />
</template>

<style scoped></style>
