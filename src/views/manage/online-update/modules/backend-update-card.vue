<script setup lang="tsx">
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchOnlineUpdateBackendPrecheck, fetchOnlineUpdateBackendRun } from '@/service/api';
import { $t } from '@/locales';
import ConfirmPasswordModal from './confirm-password-modal.vue';
import TaskProgress from './task-progress.vue';

defineOptions({ name: 'BackendUpdateCard' });

interface Props {
  /** 总览（互斥占用 / layoutOk / 当前 commit 门禁） */
  overview: Api.OnlineUpdate.Overview | null;
  /** 刷新页面后续看的进行中后端更新任务 */
  resumeTaskId?: string | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'terminal', phase: string, task: Api.OnlineUpdate.TaskDetail | null): void;
}

const emit = defineEmits<Emits>();

// ==================== 预检 ====================

const precheck = ref<Api.OnlineUpdate.BackendPrecheckResult | null>(null);
const precheckLoading = ref(false);

async function loadPrecheck() {
  precheckLoading.value = true;
  const { data } = await fetchOnlineUpdateBackendPrecheck();
  precheckLoading.value = false;
  if (data) {
    precheck.value = data;
  }
}

onMounted(() => {
  loadPrecheck();
});

/** 固定命令行（suggested=false 的五条，按序展示，执行确认弹窗复用） */
const fixedCmds = computed(() => (precheck.value?.plan ?? []).filter(item => !item.suggested).map(item => item.name));

interface PlanRow {
  index: number;
  kind: string;
  cmd: string;
}

const planRows = computed<PlanRow[]>(() =>
  (precheck.value?.plan ?? []).map((item, idx) => ({
    index: idx + 1,
    kind: item.suggested ? 'suggested' : 'fixed',
    cmd: item.name
  }))
);

function kindText(kind?: string) {
  if (kind === 'fixed') return $t('page.manage.onlineUpdate.tag.fixed');
  if (kind === 'suggested') return $t('page.manage.onlineUpdate.tag.suggested');
  if (kind === 'rollback') return $t('page.manage.onlineUpdate.tag.rollback');
  return kind ?? '';
}

function kindTagType(kind?: string) {
  if (kind === 'fixed') return 'success';
  if (kind === 'rollback') return 'warning';
  return 'info';
}

const planColumns: DataTableColumns<PlanRow> = [
  { title: $t('page.manage.onlineUpdate.back.colIndex'), key: 'index', width: 56, align: 'center' },
  {
    title: $t('page.manage.onlineUpdate.back.colKind'),
    key: 'kind',
    width: 90,
    align: 'center',
    render: row => (
      <NTag type={kindTagType(row.kind)} size="small">
        {kindText(row.kind)}
      </NTag>
    )
  },
  {
    title: $t('page.manage.onlineUpdate.back.colCmd'),
    key: 'cmd',
    align: 'left',
    render: row => <span class="font-mono text-13px">{row.cmd}</span>
  }
];

// ==================== 三个布尔选项 ====================

const fetchFirst = ref(false);
const keepLocalConfig = ref(true);
const autoRollback = ref(true);

// ==================== 预检表 ====================

function statusTagType(status?: string) {
  if (status === 'pass') return 'success';
  if (status === 'warn') return 'warning';
  return 'error';
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
  } else {
    // HTTP 非安全上下文兜底
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.append(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
  }
  window.$message?.success($t('page.manage.onlineUpdate.back.copied'));
}

const precheckColumns: DataTableColumns<Api.OnlineUpdate.PrecheckItem> = [
  { title: $t('page.manage.onlineUpdate.back.precheckColItem'), key: 'name', align: 'left', width: 260 },
  {
    title: $t('page.manage.onlineUpdate.back.precheckColResult'),
    key: 'status',
    align: 'center',
    width: 90,
    render: row => (
      <NTag type={statusTagType(row.status)} size="small">
        {row.status}
      </NTag>
    )
  },
  {
    title: $t('page.manage.onlineUpdate.back.precheckColNote'),
    key: 'detail',
    align: 'left',
    render: row => (
      <div class="flex flex-col gap-4px">
        {row.detail ? <span class="text-13px">{row.detail}</span> : null}
        {row.suggested ? (
          <div class="flex items-start gap-8px">
            <pre class="m-0 flex-1 overflow-auto rounded-4px bg-gray-100 p-8px font-mono text-12px dark:bg-dark">
              {row.suggested}
            </pre>
            <NButton size="tiny" onClick={() => copyText(row.suggested ?? '')}>
              {$t('page.manage.onlineUpdate.back.copyCmds')}
            </NButton>
          </div>
        ) : null}
      </div>
    )
  }
];

/** 预检表展示行：隐藏"场景 A 布局校验"（layout 项，结果已体现在页面级 E6201 告警与 canRun 门禁中） */
const precheckRows = computed(() => (precheck.value?.checks ?? []).filter(item => item.key !== 'layout'));

// ==================== 执行更新 ====================

const taskId = ref<string | null>(null);

watch(
  () => props.resumeTaskId,
  id => {
    if (id && !taskId.value) taskId.value = id;
  },
  { immediate: true }
);
const confirmShow = ref(false);
const confirmError = ref<string | null>(null);
const runLoading = ref(false);
const terminalPhase = ref('');
const terminalTask = ref<Api.OnlineUpdate.TaskDetail | null>(null);
/** 任务已创建且未到终态；到终态后恢复按钮，可再次执行 */
const running = computed(() => Boolean(taskId.value) && !terminalPhase.value);

const gated = computed(() => {
  if (!props.overview?.layoutOk) return true;
  if (props.overview.busy) return true;
  if (precheck.value && !precheck.value.canRun) return true;
  return false;
});

const headShaShort = computed(() => props.overview?.backend.headSha?.slice(0, 7) ?? '—');

function openConfirm() {
  confirmError.value = null;
  confirmShow.value = true;
}

async function handleConfirmRun(password: string) {
  runLoading.value = true;
  confirmError.value = null;
  const { data, error } = await fetchOnlineUpdateBackendRun({
    fetchFirst: fetchFirst.value,
    keepLocalConfig: keepLocalConfig.value,
    autoRollback: autoRollback.value,
    confirmPassword: password
  });
  runLoading.value = false;

  if (error || !data) {
    // E6002：密码校验失败，弹窗内提示并清空密码；其余错误拦截器已统一 toast
    confirmError.value = error?.response?.data?.msg ?? $t('page.manage.onlineUpdate.error.E6002');
    return;
  }

  confirmShow.value = false;
  terminalPhase.value = '';
  terminalTask.value = null;
  taskId.value = data.taskId;
}

function handleTerminal(phase: string, task: Api.OnlineUpdate.TaskDetail | null) {
  terminalPhase.value = phase;
  terminalTask.value = task;
  emit('terminal', phase, task);
  // 终态后重新预检，恢复按钮可用性与预检状态
  loadPrecheck();
}

const terminalView = computed(() => {
  switch (terminalPhase.value) {
    case 'SUCCESS':
      return {
        type: 'success' as const,
        title: $t('page.manage.onlineUpdate.back.okTitle'),
        body: $t('page.manage.onlineUpdate.back.okBody')
      };
    case 'ROLLED_BACK':
      return {
        type: 'error' as const,
        title: $t('page.manage.onlineUpdate.back.rbTitle'),
        body: $t('page.manage.onlineUpdate.back.rbAfterRestart')
      };
    case 'ROLLBACK_FAILED':
      return {
        type: 'error' as const,
        title: $t('page.manage.onlineUpdate.back.rbFailTitle'),
        body: $t('page.manage.onlineUpdate.back.rbFailBody')
      };
    case 'STALLED':
      return {
        type: 'error' as const,
        title: $t('page.manage.onlineUpdate.back.stalledTitle'),
        body: $t('page.manage.onlineUpdate.back.stalledBody')
      };
    case 'FAILED':
      return {
        type: 'error' as const,
        title: $t('page.manage.onlineUpdate.back.failTitle'),
        body: $t('page.manage.onlineUpdate.back.failBody')
      };
    default:
      return null;
  }
});
</script>

<template>
  <NCard :title="$t('page.manage.onlineUpdate.back.title')" :bordered="false" size="small" class="card-wrapper">
    <NDataTable
      size="small"
      class="mb-12px"
      :single-line="false"
      :columns="planColumns"
      :data="planRows"
      :loading="precheckLoading"
      :row-key="(row: PlanRow) => row.index"
    />

    <!-- 三个布尔选项：三列带边框小卡（对应原型 Grid 单元 + Toggle），窄屏单列 -->
    <div class="mb-4px grid grid-cols-3 gap-16px lt-md:grid-cols-1">
      <div
        class="flex items-center gap-12px rd-16px b-1 b-solid b-[rgba(0,0,0,0.15)] dark:b-[rgba(255,255,255,0.15)] p-20px min-w-0"
      >
        <NSwitch v-model:value="fetchFirst" size="small" :disabled="Boolean(taskId)" />
        <span class="text-14px lh-20px break-words">{{ $t('page.manage.onlineUpdate.back.optFetchFirst') }}</span>
      </div>
      <div
        class="flex items-center gap-12px rd-16px b-1 b-solid b-[rgba(0,0,0,0.15)] dark:b-[rgba(255,255,255,0.15)] p-20px min-w-0"
      >
        <NSwitch v-model:value="keepLocalConfig" size="small" :disabled="Boolean(taskId)" />
        <span class="text-14px lh-20px break-words">{{ $t('page.manage.onlineUpdate.back.optKeepLocalConfig') }}</span>
      </div>
      <div
        class="flex items-center gap-12px rd-16px b-1 b-solid b-[rgba(0,0,0,0.15)] dark:b-[rgba(255,255,255,0.15)] p-20px min-w-0"
      >
        <NSwitch v-model:value="autoRollback" size="small" :disabled="Boolean(taskId)" />
        <span class="text-14px lh-20px break-words">{{ $t('page.manage.onlineUpdate.back.optAutoRollback') }}</span>
      </div>
    </div>
    <div class="mb-12px text-12px op-60">{{ $t('page.manage.onlineUpdate.back.optFetchHint') }}</div>

    <!-- 预检 -->
    <div class="mb-8px flex items-center gap-12px">
      <NButton size="small" :loading="precheckLoading" @click="loadPrecheck">
        {{ $t('page.manage.onlineUpdate.back.recheck') }}
      </NButton>
      <span class="text-12px op-60">{{ $t('page.manage.onlineUpdate.back.rootCmdsHint') }}</span>
    </div>
    <NDataTable
      size="small"
      class="mb-12px"
      :single-line="false"
      :columns="precheckColumns"
      :data="precheckRows"
      :loading="precheckLoading"
      :row-key="(row: Api.OnlineUpdate.PrecheckItem) => row.key"
    />

    <!-- 执行按钮 -->
    <NButton type="primary" :disabled="gated || running" @click="openConfirm">
      {{ running ? $t('page.manage.onlineUpdate.back.running') : $t('page.manage.onlineUpdate.back.run') }}
    </NButton>

    <!-- 更新进度（执行确认后；更新卡内的内嵌子卡，对应原型 #back-progress 子节，终态提示也在其中） -->
    <NCard
      v-if="taskId || terminalView"
      embedded
      size="small"
      :bordered="false"
      class="mt-12px"
      :title="$t('page.manage.onlineUpdate.back.progressTitle')"
    >
      <TaskProgress v-if="taskId" :task-id="taskId" @terminal="handleTerminal" />
      <NAlert
        v-if="terminalView"
        :type="terminalView.type"
        :class="taskId ? 'mt-12px' : ''"
        :title="terminalView.title"
      >
        {{ terminalView.body }}
      </NAlert>
    </NCard>

    <!-- 二次确认弹窗 -->
    <ConfirmPasswordModal
      v-model:show="confirmShow"
      :body="$t('page.manage.onlineUpdate.confirm.backBody', { headSha: headShaShort })"
      :commands="fixedCmds"
      :ok-text="$t('page.manage.onlineUpdate.confirm.backOk')"
      :error="confirmError"
      :loading="runLoading"
      @confirm="handleConfirmRun"
    />
  </NCard>
</template>

<style scoped></style>
