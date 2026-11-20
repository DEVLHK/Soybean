<script setup lang="tsx">
import { computed } from 'vue';
import { $t } from '@/locales';

defineOptions({
  name: 'CompareSummaryTable'
});

interface Props {
  compare: Api.DeptSkill.DeptCompare | null;
}

const props = defineProps<Props>();

interface CompareRow {
  deptId: number;
  deptName: string;
  headcount: number;
  values: Record<string, number | null>;
}

const columns = computed<NaiveUI.TableColumn<CompareRow>[]>(() => {
  const baseColumns: NaiveUI.TableColumn<CompareRow>[] = [
    {
      key: 'deptName',
      title: $t('page.deptSkill.common.dept'),
      align: 'left',
      minWidth: 140,
      fixed: 'left'
    },
    {
      key: 'headcount',
      title: $t('page.deptSkill.compare.headcount'),
      align: 'center',
      width: 90
    }
  ];

  const categoryColumns = (props.compare?.categories ?? []).map(category => ({
    key: `${category.id}`,
    title: `${category.name}（${$t('page.deptSkill.common.avgLevel')}）`,
    align: 'center' as const,
    minWidth: 120,
    render: (row: CompareRow) => {
      const value = row.values[`${category.id}`];
      return value === null || value === undefined ? (
        <span class="text-gray-400">{$t('page.deptSkill.compare.noData')}</span>
      ) : (
        <span>{value}</span>
      );
    }
  }));

  return [...baseColumns, ...categoryColumns];
});

const rows = computed<CompareRow[]>(() => props.compare?.departments ?? []);
</script>

<template>
  <NDataTable :columns="columns" :data="rows" size="small" :row-key="row => row.deptId" :scroll-x="800" />
</template>

<style scoped></style>
