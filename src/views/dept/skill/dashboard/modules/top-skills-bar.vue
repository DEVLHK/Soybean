<script setup lang="ts">
import { watch } from 'vue';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';

defineOptions({
  name: 'TopSkillsBar'
});

interface Props {
  items: Api.DeptSkill.TopSkillItem[];
}

const props = defineProps<Props>();

function buildOption(): ECOption {
  // 后端按掌握人数降序，条形图自下而上展示
  const items = [...props.items].reverse();

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' }
    },
    grid: {
      left: 8,
      right: 40,
      top: 8,
      bottom: 8,
      containLabel: true
    },
    xAxis: {
      type: 'value',
      minInterval: 1
    },
    yAxis: {
      type: 'category',
      data: items.map(item => item.skillName),
      axisLabel: { fontSize: 11 }
    },
    series: [
      {
        type: 'bar',
        data: items.map(item => item.masteredCount),
        barMaxWidth: 18,
        itemStyle: { borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', fontSize: 11 }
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
