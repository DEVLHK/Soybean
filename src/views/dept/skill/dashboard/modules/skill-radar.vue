<script setup lang="ts">
import { computed, watch } from 'vue';
import { $t } from '@/locales';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';

defineOptions({
  name: 'SkillRadar'
});

interface Props {
  items: Api.DeptSkill.SkillRadarItem[];
}

const props = defineProps<Props>();

const avgLabel = computed(() => $t('page.deptSkill.dashboard.radar'));
const targetLabel = computed(() => $t('page.deptSkill.maintain.radarTarget'));

function buildOption(): ECOption {
  return {
    tooltip: { trigger: 'item' },
    legend: {
      bottom: 0,
      data: [avgLabel.value, targetLabel.value]
    },
    radar: {
      indicator: props.items.map(item => ({ name: item.name, max: 5 })),
      radius: '60%'
    },
    series: [
      {
        type: 'radar',
        symbolSize: 4,
        data: [
          {
            name: avgLabel.value,
            value: props.items.map(item => item.avgLevel),
            itemStyle: { color: '#4c7df9' },
            areaStyle: { opacity: 0.15 }
          },
          {
            name: targetLabel.value,
            value: props.items.map(item => item.targetLevel),
            itemStyle: { color: '#f56a6a' },
            lineStyle: { type: 'dashed' }
          }
        ]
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
