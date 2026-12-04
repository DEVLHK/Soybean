<script setup lang="ts">
import { computed } from 'vue';
import { formatAvg, formatRate } from '../utils';
import { td } from '../i18n';
import type { KpiSummary } from '../types';

defineOptions({ name: 'KpiCards' });

const props = defineProps<{ kpi: KpiSummary }>();

const cards = computed(() => [
  {
    key: 'active',
    label: td('kpiActive', '激活缺陷总数'),
    value: String(props.kpi.active),
    hint: `${td('kpiOpen', '未关闭')} ${props.kpi.open} 个`,
    type: 'default' as const
  },
  {
    key: 'today',
    label: td('kpiToday', '今日新增 / 解决'),
    value: `${props.kpi.todayNew} / ${props.kpi.todayRes}`,
    hint: td('kpiTodayHint', '按创建日与解决日'),
    type: 'default' as const
  },
  {
    key: 'high',
    label: td('kpiHigh', '严重未关闭'),
    value: String(props.kpi.high),
    hint: td('kpiHighHint', 'S1/S2 且尚未关闭'),
    type: props.kpi.high > 0 ? ('warning' as const) : ('default' as const)
  },
  {
    key: 'overdue',
    label: td('kpiOverdue', '超期未处理'),
    value: String(props.kpi.overdue),
    hint: td('kpiOverdueHint', '仅统计仍为激活的缺陷'),
    type: props.kpi.overdue > 0 ? ('error' as const) : ('default' as const)
  },
  {
    key: 'avg',
    label: td('kpiAvg', '平均修复时长'),
    value: formatAvg(props.kpi),
    hint:
      props.kpi.avgN === 0
        ? td('kpiAvgEmpty', '尚无已修复样本')
        : `${td('kpiAvgHint', '基于已解决或已关闭')} ${props.kpi.avgN} 个`,
    type: 'default' as const
  },
  {
    key: 'reopen',
    label: td('kpiReopen', '重新激活率'),
    value: formatRate(props.kpi),
    hint: props.kpi.rateN === 0 ? td('kpiReopenEmpty', '尚无可计算样本') : `${props.kpi.reopened} / ${props.kpi.rateN}`,
    type: props.kpi.rateN > 0 && props.kpi.rate >= 10 ? ('warning' as const) : ('default' as const)
  }
]);
</script>

<template>
  <NGrid cols="s:1 m:2 l:3 xl:6" responsive="screen" :x-gap="16" :y-gap="16">
    <NGi v-for="card in cards" :key="card.key">
      <NCard size="small" class="h-full">
        <NStatistic :label="card.label" :value="card.value">
          <template #suffix>
            <span v-if="card.type === 'error'" class="text-14px text-error">!</span>
            <span v-else-if="card.type === 'warning'" class="text-14px text-warning">!</span>
          </template>
        </NStatistic>
        <div
          class="mt-8px text-12px text-gray-500 dark:text-gray-400"
          :class="{
            'text-error': card.type === 'error',
            'text-warning': card.type === 'warning'
          }"
        >
          {{ card.hint }}
        </div>
      </NCard>
    </NGi>
  </NGrid>
</template>
