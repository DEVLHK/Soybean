<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { NButton, NPopconfirm, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import dayjs from 'dayjs';
import type { HolidayItemRecord } from '@/service/api/country-holiday';

defineOptions({ name: 'HolidayCalendarBoard' });

const props = defineProps<{
  year: number;
  items: HolidayItemRecord[];
  loading?: boolean;
  showSourceColumn?: boolean;
}>();

const emit = defineEmits<{
  (e: 'addDate', dateStr: string): void;
  (e: 'editItem', item: HolidayItemRecord): void;
  (e: 'deleteItem', item: HolidayItemRecord): void;
}>();

const viewMode = ref<'year' | 'month' | 'week' | 'list'>('year');
const focusMonth = ref<number>(new Date().getMonth()); // 0..11
const focusDate = ref<string>(dayjs().format('YYYY-MM-DD'));

watch(
  () => props.year,
  y => {
    const today = dayjs();
    if (today.year() === y) {
      focusMonth.value = today.month();
      focusDate.value = today.format('YYYY-MM-DD');
    } else {
      focusMonth.value = 0;
      focusDate.value = `${y}-01-01`;
    }
  },
  { immediate: true }
);

const itemMap = computed(() => {
  const m = new Map<string, HolidayItemRecord>();
  for (const it of props.items) {
    m.set(it.holidayDate, it);
  }
  return m;
});

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

function badgeMeta(item?: HolidayItemRecord) {
  if (!item) return null;
  if (item.holidayType === 'makeup' || item.iconType === 'work') {
    return { text: '班', bg: '#fef3c7', color: '#b45309', border: '#fcd34d', tagType: 'warning' as const };
  }
  if (item.holidayType === 'festival' || item.iconType === 'festival') {
    return { text: '节', bg: '#ede9fe', color: '#6d28d9', border: '#c4b5fd', tagType: 'info' as const };
  }
  if (item.holidayType === 'custom' || item.iconType === 'custom') {
    return { text: '假', bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc', tagType: 'info' as const };
  }
  return { text: '休', bg: '#fee2e2', color: '#dc2626', border: '#fca5a5', tagType: 'error' as const };
}

function sourceLabel(src: string) {
  const map: Record<string, { label: string; type: 'default' | 'info' | 'warning' | 'success' }> = {
    public: { label: '公众假期', type: 'info' },
    modified: { label: '已修改', type: 'warning' },
    custom: { label: '项目自定义', type: 'success' },
    sync_cn: { label: '自动同步', type: 'info' },
    excel: { label: 'Excel导入', type: 'success' },
    manual: { label: '手工录入', type: 'default' }
  };
  return map[src] || { label: src || '手工', type: 'default' };
}

interface DayCell {
  dateStr: string;
  dayNum: number;
  inMonth: boolean;
  isWeekend: boolean;
  isToday: boolean;
  item?: HolidayItemRecord;
}

function buildMonthGrid(year: number, monthIdx: number): DayCell[] {
  const first = dayjs(new Date(year, monthIdx, 1));
  const startOffset = (first.day() + 6) % 7; // Monday = 0
  const start = first.subtract(startOffset, 'day');
  const todayStr = dayjs().format('YYYY-MM-DD');
  const cells: DayCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const d = start.add(i, 'day');
    const dateStr = d.format('YYYY-MM-DD');
    const dow = d.day();
    cells.push({
      dateStr,
      dayNum: d.date(),
      inMonth: d.month() === monthIdx,
      isWeekend: dow === 0 || dow === 6,
      isToday: dateStr === todayStr,
      item: itemMap.value.get(dateStr)
    });
  }
  return cells;
}

const yearMonths = computed(() =>
  Array.from({ length: 12 }, (_, m) => ({
    monthIdx: m,
    label: `${m + 1}月`,
    cells: buildMonthGrid(props.year, m)
  }))
);

const monthCells = computed(() => buildMonthGrid(props.year, focusMonth.value));

const weekCells = computed<DayCell[]>(() => {
  const cur = dayjs(focusDate.value);
  const startOffset = (cur.day() + 6) % 7;
  const monday = cur.subtract(startOffset, 'day');
  const todayStr = dayjs().format('YYYY-MM-DD');
  return Array.from({ length: 7 }, (_, i) => {
    const d = monday.add(i, 'day');
    const dateStr = d.format('YYYY-MM-DD');
    const dow = d.day();
    return {
      dateStr,
      dayNum: d.date(),
      inMonth: d.year() === props.year,
      isWeekend: dow === 0 || dow === 6,
      isToday: dateStr === todayStr,
      item: itemMap.value.get(dateStr)
    };
  });
});

function shiftMonth(delta: number) {
  const next = focusMonth.value + delta;
  if (next >= 0 && next <= 11) focusMonth.value = next;
}

function shiftWeek(delta: number) {
  const next = dayjs(focusDate.value).add(delta * 7, 'day');
  if (next.year() === props.year) {
    focusDate.value = next.format('YYYY-MM-DD');
  }
}

function handleDayClick(cell: DayCell) {
  if (cell.item) emit('editItem', cell.item);
  else emit('addDate', cell.dateStr);
}

function jumpToMonth(m: number) {
  focusMonth.value = m;
  viewMode.value = 'month';
}

const listColumns = computed<DataTableColumns<HolidayItemRecord>>(() => {
  const cols: DataTableColumns<HolidayItemRecord> = [
    { title: '日期', key: 'holidayDate', width: 120 },
    {
      title: '星期',
      key: 'dow',
      width: 80,
      render: r => `周${WEEKDAYS[(dayjs(r.holidayDate).day() + 6) % 7]}`
    },
    { title: '假期名称', key: 'name', width: 180 },
    {
      title: '类型',
      key: 'holidayType',
      width: 110,
      render: r => {
        const meta = badgeMeta(r);
        return h(
          NTag,
          { size: 'small', bordered: false, type: meta?.tagType || 'default' },
          () => `${meta?.text || ''} · ${r.holidayType}`
        );
      }
    }
  ];
  if (props.showSourceColumn) {
    cols.push({
      title: '来源',
      key: 'source',
      width: 110,
      render: r => {
        const s = sourceLabel(r.source);
        return h(NTag, { size: 'small', bordered: false, type: s.type }, () => s.label);
      }
    });
  }
  cols.push(
    { title: '备注', key: 'remark', ellipsis: { tooltip: true } },
    {
      title: '操作',
      key: 'actions',
      width: 130,
      render: r =>
        h(NSpace, { size: 6 }, () => [
          h(
            NButton,
            { size: 'tiny', type: 'primary', quaternary: true, onClick: () => emit('editItem', r) },
            () => '编辑'
          ),
          h(
            NPopconfirm,
            { onPositiveClick: () => emit('deleteItem', r) },
            {
              trigger: () => h(NButton, { size: 'tiny', type: 'error', quaternary: true }, () => '删除'),
              default: () => `确认删除 ${r.holidayDate}（${r.name}）吗？`
            }
          )
        ])
    }
  );
  return cols;
});
</script>

<template>
  <div class="flex-col gap-12px">
    <div class="flex-y-center flex-wrap justify-between gap-10px">
      <div class="flex-y-center gap-8px">
        <NRadioGroup v-model:value="viewMode" size="small">
          <NRadioButton value="year">年视图 (12月)</NRadioButton>
          <NRadioButton value="month">月视图</NRadioButton>
          <NRadioButton value="week">周视图</NRadioButton>
          <NRadioButton value="list">列表 ({{ items.length }})</NRadioButton>
        </NRadioGroup>

        <template v-if="viewMode === 'month'">
          <NButton size="tiny" quaternary :disabled="focusMonth <= 0" @click="shiftMonth(-1)">‹ 上月</NButton>
          <span class="text-14px font-600">{{ year }}年 {{ focusMonth + 1 }}月</span>
          <NButton size="tiny" quaternary :disabled="focusMonth >= 11" @click="shiftMonth(1)">下月 ›</NButton>
        </template>

        <template v-if="viewMode === 'week'">
          <NButton size="tiny" quaternary @click="shiftWeek(-1)">‹ 上周</NButton>
          <span class="text-13px font-600">{{ weekCells[0]?.dateStr }} ~ {{ weekCells[6]?.dateStr }}</span>
          <NButton size="tiny" quaternary @click="shiftWeek(1)">下周 ›</NButton>
        </template>
      </div>

      <div class="flex-y-center gap-10px text-12px text-#64748b">
        <span class="inline-flex items-center gap-4px">
          <span
            class="inline-block h-14px w-14px rounded-3px bg-#fee2e2 text-center text-10px text-#dc2626 font-600 leading-14px"
          >
            休
          </span>
          法定假期
        </span>
        <span class="inline-flex items-center gap-4px">
          <span
            class="inline-block h-14px w-14px rounded-3px bg-#fef3c7 text-center text-10px text-#b45309 font-600 leading-14px"
          >
            班
          </span>
          调休补班
        </span>
        <span class="inline-flex items-center gap-4px">
          <span
            class="inline-block h-14px w-14px rounded-3px bg-#ede9fe text-center text-10px text-#6d28d9 font-600 leading-14px"
          >
            节
          </span>
          宗教/节日
        </span>
        <span class="inline-flex items-center gap-4px">
          <span
            class="inline-block h-14px w-14px rounded-3px bg-#e0f2fe text-center text-10px text-#0369a1 font-600 leading-14px"
          >
            假
          </span>
          自定义假期
        </span>
      </div>
    </div>

    <NSpin :show="Boolean(loading)">
      <!-- Year View: 4x3 Apple Calendar Grid -->
      <div v-if="viewMode === 'year'" class="grid grid-cols-1 gap-12px md:grid-cols-3 xl:grid-cols-4">
        <div
          v-for="m in yearMonths"
          :key="m.monthIdx"
          class="rounded-8px border border-#e2e8f0 bg-white p-10px dark:border-#334155 dark:bg-#1e293b"
        >
          <div class="mb-6px flex-y-center justify-between">
            <span class="cursor-pointer text-13px font-600 hover:text-primary" @click="jumpToMonth(m.monthIdx)">
              {{ m.label }}
            </span>
            <span class="text-11px text-#94a3b8">点击月份放大</span>
          </div>
          <div class="grid grid-cols-7 gap-2px text-center text-11px text-#94a3b8">
            <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
          </div>
          <div class="mt-4px grid grid-cols-7 gap-2px">
            <NTooltip v-for="cell in m.cells" :key="cell.dateStr" :disabled="!cell.item">
              <template #trigger>
                <div
                  class="relative h-26px flex flex-col items-center justify-center rounded-4px text-11px transition-colors"
                  :class="[
                    cell.inMonth
                      ? 'cursor-pointer hover:bg-#f1f5f9 dark:hover:bg-#334155'
                      : 'opacity-25 pointer-events-none',
                    cell.isToday ? 'ring-1 ring-primary font-700' : '',
                    cell.isWeekend && cell.inMonth && !cell.item ? 'text-#94a3b8' : ''
                  ]"
                  :style="
                    cell.item && cell.inMonth
                      ? {
                          backgroundColor: badgeMeta(cell.item)?.bg,
                          color: badgeMeta(cell.item)?.color,
                          fontWeight: 600
                        }
                      : undefined
                  "
                  @click="cell.inMonth && handleDayClick(cell)"
                >
                  <span>{{ cell.dayNum }}</span>
                </div>
              </template>
              <div v-if="cell.item">
                <div class="font-600">{{ cell.item.holidayDate }} · {{ cell.item.name }}</div>
                <div v-if="cell.item.remark" class="text-11px opacity-85">{{ cell.item.remark }}</div>
              </div>
            </NTooltip>
          </div>
        </div>
      </div>

      <!-- Month View -->
      <div
        v-else-if="viewMode === 'month'"
        class="rounded-8px border border-#e2e8f0 bg-white dark:border-#334155 dark:bg-#1e293b"
      >
        <div
          class="grid grid-cols-7 border-b border-#e2e8f0 py-8px text-center text-12px text-#64748b font-600 dark:border-#334155"
        >
          <div v-for="w in WEEKDAYS" :key="w">周{{ w }}</div>
        </div>
        <div class="grid grid-cols-7">
          <div
            v-for="cell in monthCells"
            :key="cell.dateStr"
            class="min-h-86px cursor-pointer border-b border-r border-#f1f5f9 p-6px transition-colors hover:bg-#f8fafc dark:border-#334155 dark:hover:bg-#334155/40"
            :class="[!cell.inMonth ? 'opacity-35' : '']"
            @click="handleDayClick(cell)"
          >
            <div class="flex-y-center justify-between">
              <span
                class="inline-flex h-22px w-22px items-center justify-center rounded-full text-12px"
                :class="[cell.isToday ? 'bg-primary text-white font-700' : cell.isWeekend ? 'text-#94a3b8' : '']"
              >
                {{ cell.dayNum }}
              </span>
              <span
                v-if="cell.item"
                class="rounded-4px px-4px py-1px text-10px font-600"
                :style="{
                  backgroundColor: badgeMeta(cell.item)?.bg,
                  color: badgeMeta(cell.item)?.color
                }"
              >
                {{ badgeMeta(cell.item)?.text }}
              </span>
            </div>
            <div
              v-if="cell.item"
              class="mt-6px truncate rounded-4px px-5px py-2px text-11px font-500"
              :style="{
                backgroundColor: badgeMeta(cell.item)?.bg,
                color: badgeMeta(cell.item)?.color
              }"
            >
              {{ cell.item.name }}
            </div>
          </div>
        </div>
      </div>

      <!-- Week View -->
      <div v-else-if="viewMode === 'week'" class="grid grid-cols-7 gap-8px">
        <div
          v-for="(cell, idx) in weekCells"
          :key="cell.dateStr"
          class="min-h-160px cursor-pointer rounded-8px border border-#e2e8f0 bg-white p-10px transition-colors hover:border-primary dark:border-#334155 dark:bg-#1e293b"
          @click="handleDayClick(cell)"
        >
          <div class="mb-8px flex-y-center justify-between">
            <span class="text-12px text-#64748b">周{{ WEEKDAYS[idx] }}</span>
            <span class="text-13px font-600" :class="cell.isToday ? 'text-primary' : ''">
              {{ cell.dateStr.slice(5) }}
            </span>
          </div>
          <div
            v-if="cell.item"
            class="rounded-6px p-8px"
            :style="{
              backgroundColor: badgeMeta(cell.item)?.bg,
              color: badgeMeta(cell.item)?.color
            }"
          >
            <div class="text-12px font-700">[{{ badgeMeta(cell.item)?.text }}] {{ cell.item.name }}</div>
            <div v-if="cell.item.remark" class="mt-4px text-11px opacity-85">{{ cell.item.remark }}</div>
          </div>
          <div v-else class="mt-24px text-center text-11px text-#94a3b8">点击添加假期</div>
        </div>
      </div>

      <!-- List View -->
      <NDataTable
        v-else
        :columns="listColumns"
        :data="items"
        :row-key="r => r.id"
        size="small"
        :pagination="{ pageSize: 20 }"
      />
    </NSpin>
  </div>
</template>
