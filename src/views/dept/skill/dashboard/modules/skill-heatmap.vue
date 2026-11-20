<script setup lang="ts">
import { computed, watch } from 'vue';
import type { ECElementEvent } from 'echarts/core';
import { $t } from '@/locales';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';

defineOptions({
  name: 'SkillHeatmap'
});

interface Props {
  heatmap: Api.DeptSkill.SkillHeatmap | null;
  loading: boolean;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'clickEmployee', employeeId: number): void;
}

const emit = defineEmits<Emits>();

const rows = computed(() => props.heatmap?.rows ?? []);
const skills = computed(() => props.heatmap?.skills ?? []);

function buildOption(): ECOption {
  const data: Array<[number, number, number]> = [];

  rows.value.forEach((row, y) => {
    skills.value.forEach((skill, x) => {
      const level = row.levels[`${skill.id}`];
      data.push([x, y, level ?? 0]);
    });
  });

  return {
    tooltip: {
      position: 'top',
      formatter: params => {
        if (Array.isArray(params)) return '';
        const [x, y, level] = params.value as unknown as [number, number, number];
        const skill = skills.value[x];
        const row = rows.value[y];
        if (!skill || !row) return '';
        const label =
          level === 0 ? $t('page.deptSkill.dashboard.unevaluated') : `${$t('page.deptSkill.common.level')}: ${level}`;
        return `${row.empName}（${row.deptName}）<br/>${skill.skillName}: ${label}`;
      }
    },
    grid: {
      left: 120,
      right: 16,
      top: 16,
      bottom: 56
    },
    xAxis: {
      type: 'category',
      data: skills.value.map(skill => skill.skillName),
      splitArea: { show: true },
      axisLabel: { fontSize: 11, interval: 0, rotate: skills.value.length > 8 ? 30 : 0 }
    },
    yAxis: {
      type: 'category',
      data: rows.value.map(row => `${row.empNo} ${row.empName}`),
      splitArea: { show: true },
      axisLabel: { fontSize: 11 }
    },
    visualMap: {
      type: 'piecewise',
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      pieces: [
        { value: 0, label: $t('page.deptSkill.dashboard.unevaluated'), color: '#e6e9ef' },
        { min: 1, max: 1, color: '#dbe8fd' },
        { min: 2, max: 2, color: '#a9c8f5' },
        { min: 3, max: 3, color: '#4fb3bf' },
        { min: 4, max: 4, color: '#1f9a9a' },
        { min: 5, max: 5, color: '#0f6e74' }
      ],
      calculable: false
    },
    series: [
      {
        type: 'heatmap',
        data,
        label: {
          show: true,
          fontSize: 11,
          color: 'inherit',
          formatter: params => {
            const value = params.value as unknown as [number, number, number] | null;
            const level = Array.isArray(value) ? value[2] : 0;
            return level ? `${level}` : '';
          }
        }
      }
    ]
  };
}

const { domRef, chart, updateOptions } = useEcharts<ECOption>(buildOption);

watch(
  () => props.heatmap,
  async () => {
    await updateOptions(() => buildOption());
  },
  { deep: true }
);

/** 点击行（员工）跳转人员技能维护 */
watch(chart, instance => {
  if (!instance) return;
  instance.on('click', (params: ECElementEvent) => {
    if (params.componentType !== 'series') return;
    const [, yIndex] = params.value as unknown as [number, number, number];
    const row = rows.value[yIndex];
    if (row) emit('clickEmployee', row.employeeId);
  });
});
</script>

<template>
  <div v-if="rows.length" ref="domRef" class="h-480px overflow-hidden" />
  <div v-else-if="loading" class="h-480px flex-center">
    <NSpin size="medium" />
  </div>
  <NEmpty v-else class="h-480px flex-center" />
</template>

<style scoped></style>
