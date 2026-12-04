<script setup lang="ts">
import { watch } from 'vue';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';
import { mdLabel } from '../utils';
import { td } from '../i18n';
import type { TrendSeries } from '../types';

defineOptions({ name: 'TrendChart' });

/** 从 ECOption 中解出单个系列选项类型（series 是 Arrayable，需要先收窄为数组元素） */
type ElementOf<T> = T extends Array<infer S> ? S : never;
type TrendSeriesOption = ElementOf<NonNullable<ECOption['series']>>;

const props = defineProps<{ trend: TrendSeries }>();

function makeOptions(): ECOption {
  const categories = props.trend.days.map(d => mdLabel(d));
  const last = props.trend.gap[props.trend.gap.length - 1] ?? 0;
  const nameNew = td('cumNew', '累计新增');
  const nameRes = td('cumRes', '累计解决');
  const nameGap = td('backlog', '未关闭积压');
  const lastNew = props.trend.cumNew[props.trend.cumNew.length - 1] ?? 0;
  const lastRes = props.trend.cumRes[props.trend.cumRes.length - 1] ?? 0;
  // “未关闭积压”标注：色带垂直中点（新增/解决两线之间）、水平左移一个点；只保留文字（圆点隐藏）
  // 同一个 markPoint 顺带挂“累计新增”行尾小圆点（与 endLabel 文字对齐）
  const gapMarkPoint: NonNullable<TrendSeriesOption['markPoint']> = {
    silent: true,
    symbol: 'circle',
    label: {
      show: true,
      position: 'right',
      formatter: `${nameGap} ${last}`,
      color: '#808080',
      fontWeight: 500
    },
    data: [
      {
        // 积压文字项：圆点用 0.1 尺寸隐藏（不能用 opacity:0，会连标签一起透明）
        name: nameGap,
        symbolSize: 0.1,
        itemStyle: { color: '#8e9dff' },
        label: {
          show: true,
          position: 'right',
          formatter: `${nameGap} ${last}`,
          color: '#808080',
          fontWeight: 500
        },
        coord: [
          // 小数索引：类目轴按位置插值（倒数第 3.5 天）
          Math.max(props.trend.days.length - 3.5, 0),
          // 两个行尾标注最后一天 y 值的平均：(累计新增 + 累计解决) / 2 = 89
          (lastNew + lastRes) / 2
        ]
      },
      {
        // 累计新增行尾圆点项
        name: nameNew,
        symbolSize: 6,
        itemStyle: { color: '#8e9dff', opacity: 1 },
        label: { show: false },
        coord: [categories[Math.max(categories.length - 1, 0)], lastNew]
      }
    ]
  };

  // 行尾小圆点（与 endLabel 文字对齐）
  function endDotMarkPoint(color: string, y: number, name: string): NonNullable<TrendSeriesOption['markPoint']> {
    return {
      silent: true,
      symbol: 'circle',
      symbolSize: 6,
      itemStyle: { color },
      label: { show: false },
      data: [{ name, coord: [categories[Math.max(categories.length - 1, 0)], y] }]
    };
  }

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' }
    },
    legend: {
      data: [nameNew, nameRes, nameGap],
      top: 0
    },
    grid: { left: 48, right: 128, bottom: 28, top: 40 },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: categories,
      axisLabel: {
        interval: (index: number) => props.trend.days.length <= 8 || Boolean(props.trend.labels[index])
      }
    },
    yAxis: { type: 'value', min: 0 },
    series: [
      {
        name: '_resolvedBase',
        type: 'line',
        data: props.trend.cumRes,
        stack: 'gap-band',
        symbol: 'none',
        lineStyle: { opacity: 0 },
        areaStyle: { color: 'transparent' },
        silent: true,
        tooltip: { show: false },
        z: 1
      },
      {
        name: nameGap,
        type: 'line',
        data: props.trend.gap,
        stack: 'gap-band',
        symbol: 'none',
        lineStyle: { opacity: 0 },
        areaStyle: { color: 'rgba(142, 157, 255, 0.28)' },
        z: 1
      },
      {
        name: nameNew,
        type: 'line',
        data: props.trend.cumNew,
        color: '#8e9dff',
        showSymbol: false,
        symbolSize: 6,
        z: 3,
        endLabel: { show: true, formatter: `${nameNew} ${lastNew}`, color: '#8e9dff', fontWeight: 500 },
        // “未关闭积压”标注挂在此系列（未堆叠，坐标即绝对 y 值；配置见 gapMarkPoint）
        markPoint: last > 0 ? gapMarkPoint : undefined
      },
      {
        name: nameRes,
        type: 'line',
        data: props.trend.cumRes,
        color: '#26deca',
        showSymbol: false,
        symbolSize: 6,
        z: 3,
        endLabel: { show: true, formatter: `${nameRes} ${lastRes}`, color: '#26deca', fontWeight: 500 },
        markPoint: endDotMarkPoint('#26deca', lastRes, nameRes)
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
  <div ref="domRef" class="h-360px w-full overflow-hidden" />
</template>
