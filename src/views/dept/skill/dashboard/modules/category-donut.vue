<script setup lang="ts">
import { watch } from 'vue';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';

defineOptions({
  name: 'CategoryDonut'
});

interface Props {
  items: Api.DeptSkill.CategoryDistributionItem[];
}

const props = defineProps<Props>();

const colors = ['#4c7df9', '#26deca', '#f0a020', '#f56a6a', '#8e9dff', '#5da8ff'];

function buildOption(): ECOption {
  return {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0 },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: { borderRadius: 8, borderColor: 'transparent', borderWidth: 2 },
        label: { show: false },
        emphasis: {
          label: { show: true, fontSize: 12, formatter: '{b}: {c}' }
        },
        labelLine: { show: false },
        color: colors,
        data: props.items.map(item => ({ name: item.categoryName, value: item.count }))
      }
    ]
  };
}

const { domRef, updateOptions } = useEcharts<ECOption>(buildOption);

watch(
  () => props.items,
  async () => {
    await updateOptions(() => buildOption());
  },
  { deep: true }
);
</script>

<template>
  <div ref="domRef" class="h-300px overflow-hidden" />
</template>

<style scoped></style>
