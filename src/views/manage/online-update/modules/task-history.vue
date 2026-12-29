<script setup lang="tsx">
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchOnlineUpdateRollback, fetchOnlineUpdateTaskList } from '@/service/api';
import { $t } from '@/locales';
import { useNaivePaginatedTable, defaultTransform } from '@/hooks/common/table';
import ConfirmPasswordModal from './confirm-password-modal.vue';
import TaskProgress from './task-progress.vue';

defineOptions({ name: 'TaskHistory' });

interface Props {
  /** 总览（前端 releases / 互斥占用 / layoutOk 门禁） */
  overview: Api.OnlineUpdate.Overview | null;
  /** 刷新页面后续看的进行中回滚任务 */
  resumeTask?: { taskId: string; type: string } | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'terminal', phase: string, task: Api.OnlineUpdate.TaskDetail | null): void;
}

const emit = defineEmits<Emits>();

const tab = ref<'frontend' | 'backend'>('frontend');

// ==================== 前端：releases 列表 ====================

const gated = computed(() => {
  if (!props.overview?.layoutOk) return true;
  if (props.overview.busy) return true;
  return false;
});

/** 最新版本在前（后端按目录名升序返回）；原始链接目标（初始备份）固定放最后 */
const frontendReleases = computed<Api.OnlineUpdate.FrontendRelease[]>(() => {
  const list = [...(props.overview?.frontend.releases ?? [])];
  const original = list.filter(item => item.isOriginal);
  const versions = list.filter(item => !item.isOriginal).sort((a, b) => (b.time ?? b.id).localeCompare(a.time ?? a.id));
  return [...versions, ...original];
});

const frontendColumns: DataTableColumns<Api.OnlineUpdate.FrontendRelease> = [
  { title: $t('page.manage.onlineUpdate.history.colVersion'), key: 'id', align: 'left', width: 220 },
  {
    title: $t('page.manage.onlineUpdate.history.colLocation'),
    key: 'path',
    align: 'left',
    render: row => (
      <div class="flex flex-col">
        <span class="font-mono text-12px">{row.path}</span>
        {row.isOriginal ? (
          <span class="text-12px text-gray-400">{$t('page.manage.onlineUpdate.history.originalTarget')}</span>
        ) : null}
      </div>
    )
  },
  {
    title: $t('page.manage.onlineUpdate.history.colTime'),
    key: 'time',
    width: 160,
    align: 'center',
    render: row => row.time ?? '—'
  },
  {
    title: $t('page.manage.onlineUpdate.history.colCurrent'),
    key: 'current',
    width: 90,
    align: 'center',
    render: row =>
      row.isCurrent ? (
        <NTag type="success" size="small">
          {$t('page.manage.onlineUpdate.history.currentMark')}
        </NTag>
      ) : (
        ''
      )
  },
  {
    title: $t('page.manage.onlineUpdate.history.colResult'),
    key: 'action',
    width: 140,
    align: 'center',
    render: row =>
      row.isCurrent ? (
        ''
      ) : (
        <NButton size="tiny" disabled={gated.value} onClick={() => openFrontRollback(row)}>
          {$t('page.manage.onlineUpdate.history.rollbackFrontRow')}
        </NButton>
      )
  }
];

// ==================== 后端：任务历史分页表 ====================

function stateTagType(state: string) {
  if (state === 'SUCCESS') return 'success';
  if (state === 'ROLLED_BACK') return 'warning';
  if (['ROLLBACK_FAILED', 'FAILED', 'STALLED'].includes(state)) return 'error';
  return 'info';
}

const historyColumns: NaiveUI.TableColumn<Api.OnlineUpdate.TaskListRecord>[] = [
  {
    title: $t('page.manage.onlineUpdate.history.colTime'),
    key: 'createdAt',
    width: 160,
    align: 'center',
    render: row => row.createdAt ?? '—'
  },
  {
    title: $t('page.manage.onlineUpdate.history.colCommit'),
    key: 'newSha',
    width: 110,
    align: 'center',
    render: row => (row.newSha ? row.newSha.slice(0, 7) : '—')
  },
  {
    title: $t('page.manage.onlineUpdate.history.colSubject'),
    key: 'note',
    align: 'left',
    ellipsis: { tooltip: true },
    render: row => row.note ?? row.errorMsg ?? '—'
  },
  {
    title: $t('page.manage.onlineUpdate.history.colOperator'),
    key: 'operatorName',
    width: 120,
    align: 'center',
    render: row => row.operatorName ?? '—'
  },
  {
    title: $t('page.manage.onlineUpdate.history.colResult'),
    key: 'state',
    width: 130,
    align: 'center',
    render: row => (
      <NTag type={stateTagType(row.state)} size="small">
        {row.state}
      </NTag>
    )
  },
  {
    title: $t('common.action'),
    key: 'action',
    width: 130,
    align: 'center',
    render: row =>
      row.state === 'SUCCESS' && row.oldSha ? (
        <NButton size="tiny" disabled={gated.value} onClick={() => openBackRollback(row)}>
          {$t('page.manage.onlineUpdate.history.rollbackBack')}
        </NButton>
      ) : (
        ''
      )
  }
];

const historySearchParams = reactive({ current: 1, pageSize: 10 });

const { columns, data, loading, pagination, getData } = useNaivePaginatedTable({
  api: () =>
    fetchOnlineUpdateTaskList({
      current: historySearchParams.current,
      pageSize: historySearchParams.pageSize,
      type: 'backend'
    }),
  transform: response => defaultTransform(response),
  onPaginationParamsChange: params => {
    historySearchParams.current = params.page ?? 1;
    historySearchParams.pageSize = params.pageSize ?? 10;
  },
  columns: () => historyColumns
});

// ==================== 回滚 ====================

type RollbackTarget =
  | { kind: 'frontend'; release: Api.OnlineUpdate.FrontendRelease }
  | { kind: 'backend'; record: Api.OnlineUpdate.TaskListRecord };

const rollbackTarget = ref<RollbackTarget | null>(null);
const confirmShow = ref(false);
const confirmError = ref<string | null>(null);
const rollbackLoading = ref(false);
const rollbackTaskId = ref<string | null>(null);
const rollbackSide = ref<'frontend' | 'backend'>('frontend');

const confirmBody = computed(() => {
  const target = rollbackTarget.value;
  if (!target) return '';
  if (target.kind === 'frontend') {
    return $t('page.manage.onlineUpdate.confirm.rollbackFrontBody', { path: target.release.path });
  }
  return $t('page.manage.onlineUpdate.confirm.rollbackBackBody', { oldSha: target.record.oldSha?.slice(0, 7) ?? '—' });
});

function openFrontRollback(release: Api.OnlineUpdate.FrontendRelease) {
  rollbackTarget.value = { kind: 'frontend', release };
  confirmError.value = null;
  confirmShow.value = true;
}

function openBackRollback(record: Api.OnlineUpdate.TaskListRecord) {
  rollbackTarget.value = { kind: 'backend', record };
  confirmError.value = null;
  confirmShow.value = true;
}

async function handleConfirmRollback(password: string) {
  const target = rollbackTarget.value;
  if (!target) return;

  rollbackLoading.value = true;
  confirmError.value = null;
  const { data: rollbackData, error } = await fetchOnlineUpdateRollback({
    kind: target.kind,
    taskId: target.kind === 'backend' ? target.record.taskId : undefined,
    releaseId: target.kind === 'frontend' ? target.release.id : undefined,
    confirmPassword: password
  });
  rollbackLoading.value = false;

  if (error || !rollbackData) {
    confirmError.value = error?.response?.data?.msg ?? $t('page.manage.onlineUpdate.error.E6002');
    return;
  }

  confirmShow.value = false;
  rollbackSide.value = target.kind;
  rollbackTaskId.value = rollbackData.taskId;
}

watch(
  () => props.resumeTask,
  resume => {
    if (resume?.taskId && !rollbackTaskId.value) {
      rollbackSide.value = resume.type === 'rollback_frontend' ? 'frontend' : 'backend';
      rollbackTaskId.value = resume.taskId;
      tab.value = rollbackSide.value;
    }
  },
  { immediate: true }
);

/** 供父组件在任务终态后刷新历史表 */
defineExpose({ refresh: () => getData() });

function handleRollbackTerminal(phase: string, task: Api.OnlineUpdate.TaskDetail | null) {
  emit('terminal', phase, task);
}

const progressTitle = computed(() => {
  const labels = {
    frontend: $t('page.manage.onlineUpdate.mutex.typeFrontend'),
    backend: $t('page.manage.onlineUpdate.mutex.typeBackend')
  };
  return `${labels[rollbackSide.value]} ${rollbackTaskId.value ?? ''}`;
});
</script>

<template>
  <NCard :title="$t('page.manage.onlineUpdate.history.title')" :bordered="false" size="small" class="card-wrapper">
    <NTabs v-model:value="tab" type="segment" size="small">
      <NTabPane name="frontend" :tab="$t('page.manage.onlineUpdate.history.tabFront')">
        <NDataTable
          size="small"
          :single-line="false"
          :scroll-x="820"
          :columns="frontendColumns"
          :data="frontendReleases"
          :row-key="(row: Api.OnlineUpdate.FrontendRelease) => row.id"
        />
      </NTabPane>
      <NTabPane name="backend" :tab="$t('page.manage.onlineUpdate.history.tabBack')">
        <NDataTable
          size="small"
          :single-line="false"
          :scroll-x="900"
          :columns="columns"
          :data="data"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: Api.OnlineUpdate.TaskListRecord) => row.taskId"
        />
      </NTabPane>
    </NTabs>

    <div class="mt-8px text-12px op-40">{{ $t('page.manage.onlineUpdate.history.hint') }}</div>

    <!-- 回滚进度（回滚确认后；历史卡内的内嵌子卡，与前端/后端更新卡的进度子卡同形态） -->
    <NCard v-if="rollbackTaskId" embedded size="small" :bordered="false" class="mt-12px" :title="progressTitle">
      <TaskProgress :task-id="rollbackTaskId" @terminal="handleRollbackTerminal" />
    </NCard>

    <!-- 回滚二次确认 -->
    <ConfirmPasswordModal
      v-model:show="confirmShow"
      :body="confirmBody"
      :ok-text="$t('page.manage.onlineUpdate.confirm.rollbackOk')"
      :error="confirmError"
      :loading="rollbackLoading"
      @confirm="handleConfirmRollback"
    />
  </NCard>
</template>

<style scoped></style>
