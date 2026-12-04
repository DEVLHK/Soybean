<script setup lang="ts">
import { watch } from 'vue';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';
import { mdLabel } from '../utils';
import type { TrendSeries } from '../types';

defineOptions({ name: 'DailyNetChart' });

const props = defineProps<{ trend: TrendSeries }>();

function makeOptions(): ECOption {
  const categories = props.trend.days.map(d => mdLabel(d));
  const data = props.trend.net.map(value => ({
    value,
    itemStyle: { color: value >= 0 ? '#d03050' : '#18a058' }
  }));

  return {
    tooltip: {
      trigger: 'axis',
      formatter: (params: unknown) => {
        const list = params as Array<{ axisValueLabel?: string; value?: number }>;
        const first = list[0];
        const v = Number(first?.value ?? 0);
        return `${first?.axisValueLabel ?? ''}<br/>${v > 0 ? `+${v}` : String(v)}`;
      }
    },
    grid: { left: 48, right: 28, bottom: 28, top: 24 },
    xAxis: {
      type: 'category',
      data: categories,
      axisLabel: {
        interval: (index: number) => props.trend.days.length <= 8 || Boolean(props.trend.labels[index])
      }
    },
    yAxis: {
      type: 'value',
      axisLabel: { formatter: (v: number) => (v > 0 ? `+${v}` : String(v)) }
    },
    series: [
      {
        type: 'bar',
        name: '净增',
        data,
        barMaxWidth: 16,
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: '#9ca3af', type: 'dashed', width: 1 },
          data: [{ yAxis: 0 }]
        }
      }
    ]
  };
}

const { domRef, updateOptions } = useEcharts(() => makeOptions());

watch(
  () => props.trend,
  () => {
    updateOptions(() => makeOptions());
  },
  { deep: true }
);
</script>

<template>
  <div ref="domRef" class="h-220px w-full overflow-hidden" />
</template>
