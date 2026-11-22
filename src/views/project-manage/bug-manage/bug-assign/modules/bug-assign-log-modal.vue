<script setup lang="tsx">
import { onBeforeUnmount, reactive, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchGetBugAssignLogList } from '@/service/api';

defineOptions({
  name: 'BugAssignLogModal'
});

// ==================== 弹窗拖拽缩放 ====================

const MODAL_MIN_WIDTH = 720;
const MODAL_MIN_HEIGHT = 420;

const modalWidth = ref(960);
/** null = 高度自适应；拖拽后为固定高度 */
const modalHeight = ref<number | null>(null);

let resizeStart = { x: 0, y: 0, w: 0, h: 0 };

function getModalEl(): HTMLElement | null {
  return document.querySelector('.bug-assign-log-modal');
}

function handleResizeStart(event: MouseEvent) {
  event.preventDefault();
  const el = getModalEl();
  if (!el) return;

  resizeStart = { x: event.clientX, y: event.clientY, w: el.offsetWidth, h: el.offsetHeight };
  document.addEventListener('mousemove', handleResizing);
  document.addEventListener('mouseup', handleResizeEnd);
}

function handleResizing(event: MouseEvent) {
  event.preventDefault();
  modalWidth.value = Math.min(
    Math.max(resizeStart.w + (event.clientX - resizeStart.x), MODAL_MIN_WIDTH),
    window.innerWidth - 48
  );
  modalHeight.value = Math.min(
    Math.max(resizeStart.h + (event.clientY - resizeStart.y), MODAL_MIN_HEIGHT),
    window.innerHeight - 80
  );
}

function handleResizeEnd() {
  document.removeEventListener('mousemove', handleResizing);
  document.removeEventListener('mouseup', handleResizeEnd);
}

onBeforeUnmount(() => {
  handleResizeEnd();
});

interface Props {
  /** 打开弹窗时预填的流水号（批量指派提交后自动打开时使用；普通打开传空） */
  initialSerialNo?: string;
}

const props = withDefaults(defineProps<Props>(), {
  initialSerialNo: ''
});

interface Emits {
  (e: 'viewFail', serialNo: string): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const range = ref<[number, number] | null>(null);
const serialNo = ref('');
const data = ref<Api.ProjectManage.BugAssignLogRecord[]>([]);
const loading = ref(false);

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

const statusMeta: Record<
  Api.ProjectManage.BugAssignLogStatus,
  { label: string; type: 'info' | 'success' | 'warning' | 'error' }
> = {
  '0': { label: '进行中', type: 'info' },
  '1': { label: '全部成功', type: 'success' },
  '2': { label: '部分成功', type: 'warning' },
  '3': { label: '全部失败', type: 'error' }
};

const columns: DataTableColumns<Api.ProjectManage.BugAssignLogRecord> = [
  {
    key: 'serialNo',
    title: '流水号',
    align: 'left',
    width: 200
  },
  {
    key: 'submitTime',
    title: '提交时间',
    align: 'center',
    width: 170
  },
  {
    key: 'status',
    title: '状态',
    align: 'center',
    width: 110,
    render: row => {
      const meta = statusMeta[row.status];
      return (
        <NTag type={meta.type} size="small">
          {meta.label}
        </NTag>
      );
    }
  },
  {
    key: 'assigneeName',
    title: '指派给',
    align: 'center',
    width: 220,
    render: row => row.assigneeName || row.assignee
  },
  {
    key: 'totalCount',
    title: '提交数',
    align: 'center',
    width: 80
  },
  {
    key: 'successCount',
    title: '成功',
    align: 'center',
    width: 70
  },
  {
    key: 'failCount',
    title: '失败',
    align: 'center',
    width: 70
  },
  {
    key: 'remark',
    title: '备注',
    align: 'left',
    minWidth: 120,
    ellipsis: { tooltip: true },
    render: row => row.remark || '-'
  },
  {
    key: 'operate',
    title: '操作',
    align: 'center',
    width: 110,
    render: row => (
      <NButton
        size="tiny"
        type="primary"
        ghost
        disabled={row.status !== '2' && row.status !== '3'}
        onClick={() => emit('viewFail', row.serialNo)}
      >
        失败明细
      </NButton>
    )
  }
];

async function load() {
  loading.value = true;

  const { data: resData, error } = await fetchGetBugAssignLogList({
    current: pagination.page,
    pageSize: pagination.pageSize,
    startTime: range.value ? range.value[0] : undefined,
    endTime: range.value ? range.value[1] : undefined,
    serialNo: serialNo.value.trim() || undefined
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

function handleSearch() {
  pagination.page = 1;
  load();
}

function handleReset() {
  range.value = null;
  serialNo.value = '';
  handleSearch();
}

// 每次打开重新查询；带预填流水号时按流水号查（批量指派提交后自动打开的场景）
watch(visible, val => {
  if (val) {
    range.value = null;
    serialNo.value = props.initialSerialNo || '';
    handleSearch();
  }
});
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    title="指派日志"
    class="bug-assign-log-modal relative"
    :style="{ width: `${modalWidth}px`, height: modalHeight ? `${modalHeight}px` : undefined }"
    :content-style="{ overflow: 'auto' }"
    :mask-closable="false"
    :close-on-esc="false"
  >
    <div class="mb-12px flex flex-wrap items-center gap-12px">
      <div class="flex shrink-0 items-center gap-8px whitespace-nowrap">
        <span class="text-14px whitespace-nowrap">时间区域</span>
        <NDatePicker v-model:value="range" type="daterange" clearable class="w-220px" />
      </div>
      <div class="flex shrink-0 items-center gap-8px whitespace-nowrap">
        <span class="text-14px whitespace-nowrap">流水号</span>
        <NInput
          v-model:value="serialNo"
          clearable
          placeholder="日志流水号"
          class="w-180px"
          @keyup.enter="handleSearch"
        />
      </div>
      <NButton size="small" @click="handleReset">重置</NButton>
      <NButton size="small" type="primary" @click="handleSearch">搜索</NButton>
    </div>
    <NDataTable
      :columns="columns"
      :data="data"
      size="small"
      :loading="loading"
      remote
      :row-key="row => row.id"
      :pagination="pagination"
      :scroll-x="1130"
    />
    <!-- 右下角拖拽手柄：改变弹窗大小 -->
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
