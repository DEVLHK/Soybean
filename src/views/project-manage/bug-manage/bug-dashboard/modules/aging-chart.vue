<script setup lang="ts">
import { watch } from 'vue';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';
import type { AgingBucket } from '../types';

defineOptions({ name: 'AgingChart' });

const props = defineProps<{ buckets: AgingBucket[] }>();

function makeOptions(): ECOption {
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { data: ['S1', 'S2', 'S3', 'S4'], top: 0 },
    grid: { left: 72, right: 36, bottom: 20, top: 36 },
    // 不显示轴线与数值刻度，仅保留 y 轴分桶标签
    xAxis: { type: 'value', show: false },
    yAxis: {
      type: 'category',
      data: props.buckets.map(item => item.label).reverse(),
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [0, 1, 2, 3].map((idx, seriesIndex) => ({
      name: `S${idx + 1}`,
      type: 'bar',
      stack: 'aging',
      barMaxWidth: 22,
      color: ['#d03050', '#f0a020', '#8e9dff', '#26deca'][seriesIndex],
      data: props.buckets.map(item => item.values[idx]).reverse(),
      label: {
        show: false
      }
    }))
  };
}

const { domRef, updateOptions } = useEcharts(() => makeOptions());

watch(
  () => props.buckets,
  () => {
    updateOptions(() => makeOptions());
  },
  { deep: true }
);
</script>

<template>
  <div ref="domRef" class="h-280px w-full overflow-hidden" />
</template>
