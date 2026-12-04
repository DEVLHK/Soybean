<script setup lang="ts">
import { watch } from 'vue';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';
import { td } from '../i18n';
import type { NamedCount } from '../types';

defineOptions({ name: 'DistributionCharts' });

const props = defineProps<{
  severity: NamedCount[];
  status: NamedCount[];
  modules: NamedCount[];
}>();

const colors = ['#d03050', '#f0a020', '#8e9dff', '#26deca'];

function pieOptions(title: string, parts: NamedCount[]): ECOption {
  return {
    title: { text: title, left: 'center', top: 0, textStyle: { fontSize: 14, fontWeight: 500 } },
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0 },
    series: [
      {
        type: 'pie',
        radius: ['40%', '64%'],
        center: ['50%', '52%'],
        color: colors,
        label: { formatter: '{b}\n{c} 个' },
        data: parts.map(item => ({ name: item.label, value: item.value }))
      }
    ]
  };
}

function barOptions(parts: NamedCount[]): ECOption {
  return {
    title: { text: td('byModule', '按模块'), left: 'center', top: 0, textStyle: { fontSize: 14, fontWeight: 500 } },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 88, right: 36, bottom: 16, top: 36 },
    xAxis: { type: 'value' },
    yAxis: {
      type: 'category',
      data: parts.map(item => item.label).reverse(),
      axisLabel: { width: 72, overflow: 'truncate' }
    },
    series: [
      {
        type: 'bar',
        color: '#8e9dff',
        barMaxWidth: 16,
        data: parts.map(item => ({ value: item.value, name: item.meta || '' })).reverse(),
        label: { show: true, position: 'right', formatter: '{c}' }
      }
    ]
  };
}

const { domRef: sevRef, updateOptions: updateSev } = useEcharts(() =>
  pieOptions(td('bySeverity', '按严重程度'), props.severity)
);
const { domRef: staRef, updateOptions: updateSta } = useEcharts(() =>
  pieOptions(td('byStatus', '按状态'), props.status)
);
const { domRef: modRef, updateOptions: updateMod } = useEcharts(() => barOptions(props.modules));

watch(
  () => [props.severity, props.status, props.modules],
  () => {
    updateSev(() => pieOptions(td('bySeverity', '按严重程度'), props.severity));
    updateSta(() => pieOptions(td('byStatus', '按状态'), props.status));
    updateMod(() => barOptions(props.modules));
  },
  { deep: true }
);
</script>

<template>
  <NGrid cols="s:1 l:3" responsive="screen" :x-gap="16" :y-gap="16">
    <NGi>
      <div ref="sevRef" class="h-300px w-full overflow-hidden" />
    </NGi>
    <NGi>
      <div ref="staRef" class="h-300px w-full overflow-hidden" />
    </NGi>
    <NGi>
      <div ref="modRef" class="h-300px w-full overflow-hidden" />
    </NGi>
  </NGrid>
</template>
