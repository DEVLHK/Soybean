<script setup lang="tsx">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import type { DataTableColumns } from 'naive-ui';
import { $t } from '@/locales';
import { useProjectPlanStore } from '@/store/modules/project-plan';

defineOptions({ name: 'PlanBaselineCompareTable' });

const store = useProjectPlanStore();
const { compare } = storeToRefs(store);

interface Row {
  kind: string;
  code: string;
  name: string;
  bStart: string;
  cStart: string;
  dStart: string;
  bEnd: string;
  cEnd: string;
  dEnd: string;
  bEst: string;
  cEst: string;
  dEst: string;
  actual: string;
}

function offsetText(days?: number | null, missing?: unknown, missing2?: unknown): string {
  if (days === null || days === undefined || missing === null || missing2 === null) return '—';
  if (days === 0) return '0';
  return `${days > 0 ? '+' : ''}${days} ${$t('page.projectManage.projectPlan.compare.dayUnit')}`;
}

function hoursText(hours?: number | null, missing?: unknown, missing2?: unknown): string {
  if (hours === null || hours === undefined || missing === null || missing2 === null) return '—';
  if (hours === 0) return '0';
  return `${hours > 0 ? '+' : ''}${hours}h`;
}

function dateText(value?: string | null): string {
  return value ?? '—';
}

function hoursNum(value?: number | null): string {
  return value === null || value === undefined ? '—' : value.toFixed(1);
}

const rows = computed<Row[]>(() =>
  (compare.value?.rows ?? []).map(r => ({
    kind: r.kind,
    code: r.code ?? '',
    name: r.name,
    bStart: dateText(r.bStart),
    cStart: dateText(r.cStart),
    dStart: offsetText(r.dStartDays, r.bStart, r.cStart),
    bEnd: dateText(r.bEnd),
    cEnd: dateText(r.cEnd),
    dEnd: offsetText(r.dEndDays, r.bEnd, r.cEnd),
    bEst: hoursNum(r.bEst),
    cEst: hoursNum(r.cEst),
    dEst: hoursText(r.dEst, r.bEst, r.cEst),
    actual: r.kind === 'removed' ? '—' : hoursNum(r.actualHours)
  }))
);

function kindText(kind: string) {
  return $t(`page.projectManage.projectPlan.compare.${kind}` as App.I18n.I18nKey);
}

function kindClass(kind: string) {
  switch (kind) {
    case 'added':
      return 'text-success font-600';
    case 'removed':
      return 'text-error font-600';
    case 'changed':
      return 'text-warning font-600';
    default:
      return 'op-60';
  }
}

const columns = computed<DataTableColumns<Row>>(() => [
  {
    title: $t('page.projectManage.projectPlan.compare.kind'),
    key: 'kind',
    width: 80,
    render: (row: Row) => <span class={kindClass(row.kind)}>{kindText(row.kind)}</span>
  },
  { title: $t('page.projectManage.projectPlan.compare.code'), key: 'code', width: 70 },
  { title: $t('page.projectManage.projectPlan.compare.name'), key: 'name', align: 'left', ellipsis: { tooltip: true } },
  { title: $t('page.projectManage.projectPlan.compare.bStart'), key: 'bStart', width: 100 },
  { title: $t('page.projectManage.projectPlan.compare.cStart'), key: 'cStart', width: 100 },
  {
    title: $t('page.projectManage.projectPlan.compare.dStart'),
    key: 'dStart',
    width: 90,
    render: (row: Row) => <span class={row.dStart.startsWith('+') ? 'text-warning' : ''}>{row.dStart}</span>
  },
  { title: $t('page.projectManage.projectPlan.compare.bEnd'), key: 'bEnd', width: 100 },
  { title: $t('page.projectManage.projectPlan.compare.cEnd'), key: 'cEnd', width: 100 },
  {
    title: $t('page.projectManage.projectPlan.compare.dEnd'),
    key: 'dEnd',
    width: 90,
    render: (row: Row) => <span class={row.dEnd.startsWith('+') ? 'text-warning' : ''}>{row.dEnd}</span>
  },
  { title: $t('page.projectManage.projectPlan.compare.bEst'), key: 'bEst', width: 90 },
  { title: $t('page.projectManage.projectPlan.compare.cEst'), key: 'cEst', width: 90 },
  {
    title: $t('page.projectManage.projectPlan.compare.dEst'),
    key: 'dEst',
    width: 90,
    render: (row: Row) => (
      <span class={row.dEst.startsWith('+') ? 'text-error' : row.dEst.startsWith('-') ? 'text-success' : ''}>
        {row.dEst}
      </span>
    )
  },
  { title: $t('page.projectManage.projectPlan.compare.actual'), key: 'actual', width: 90 }
]);

const summaryText = computed(() => {
  const s = compare.value?.summary;
  if (!s) return '';
  return $t('page.projectManage.projectPlan.compare.summary')
    .replace('{added}', String(s.added))
    .replace('{removed}', String(s.removed))
    .replace('{changed}', String(s.changed))
    .replace('{same}', String(s.same));
});
</script>

<template>
  <div v-if="compare" class="flex flex-col gap-8px">
    <div class="text-13px font-600">
      {{ compare.baseline.verLabel }} {{ compare.baseline.name }} ·
      <span class="op-60">{{ summaryText }}</span>
    </div>
    <NDataTable
      size="small"
      :single-line="false"
      :scroll-x="1240"
      :columns="columns"
      :data="rows"
      :row-key="(row: Row) => `${row.kind}-${row.code}`"
    />
  </div>
</template>

<style scoped></style>
