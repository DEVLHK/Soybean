<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { NButton } from 'naive-ui';
import { fetchGetMemberTaskTrend } from '@/service/api';
import { useEcharts } from '@/hooks/common/echarts';
import type { ECOption } from '@/hooks/common/echarts';

defineOptions({ name: 'MemberTaskTrendModal' });

interface Props {
  /** 成员账号（zentao account，查询参数）：从汇总行换算，页面不展示、不可修改 */
  member: string;
  /** 成员姓名（realname）：仅用于弹窗标题展示 */
  memberLabel: string;
  projectExecutionOptions: Api.ProjectManage.ProjectExecutionOption[];
  /** 打开时从汇总搜索框带过来的项目/执行选中值 */
  initialProjectExecutions?: string[];
}

const props = withDefaults(defineProps<Props>(), { initialProjectExecutions: () => [] });

const visible = defineModel<boolean>('show', { default: false });

// ==================== 窗口尺寸：初始占屏幕 50%，可最大化 / 拖拽调整 ====================

const VIEW_MARGIN = 48;
const BOTTOM_MARGIN = 80;
const MODAL_MIN_WIDTH = 560;
const MODAL_MIN_HEIGHT = 360;
const HALF_WIDTH = () => Math.round(window.innerWidth * 0.5);
const HALF_HEIGHT = () => Math.round(window.innerHeight * 0.5);

const modalWidth = ref(HALF_WIDTH());
const modalHeight = ref(HALF_HEIGHT());

function applySize(w: number, h: number) {
  modalWidth.value = Math.min(Math.max(w, MODAL_MIN_WIDTH), window.innerWidth - VIEW_MARGIN);
  modalHeight.value = Math.min(Math.max(h, MODAL_MIN_HEIGHT), window.innerHeight - BOTTOM_MARGIN);
}

const isMaximized = ref(false);

/** 右上角最大化：铺满视口（留边）；再次点击还原为屏幕 50% */
function toggleMaximize() {
  if (isMaximized.value) {
    applySize(HALF_WIDTH(), HALF_HEIGHT());
    isMaximized.value = false;
  } else {
    applySize(window.innerWidth - VIEW_MARGIN, window.innerHeight - BOTTOM_MARGIN);
    isMaximized.value = true;
  }
}

let resizeStart = { x: 0, y: 0, w: 0, h: 0 };

function handleResizeStart(event: MouseEvent) {
  event.preventDefault();
  resizeStart = { x: event.clientX, y: event.clientY, w: modalWidth.value, h: modalHeight.value };
  document.addEventListener('mousemove', handleResizing);
  document.addEventListener('mouseup', handleResizeEnd);
}

function handleResizing(event: MouseEvent) {
  event.preventDefault();
  isMaximized.value = false;
  applySize(resizeStart.w + (event.clientX - resizeStart.x), resizeStart.h + (event.clientY - resizeStart.y));
}

function handleResizeEnd() {
  document.removeEventListener('mousemove', handleResizing);
  document.removeEventListener('mouseup', handleResizeEnd);
}

onBeforeUnmount(() => {
  handleResizeEnd();
});

// ==================== 查询条件 ====================

const pe = ref<string[]>([]);
const dateRange = ref<[number, number] | null>(null);

function formatDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 默认过去一周（含今天，只带日期） */
function defaultRange(): [number, number] {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 6);
  return [start.getTime(), end.getTime()];
}

/** 与搜索框同款拆分：按选项集合区分项目与执行（值一致→项目，否则→执行） */
function splitPe(values: string[]) {
  const projectValues = new Set(props.projectExecutionOptions.map(o => String(o.value)));
  const projectIds: string[] = [];
  const executionIds: string[] = [];
  for (const v of values) {
    if (props.projectExecutionOptions.length === 0 || projectValues.has(v)) projectIds.push(v);
    else executionIds.push(v);
  }
  return { projectIds, executionIds };
}

// ==================== 趋势数据与折线图 ====================

const trendPoints = ref<Api.ProjectManage.MemberTaskTrendPoint[]>([]);
const trendLoading = ref(false);

async function loadTrend() {
  trendLoading.value = true;

  const { projectIds, executionIds } = splitPe(pe.value);
  const { data, error } = await fetchGetMemberTaskTrend({
    member: props.member,
    projectIds: projectIds.length ? projectIds.join(',') : undefined,
    executionIds: executionIds.length ? executionIds.join(',') : undefined,
    startDate: dateRange.value ? formatDate(new Date(dateRange.value[0])) : undefined,
    endDate: dateRange.value ? formatDate(new Date(dateRange.value[1])) : undefined
  });
  trendLoading.value = false;

  if (!error && data) {
    trendPoints.value = [...data.records].sort((a, b) => a.date.localeCompare(b.date));
  }
}

function handleSearch() {
  loadTrend();
}

/** 项目/执行值变化：仅清空（点清除图标）时立即查询；勾选变更在失焦后查询 */
function handlePeChange(value: string[] | null) {
  if (!value?.length) {
    handleSearch();
  }
}

function handleReset() {
  pe.value = [...props.initialProjectExecutions];
  dateRange.value = defaultRange();
  handleSearch();
}

const seriesMeta = [
  { key: 'completed' as const, name: '任务完成数', color: '#18a058' },
  { key: 'overdue' as const, name: '任务逾期数', color: '#d03050' },
  { key: 'uncompleted' as const, name: '任务未完成数', color: '#2080f0' }
];

function makeOptions(): ECOption {
  const dates = trendPoints.value.map(p => p.date);

  return {
    tooltip: { trigger: 'axis' },
    legend: { data: seriesMeta.map(s => s.name), top: 0 },
    grid: { left: 48, right: 28, bottom: 28, top: 40 },
    xAxis: { type: 'category', boundaryGap: false, data: dates },
    yAxis: { type: 'value', min: 0 },
    series: seriesMeta.map(s => ({
      name: s.name,
      type: 'line' as const,
      smooth: true,
      showSymbol: trendPoints.value.length <= 15,
      symbolSize: 6,
      color: s.color,
      data: trendPoints.value.map(p => p[s.key])
    }))
  };
}

const { domRef, updateOptions } = useEcharts(() => makeOptions());

watch(
  trendPoints,
  () => {
    updateOptions(() => makeOptions());
  },
  { deep: true }
);

// 打开时：项目/执行带入、日期默认过去一周，并立即查询
watch(visible, val => {
  if (val) {
    pe.value = [...props.initialProjectExecutions];
    dateRange.value = defaultRange();
    handleSearch();
  }
});
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="`任务趋势 - ${memberLabel}`"
    class="member-task-trend-modal relative"
    :style="{ width: `${modalWidth}px`, height: `${modalHeight}px` }"
    :content-style="{ overflow: 'hidden' }"
    :mask-closable="false"
    :close-on-esc="false"
    display-directive="show"
  >
    <template #header-extra>
      <!-- 最大化按钮（无边框） -->
      <NButton quaternary circle size="small" :title="isMaximized ? '还原' : '最大化'" @click="toggleMaximize">
        <template #icon>
          <icon-ic-round-crop-free class="text-16px" />
        </template>
      </NButton>
    </template>

    <!-- 查询条件：失焦 / 重置自动查询（无查询按钮） -->
    <div class="mb-12px flex flex-wrap items-center gap-12px">
      <span class="whitespace-nowrap text-14px">项目/执行</span>
      <NCascader
        v-model:value="pe"
        multiple
        check-strategy="all"
        clearable
        filterable
        :max-tag-count="2"
        :options="projectExecutionOptions"
        placeholder="全部项目"
        class="w-260px"
        size="small"
        @blur="handleSearch"
        @update:value="handlePeChange"
      />
      <span class="whitespace-nowrap text-14px">时间区域</span>
      <NDatePicker
        v-model:value="dateRange"
        type="daterange"
        clearable
        class="w-240px"
        size="small"
        @blur="handleSearch"
        @update:value="handleSearch"
      />
      <NButton size="small" @click="handleReset">重置</NButton>
    </div>

    <!--
 折线图（legend 点击可控制每条线显隐）；加载时覆盖 loading 层。
         容器用确定像素高度（弹窗高度 - 查询行），不依赖 flex 高度链 
-->
    <div class="relative w-full overflow-hidden" :style="{ height: `${Math.max(modalHeight - 150, 220)}px` }">
      <div ref="domRef" class="h-full w-full" />
      <div v-if="trendLoading" class="absolute inset-0 z-10 flex-center bg-white/70 dark:bg-black/50">
        <NSpin size="medium" />
      </div>
      <NEmpty
        v-if="!trendLoading && !trendPoints.length"
        class="absolute inset-0 mt-40px"
        description="统计日期范围内无快照数据（当日不并入，仅统计有快照的日期）"
      />
    </div>

    <!-- 右下角拖拽手柄：改变窗口大小 -->
    <div
      class="absolute bottom-4px right-4px flex cursor-nwse-resize items-center justify-center opacity-40 hover:opacity-90"
      title="拖拽调整窗口大小"
      @mousedown="handleResizeStart"
    >
      <div class="h-0 w-0 border-b-10px border-l-10px border-b-gray-400 border-l-transparent" />
    </div>
  </NModal>
</template>

<style scoped></style>
