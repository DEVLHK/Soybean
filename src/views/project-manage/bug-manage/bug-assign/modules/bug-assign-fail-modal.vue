<script setup lang="tsx">
import { reactive, ref, watch } from 'vue';
import { NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchGetBugAssignFailList } from '@/service/api';

defineOptions({
  name: 'BugAssignFailModal'
});

interface Props {
  /** 指派日志流水号 */
  serialNo: string;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'reassign', payload: { bugIds: number[]; prefillAssignee: string | null }): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const data = ref<Api.ProjectManage.BugAssignFailRecord[]>([]);
const loading = ref(false);
const checkedKeys = ref<string[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100, 200],
  onChange: (page: number) => {
    pagination.page = page;
    load();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    load();
  }
});

const columns: DataTableColumns<Api.ProjectManage.BugAssignFailRecord> = [
  {
    key: 'serialNo',
    title: '流水号',
    align: 'left',
    width: 190
  },
  {
    key: 'bugId',
    title: '缺陷号',
    align: 'center',
    width: 90
  },
  {
    key: 'bugTitle',
    title: '缺陷标题',
    align: 'left',
    minWidth: 160,
    ellipsis: { tooltip: true }
  },
  {
    key: 'currentAssignee',
    title: '当前指派人',
    align: 'center',
    width: 120,
    render: row => row.currentAssignee || '-'
  },
  {
    key: 'plannedAssignee',
    title: '计划指派人',
    align: 'center',
    width: 120
  },
  {
    key: 'failReason',
    title: '失败原因',
    align: 'left',
    minWidth: 160,
    ellipsis: { tooltip: true }
  }
];

async function load() {
  if (!props.serialNo) return;

  loading.value = true;

  const { data: resData, error } = await fetchGetBugAssignFailList({
    current: pagination.page,
    pageSize: pagination.pageSize,
    serialNo: props.serialNo
  });
  loading.value = false;

  if (error || !resData) {
    data.value = [];
    pagination.itemCount = 0;
    return;
  }

  data.value = resData.records;
  pagination.itemCount = resData.total;
}

/** 勾选行的计划指派人全部一致时返回该值用于预填指派弹窗 */
function commonPlannedAssignee(): string | null {
  const selected = data.value.filter(row => checkedKeys.value.includes(String(row.id)));
  const first = selected[0]?.plannedAssignee;

  return first && selected.every(row => row.plannedAssignee === first) ? first : null;
}

function handleReassign() {
  const selected = data.value.filter(row => checkedKeys.value.includes(String(row.id)));

  emit('reassign', {
    bugIds: selected.map(row => row.bugId),
    prefillAssignee: commonPlannedAssignee()
  });
}

// 每次打开（或切换流水号）重新查询
watch([visible, () => props.serialNo], ([val]) => {
  if (val) {
    pagination.page = 1;
    checkedKeys.value = [];
    load();
  }
});
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="`失败明细（${serialNo}）`"
    class="w-900px"
    :mask-closable="false"
    :close-on-esc="false"
  >
    <template #header-extra>
      <NButton size="small" type="primary" ghost :disabled="checkedKeys.length === 0" @click="handleReassign">
        批量指派
      </NButton>
    </template>
    <NDataTable
      v-model:checked-row-keys="checkedKeys"
      :columns="columns"
      :data="data"
      size="small"
      :loading="loading"
      remote
      :row-key="row => row.id"
      :pagination="pagination"
      :scroll-x="860"
    />
  </NModal>
</template>

<style scoped></style>
