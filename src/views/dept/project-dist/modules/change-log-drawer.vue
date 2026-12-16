<script setup lang="tsx">
/** 变更记录抽屉：按成员筛选 + 分页；来源列区分 编辑 / 初始化 / 员工删除 */
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchProjectDistChangeLog } from '@/service/api';
import { $t } from '@/locales';
import { useDeptProjectDistStore } from '@/store/modules/dept-project-dist';

defineOptions({ name: 'ChangeLogDrawer' });

const visible = defineModel<boolean>('visible', { default: false });

const store = useDeptProjectDistStore();

const searchParams = reactive({
  employeeId: null as number | null,
  current: 1,
  size: 20
});

const logs = ref<Api.DeptProjectDist.ChangeLogItem[]>([]);
const total = ref(0);
const loading = ref(false);

const employeeOptions = computed(() =>
  store.employees.map(emp => ({ label: `${emp.empName}（${emp.empNo}）`, value: emp.employeeId }))
);

const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [20, 50, 100],
  onChange: (page: number) => {
    searchParams.current = page;
    void loadLogs();
  },
  onUpdatePageSize: (pageSize: number) => {
    searchParams.size = pageSize;
    searchParams.current = 1;
    void loadLogs();
  }
});

async function loadLogs() {
  loading.value = true;
  const resp = await fetchProjectDistChangeLog({
    employeeId: searchParams.employeeId,
    current: searchParams.current,
    size: searchParams.size
  });
  loading.value = false;
  if (!resp.error && resp.data) {
    logs.value = resp.data.records;
    total.value = resp.data.total;
    pagination.itemCount = resp.data.total;
    pagination.page = searchParams.current;
    pagination.pageSize = searchParams.size;
  }
}

function sourceLabel(source: Api.DeptProjectDist.ChangeSource) {
  switch (source) {
    case 'INIT':
      return $t('page.deptProjectDist.sourceInit');
    case 'EMP_DELETE':
      return $t('page.deptProjectDist.sourceEmpDelete');
    default:
      return $t('page.deptProjectDist.sourceEdit');
  }
}

function sourceTagType(source: Api.DeptProjectDist.ChangeSource) {
  if (source === 'INIT') return 'info';
  if (source === 'EMP_DELETE') return 'warning';
  return 'success';
}

function formatBpCell(bp: number | null) {
  if (bp === null || bp === 0) return '—';
  const percent = bp / 100;
  return `${Number.isInteger(percent) ? percent : Number(percent.toFixed(2))}%`;
}

const columns = computed<DataTableColumns<Api.DeptProjectDist.ChangeLogItem>>(() => [
  { key: 'createdAt', title: $t('page.deptProjectDist.colTime'), width: 225, align: 'left' },
  { key: 'actorName', title: $t('page.deptProjectDist.colActor'), width: 150, align: 'right' },
  {
    key: 'batchId',
    title: $t('page.deptProjectDist.colBatch'),
    width: 150,
    align: 'right',
    ellipsis: { tooltip: true },
    render: row => row.batchId.slice(0, 8)
  },
  { key: 'empName', title: $t('page.deptProjectDist.member'), width: 150, align: 'right' },
  {
    key: 'projectName',
    title: $t('page.deptProject.colName'),
    width: 150,
    align: 'right',
    ellipsis: { tooltip: true }
  },
  {
    key: 'oldRatioBp',
    title: $t('page.deptProjectDist.colOld'),
    width: 150,
    align: 'right',
    render: row => formatBpCell(row.oldRatioBp)
  },
  {
    key: 'newRatioBp',
    title: $t('page.deptProjectDist.colNew'),
    width: 150,
    align: 'right',
    render: row => formatBpCell(row.newRatioBp)
  },
  {
    key: 'source',
    title: $t('page.deptProjectDist.colSource'),
    width: 150,
    align: 'right',
    render: row => (
      <NTag type={sourceTagType(row.source)} size="small">
        {sourceLabel(row.source)}
      </NTag>
    )
  }
]);

watch(visible, val => {
  if (val) {
    searchParams.current = 1;
    void loadLogs();
  }
});

watch(
  () => searchParams.employeeId,
  () => {
    searchParams.current = 1;
    void loadLogs();
  }
);

defineExpose({ loadLogs });
</script>

<template>
  <NDrawer v-model:show="visible" :width="920">
    <NDrawerContent :title="$t('page.deptProjectDist.changeLog')" closable>
      <div class="mb-12px flex items-center gap-12px">
        <NSelect
          v-model:value="searchParams.employeeId"
          class="w-260px"
          clearable
          filterable
          :options="employeeOptions"
          :placeholder="$t('page.deptProjectDist.filterByMember')"
        />
        <NButton size="small" @click="loadLogs">{{ $t('common.search') }}</NButton>
      </div>
      <div class="mb-8px text-12px op-60">{{ $t('page.deptProjectDist.changeLogNote') }}</div>
      <NDataTable
        :columns="columns"
        :data="logs"
        :loading="loading"
        size="small"
        :scroll-x="1230"
        :row-key="(row: Api.DeptProjectDist.ChangeLogItem) => row.id"
        :pagination="pagination"
      />
    </NDrawerContent>
  </NDrawer>
</template>
