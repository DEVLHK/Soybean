<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { NButton, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { LIST_VIEW_OPTIONS, SEV_FULL, SORT_OPTIONS } from '../constants';
import { listBugs, listCounts, nudgeTextFor } from '../utils';
import { td } from '../i18n';
import type { Bug, ListView, SortKey } from '../types';

defineOptions({ name: 'BugList' });

const props = defineProps<{ bugs: Bug[] }>();

const listView = defineModel<ListView>('listView', { required: true });
const sortKey = defineModel<SortKey>('sortKey', { required: true });

const message = useMessage();
const copiedId = ref(0);
const fallback = ref('');
let timer = 0;

const counts = computed(() => listCounts(props.bugs));
const rows = computed(() => listBugs(props.bugs, listView.value, sortKey.value));

const viewOptions = computed(() =>
  LIST_VIEW_OPTIONS.map(item => ({
    ...item,
    label: `${item.label} (${counts.value[item.value]})`
  }))
);

function statusType(status: Bug['status']): 'warning' | 'info' | 'success' {
  if (status === '激活') return 'warning';
  if (status === '已关闭') return 'success';
  return 'info';
}

function severityType(severity: Bug['severity']): 'error' | 'warning' | 'default' {
  if (severity === 1) return 'error';
  if (severity === 2) return 'warning';
  return 'default';
}

async function copyNudge(bug: Bug) {
  const text = nudgeTextFor(bug);
  try {
    await navigator.clipboard.writeText(text);
    copiedId.value = bug.id;
    fallback.value = '';
    message.success(td('copied', '已复制'));
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      copiedId.value = 0;
    }, 2000);
  } catch {
    copiedId.value = 0;
    fallback.value = text;
    message.error(td('copyFail', '复制失败，请手动复制下方文案。'));
  }
}

const columns = computed<DataTableColumns<Bug>>(() => [
  {
    title: '编号',
    key: 'id',
    width: 80,
    render: row => `#${row.id}`
  },
  { title: '标题', key: 'title', ellipsis: { tooltip: true }, minWidth: 200 },
  { title: '模块', key: 'module', width: 110 },
  {
    title: '严重',
    key: 'severity',
    width: 100,
    render: row =>
      h(NTag, { type: severityType(row.severity), size: 'small', bordered: false }, () => SEV_FULL[row.severity])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row => h(NTag, { type: statusType(row.status), size: 'small', bordered: false }, () => row.status)
  },
  { title: '指派给', key: 'assignee', width: 150 },
  {
    title: '天数',
    key: 'age',
    width: 80,
    align: 'right',
    render: row => h('span', { class: row.overdue ? 'text-error font-medium' : undefined }, `${row.age} 天`)
  },
  {
    title: td('copy', '催办'),
    key: 'action',
    width: 90,
    render: row =>
      h(NButton, { size: 'tiny', type: 'primary', ghost: true, onClick: () => copyNudge(row) }, () =>
        copiedId.value === row.id ? td('copied', '已复制') : td('copy', '催办')
      )
  }
]);

function rowClassName(row: Bug) {
  return row.overdue ? 'bug-row-overdue' : '';
}
</script>

<template>
  <div class="flex flex-col gap-12px">
    <NSpace align="center" wrap :size="12">
      <NRadioGroup v-model:value="listView" size="small">
        <NRadioButton v-for="item in viewOptions" :key="item.value" :value="item.value" :label="item.label" />
      </NRadioGroup>
      <div class="flex items-center gap-8px">
        <span class="text-12px text-gray-500 dark:text-gray-400">{{ td('sort', '排序') }}</span>
        <NSelect v-model:value="sortKey" class="w-160px" size="small" :options="SORT_OPTIONS" />
      </div>
    </NSpace>

    <NDataTable
      v-if="rows.length"
      :columns="columns"
      :data="rows"
      :bordered="false"
      :single-line="false"
      :row-class-name="rowClassName"
      :scroll-x="980"
      size="small"
    />

    <NAlert v-if="fallback" type="warning" :title="td('copyFail', '复制失败，请手动复制下方文案。')">
      <NInput :value="fallback" type="textarea" readonly :autosize="{ minRows: 3, maxRows: 6 }" />
    </NAlert>
  </div>
</template>

<style scoped>
:deep(.bug-row-overdue td) {
  background-color: rgba(208, 48, 80, 0.06);
}
</style>
