<script setup lang="tsx">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { fetchGetBugAssignFilterOptions, fetchGetBugAssignList } from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import BugAssignFailModal from './modules/bug-assign-fail-modal.vue';
import BugAssignLogModal from './modules/bug-assign-log-modal.vue';
import BugAssignOperateModal from './modules/bug-assign-operate-modal.vue';

defineOptions({
  name: 'ProjectManageBugAssign'
});

const appStore = useAppStore();

/** 桌面端列表卡片占满剩余高度，表格内部滚动；移动端保持自然高度随页面滚动 */
const listContentStyle = computed<CSSProperties>(() =>
  appStore.isMobile ? {} : { height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }
);

// ==================== 下拉选项 ====================

/** 项目选项：前端常量（契约 §4.1，已确认不做后端白名单） */
const projectOptions = [
  { label: '1982-CBL UAT', value: '1982' },
  { label: '1948-CBL SIT', value: '1948' }
];
const DEFAULT_PROJECT_ID = '1982';

const members = ref<Api.ProjectManage.FilterOption[]>([]);
const statuses = ref<Api.ProjectManage.FilterOption[]>([]);
const bugUrlTemplate = ref('');

/** 已知缺陷状态的中文命名（前端内置，后端 statuses 未翻译/缺失时兜底；未知状态走后端 label 或原值） */
const bugStatusLabels: Record<string, string> = {
  active: '激活',
  resolved: '已解决',
  inprogress: '进行中',
  pendingfortest: '待测试',
  closed: '已关闭'
};

function statusLabel(value: string, backendLabel?: string): string {
  return bugStatusLabels[value] ?? backendLabel ?? value;
}

async function getFilterOptions() {
  const { data, error } = await fetchGetBugAssignFilterOptions();

  if (!error && data) {
    members.value = data.members;
    statuses.value = data.statuses.map(option => ({
      ...option,
      label: statusLabel(option.value, option.label)
    }));
    bugUrlTemplate.value = data.bugUrlTemplate;
  }
}

const statusMap = computed(() => new Map(statuses.value.map(option => [option.value, option.label])));

// ==================== 搜索（默认展开） ====================

const searchValues = reactive({
  projectIds: [DEFAULT_PROJECT_ID] as string[],
  members: [] as string[],
  statuses: [] as string[],
  bugText: ''
});

// 互斥：缺陷清单 与 成员/状态 二选一（契约 §4.2）
watch(
  () => searchValues.bugText,
  val => {
    if (val.trim()) {
      searchValues.members = [];
      searchValues.statuses = [];
    }
  }
);
watch([() => searchValues.members, () => searchValues.statuses], ([memberIds, statusIds]) => {
  if (memberIds.length || statusIds.length) {
    searchValues.bugText = '';
  }
});

/** 解析缺陷清单：换行/逗号/分号/空格分隔，仅保留纯数字并去重 */
function parseBugIds(text: string): string {
  const ids = text
    .split(/[\s,，;；]+/)
    .map(part => part.trim())
    .filter(part => /^\d+$/.test(part));
  return [...new Set(ids)].join(',');
}

// ==================== 缺陷列表 ====================

const searchParams = ref<Api.ProjectManage.BugAssignListParams>({
  current: 1,
  pageSize: 100,
  projectIds: DEFAULT_PROJECT_ID,
  members: undefined,
  statuses: undefined,
  bugIds: undefined
});

function buildSearchParams(): Api.ProjectManage.BugAssignListParams {
  const bugIds = parseBugIds(searchValues.bugText);

  return {
    current: 1,
    pageSize: searchParams.value.pageSize,
    projectIds: searchValues.projectIds.join(','),
    members: !bugIds && searchValues.members.length ? searchValues.members.join(',') : undefined,
    statuses: !bugIds && searchValues.statuses.length ? searchValues.statuses.join(',') : undefined,
    bugIds: bugIds || undefined
  };
}

function renderBugLink(row: Api.ProjectManage.BugAssignRecord) {
  const url = bugUrlTemplate.value ? bugUrlTemplate.value.replace('{id}', String(row.bugId)) : '';
  if (!url) return row.bugId;

  return (
    <a class="text-primary" href={url} target="_blank" rel="noopener noreferrer">
      {row.bugId}
    </a>
  );
}

function renderStatus(status: string) {
  const label = statusLabel(status, statusMap.value.get(status));
  // 已知状态配色；扩展状态（接口动态下发）未命中时回退 default
  const typeMap: Record<string, 'default' | NaiveUI.ThemeColor> = {
    active: 'warning',
    resolved: 'success',
    inprogress: 'info',
    pendingfortest: 'warning',
    closed: 'default'
  };

  return (
    <NTag type={typeMap[status] ?? 'default'} size="small">
      {label}
    </NTag>
  );
}

const { columns, data, loading, getData, getDataByPage, mobilePagination, pagination } = useNaivePaginatedTable({
  api: () => fetchGetBugAssignList(searchParams.value),
  transform: response => defaultTransform(response),
  paginationProps: {
    pageSizes: [10, 20, 50, 100, 200]
  },
  onPaginationParamsChange: params => {
    searchParams.value.current = params.page ?? 1;
    searchParams.value.pageSize = params.pageSize ?? 100;
  },
  columns: () => [
    {
      type: 'selection',
      align: 'center',
      width: 40
    },
    {
      key: 'bugId',
      title: '缺陷ID',
      align: 'center',
      width: 100,
      render: row => renderBugLink(row)
    },
    {
      key: 'bugTitle',
      title: '缺陷标题',
      align: 'left',
      width: 300,
      ellipsis: { tooltip: true }
    },
    {
      key: 'openedDate',
      title: '缺陷创建日期',
      align: 'center',
      minWidth: 120
    },
    {
      key: 'currentAssigneeName',
      title: '当前指派人',
      align: 'center',
      minWidth: 120,
      render: row => row.currentAssigneeName || '-'
    },
    {
      key: 'assignedDate',
      title: '最后指派时间',
      align: 'center',
      minWidth: 170,
      render: row => row.assignedDate ?? '-'
    },
    {
      key: 'status',
      title: '缺陷状态',
      align: 'center',
      minWidth: 100,
      render: row => renderStatus(row.status)
    }
  ]
});

// 缺陷列表默认 100/页（hook 默认 10，需在首次加载前覆盖）
pagination.pageSize = 100;

const { checkedRowKeys } = useTableOperate(data, 'bugId', getData);

function handleSearch() {
  if (!searchValues.projectIds.length) {
    window.$message?.warning('请选择项目');
    return;
  }
  searchParams.value = buildSearchParams();
  getDataByPage(1);
}

function handleReset() {
  searchValues.projectIds = [DEFAULT_PROJECT_ID];
  searchValues.members = [];
  searchValues.statuses = [];
  searchValues.bugText = '';
  handleSearch();
}

// ==================== 指派 / 日志 / 失败明细 ====================

const assignVisible = ref(false);
const assignBugIds = ref<number[]>([]);
const assignPrefillAssignee = ref<string | null>(null);

const logVisible = ref(false);
/** 预填到指派日志查询框的流水号（提交后自动打开时使用） */
const logSerialNo = ref('');

function openLog() {
  logSerialNo.value = '';
  logVisible.value = true;
}

const failVisible = ref(false);
const failSerialNo = ref('');

function handleViewFail(serialNo: string) {
  failSerialNo.value = serialNo;
  failVisible.value = true;
}

function handleReassign(payload: { bugIds: number[]; prefillAssignee: string | null }) {
  assignBugIds.value = payload.bugIds;
  assignPrefillAssignee.value = payload.prefillAssignee;
  assignVisible.value = true;
}

function openAssignFromList() {
  assignBugIds.value = checkedRowKeys.value.map(Number);
  assignPrefillAssignee.value = null;
  assignVisible.value = true;
}

function handleAssignSubmitted(result: Api.ProjectManage.BugAssignResult) {
  assignVisible.value = false;

  // 异步指派：返回时固定为进行中，完成进度与失败明细在指派日志中查看
  window.$message?.success(`已提交后台指派（流水号 ${result.serialNo}），可在“指派日志”中查看进度`);

  checkedRowKeys.value = [];
  getData();

  // 自动打开指派日志并预填流水号
  logSerialNo.value = result.serialNo;
  logVisible.value = true;
}

// init
onMounted(() => {
  getFilterOptions();
});
</script>

<template>
  <div class="h-full min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard :bordered="false" size="small" class="card-wrapper">
      <NForm label-placement="left" label-width="90" :show-feedback="false">
        <NGrid responsive="screen" item-responsive :x-gap="16" :y-gap="8">
          <NFormItemGi span="24 s:24 l:12" label="项目ID" required>
            <NSelect
              v-model:value="searchValues.projectIds"
              multiple
              :options="projectOptions"
              :max-tag-count="2"
              placeholder="请选择项目（必选）"
            />
          </NFormItemGi>
          <NFormItemGi span="24 s:12 l:6" label="成员名字">
            <NSelect
              v-model:value="searchValues.members"
              multiple
              clearable
              filterable
              :options="members"
              :max-tag-count="1"
              placeholder="请选择成员"
            />
          </NFormItemGi>
          <NFormItemGi span="24 s:12 l:6" label="缺陷状态">
            <NSelect
              v-model:value="searchValues.statuses"
              multiple
              clearable
              :options="statuses"
              :max-tag-count="1"
              placeholder="请选择状态"
            />
          </NFormItemGi>
          <NFormItemGi span="24" label="缺陷清单">
            <NInput
              v-model:value="searchValues.bugText"
              type="textarea"
              :rows="3"
              placeholder="选填：每行一个缺陷号，也可用逗号/空格分隔；填写后成员与状态条件将被清空"
            />
          </NFormItemGi>
        </NGrid>
      </NForm>
      <div class="mt-8px flex justify-end gap-12px">
        <NButton @click="handleReset">重置</NButton>
        <NButton type="primary" @click="handleSearch">搜索</NButton>
      </div>
    </NCard>
    <NCard
      title="缺陷列表"
      :bordered="false"
      size="small"
      class="card-wrapper flex-1-hidden"
      :content-style="listContentStyle"
    >
      <template #header-extra>
        <NSpace :size="12">
          <NButton
            size="small"
            type="primary"
            ghost
            :disabled="checkedRowKeys.length === 0"
            @click="openAssignFromList"
          >
            批量指派
          </NButton>
          <NButton size="small" @click="openLog">指派日志</NButton>
        </NSpace>
      </template>
      <NDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="data"
        size="small"
        :loading="loading"
        remote
        :row-key="row => row.bugId"
        :pagination="mobilePagination"
        :scroll-x="950"
        :flex-height="!appStore.isMobile"
        class="min-h-0 flex-1"
      />
    </NCard>
    <BugAssignOperateModal
      v-model:visible="assignVisible"
      :bug-ids="assignBugIds"
      :prefill-assignee="assignPrefillAssignee"
      :members="members"
      @submitted="handleAssignSubmitted"
    />
    <BugAssignLogModal v-model:visible="logVisible" :initial-serial-no="logSerialNo" @view-fail="handleViewFail" />
    <BugAssignFailModal
      v-model:visible="failVisible"
      :serial-no="failSerialNo"
      :members="members"
      @reassign="handleReassign"
    />
  </div>
</template>

<style scoped></style>
