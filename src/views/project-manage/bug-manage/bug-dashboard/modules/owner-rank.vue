<script setup lang="ts">
import { computed, h, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';
import { td } from '../i18n';
import type { OwnerRankRow } from '../types';

defineOptions({ name: 'OwnerRank' });

const props = defineProps<{ rows: OwnerRankRow[] }>();

const overdueRows = computed(() => props.rows.filter(item => item.overdue > 0));

function makeBarOptions(): ECOption {
  const list = overdueRows.value.slice().reverse();

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 110, right: 36, bottom: 16, top: 8 },
    // 不显示轴线与数值刻度，仅保留 y 轴责任人姓名
    xAxis: { type: 'value', show: false },
    yAxis: {
      type: 'category',
      data: list.map(item => item.name),
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [
      {
        type: 'bar',
        color: '#d03050',
        barMaxWidth: 16,
        data: list.map(item => item.overdue),
        label: { show: true, position: 'right' }
      }
    ]
  };
}

const { domRef, updateOptions } = useEcharts(() => makeBarOptions());

watch(
  overdueRows,
  () => {
    updateOptions(() => makeBarOptions());
  },
  { deep: true }
);

const columns = computed<DataTableColumns<OwnerRankRow>>(() => [
  { title: td('owner', '责任人'), key: 'name', width: 160 },
  { title: td('role', '角色'), key: 'role', width: 120 },
  { title: td('open', '未关闭'), key: 'open', width: 90, align: 'right' },
  {
    title: td('overdue', '其中超期'),
    key: 'overdue',
    width: 100,
    align: 'right',
    render: row => h('span', { class: row.overdue > 0 ? 'text-error' : undefined }, String(row.overdue))
  },
  {
    title: td('avgAge', '平均账龄'),
    key: 'avgAge',
    width: 110,
    align: 'right',
    render: row => `${row.avgAge.toFixed(1)} 天`
  },
  { title: td('reopened', '重新激活'), key: 'reopened', width: 100, align: 'right' }
]);

function rowClassName(_row: OwnerRankRow, index: number) {
  return index === 0 ? 'owner-rank-top' : '';
}
</script>

<template>
  <div class="flex flex-col gap-16px">
    <div v-if="overdueRows.length >= 2" ref="domRef" class="h-240px w-full overflow-hidden" />
    <NDataTable
      v-if="rows.length"
      :columns="columns"
      :data="rows"
      :bordered="false"
      :single-line="false"
      :row-class-name="rowClassName"
      size="small"
    />
  </div>
</template>

<style scoped>
:deep(.owner-rank-top td) {
  font-weight: 600;
}
</style>
