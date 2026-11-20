<script setup lang="ts">
import { computed, watch } from 'vue';
import { $t } from '@/locales';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';

defineOptions({
  name: 'EmployeeRadar'
});

interface Props {
  radar: Api.DeptSkill.CategoryRadarItem[];
}

const props = defineProps<Props>();

const selfLabel = computed(() => $t('page.deptSkill.maintain.radarSelf'));
const deptLabel = computed(() => $t('page.deptSkill.maintain.radarDept'));
const targetLabel = computed(() => $t('page.deptSkill.maintain.radarTarget'));

function buildOption(): ECOption {
  return {
    tooltip: { trigger: 'item' },
    legend: {
      bottom: 0,
      data: [selfLabel.value, deptLabel.value, targetLabel.value]
    },
    radar: {
      indicator: props.radar.map(item => ({ name: item.categoryName, max: 5 })),
      radius: '55%'
    },
    series: [
      {
        type: 'radar',
        symbolSize: 4,
        data: [
          {
            name: selfLabel.value,
            value: props.radar.map(item => item.employeeAvg),
            itemStyle: { color: '#4c7df9' },
            areaStyle: { opacity: 0.15 }
          },
          {
            name: deptLabel.value,
            value: props.radar.map(item => item.deptAvg),
            itemStyle: { color: '#26deca' },
            lineStyle: { type: 'dashed' }
          },
          {
            name: targetLabel.value,
            value: props.radar.map(item => item.targetLevel),
            itemStyle: { color: '#f56a6a' },
            lineStyle: { type: 'dotted' }
          }
        ]
      }
    ]
  };
}

const { domRef, updateOptions } = useEcharts<ECOption>(buildOption);

watch(
  () => props.radar,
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
