<script setup lang="ts">
/**
 * 统计页签·人数占比环形图（DESIGN §14.4 / UI-SPEC §12.4）：
 * useEcharts pie（radius 52%-87%，240×240，12 点方向顺时针），自绘图例（色块 + 名称 n 人 · xx.x%）；
 * 悬停改圆心并变淡其他块；点击块或图例 → emit('select')，由父级切换选中（再点一次取消）。
 */
import { computed, ref, watch } from 'vue';
import type { ECElementEvent } from 'echarts/core';
import { $t } from '@/locales';
import { useThemeStore } from '@/store/modules/theme';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';
import type { DonutSlice } from '../shared/stats';

defineOptions({ name: 'ProjectMemberStatsDonut' });

interface Props {
  slices: DonutSlice[];
  /** 分母 = 投入在职人数（圆心默认数字与百分比基数） */
  total: number;
  /** 当前选中的块 key（null = 无选中） */
  selected: string | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'select', key: string): void;
}>();

const themeStore = useThemeStore();

const hoverKey = ref<string | null>(null);
const activeKey = computed(() => hoverKey.value ?? props.selected);

const sliceMap = computed(() => new Map(props.slices.map(s => [s.key, s])));

function pctOf(value: number): string {
  return props.total > 0 ? ((value / props.total) * 100).toFixed(1) : '0.0';
}

function buildOption(): ECOption {
  const cardBg = themeStore.darkMode ? '#1c1c1c' : '#ffffff';
  return {
    tooltip: {
      trigger: 'item',
      confine: true,
      formatter: params => {
        if (Array.isArray(params)) return '';
        const slice = sliceMap.value.get(String(params.name));
        if (!slice) return '';
        const lines = [
          `<span style="font-weight:600">${slice.name}</span>`,
          $t('page.projectManage.projectMember.stats.valueText', { n: slice.value, pct: pctOf(slice.value) })
        ];
        if (slice.detail) {
          lines.push(`<span style="opacity:.65">${slice.detail}</span>`);
        }
        return lines.join('<br/>');
      }
    },
    series: [
      {
        type: 'pie',
        radius: ['52%', '87%'],
        center: ['50%', '50%'],
        startAngle: 90,
        avoidLabelOverlap: false,
        selectedMode: false,
        label: { show: false },
        labelLine: { show: false },
        emphasis: { scale: false, itemStyle: { borderWidth: 3 } },
        itemStyle: { borderColor: cardBg, borderWidth: 2 },
        data: props.slices.map(s => ({
          name: s.key,
          value: s.value,
          itemStyle: { color: s.color, opacity: activeKey.value && activeKey.value !== s.key ? 0.45 : 1 }
        }))
      }
    ]
  };
}

const { domRef, chart, updateOptions } = useEcharts<ECOption>(buildOption);

watch(chart, instance => {
  if (!instance) return;
  instance.on('click', (params: ECElementEvent) => {
    if (params.seriesType !== 'pie') return;
    emit('select', String(params.name));
  });
  instance.on('mouseover', (params: ECElementEvent) => {
    if (params.seriesType !== 'pie') return;
    hoverKey.value = String(params.name);
  });
  instance.on('mouseout', () => {
    hoverKey.value = null;
  });
});

watch(
  [() => props.slices, () => props.selected, () => themeStore.darkMode],
  async () => {
    await updateOptions(() => buildOption());
  },
  { deep: true }
);

// 圆心：默认总人数 + 「投入在职人数」；悬停/选中改为该块人数和名称（超 9 字截断）
const centerNum = computed(() => {
  const slice = activeKey.value ? sliceMap.value.get(activeKey.value) : null;
  return slice ? String(slice.value) : String(props.total);
});

const centerLabel = computed(() => {
  const slice = activeKey.value ? sliceMap.value.get(activeKey.value) : null;
  if (!slice) return $t('page.projectManage.projectMember.stats.donutCenterLabel');
  return slice.name.length > 9 ? `${slice.name.slice(0, 9)}…` : slice.name;
});
</script>

<template>
  <div class="flex flex-col gap-8px">
    <div class="relative flex justify-center">
      <div ref="domRef" class="h-240px w-240px" />
      <div class="donut-center pointer-events-none">
        <div class="donut-center-num">{{ centerNum }}</div>
        <div class="donut-center-label op-60">{{ centerLabel }}</div>
      </div>
    </div>
    <div class="donut-legend">
      <button
        v-for="slice in slices"
        :key="slice.key"
        type="button"
        class="donut-legend-item"
        :class="{
          'donut-legend-active': selected === slice.key,
          'donut-legend-dim': activeKey !== null && activeKey !== slice.key
        }"
        @click="emit('select', slice.key)"
      >
        <i class="donut-swatch" :style="{ background: slice.color }" />
        <span>
          {{ slice.name }}
          {{ $t('page.projectManage.projectMember.stats.valueText', { n: slice.value, pct: pctOf(slice.value) }) }}
        </span>
      </button>
    </div>
    <div class="donut-note op-60">
      {{ $t('page.projectManage.projectMember.stats.donutNote') }}
    </div>
  </div>
</template>

<style scoped>
.donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.donut-center-num {
  font-size: 22px;
  font-weight: 600;
}
.donut-center-label {
  font-size: 12px;
}
.donut-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px 14px;
}
.donut-legend-item {
  display: inline-flex;
  align-items: center;
  padding: 0;
  font-size: 12px;
  line-height: 16.6px;
  color: inherit;
  cursor: pointer;
  background: none;
  border: none;
}
.donut-legend-active {
  font-weight: 600;
}
.donut-legend-dim {
  opacity: 0.55;
}
.donut-swatch {
  width: 10px;
  height: 10px;
  margin-right: 6px;
  border-radius: 2px;
}
.donut-note {
  font-size: 12px;
  line-height: 16.6px;
  text-align: center;
}
</style>
