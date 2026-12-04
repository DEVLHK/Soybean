<script setup lang="tsx">
import { computed, onMounted, ref } from 'vue';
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

/** 固定命令行（kind=fixed，按序展示，执行确认弹窗复用） */
const fixedCmds = computed(() =>
  (precheck.value?.plan ?? [])
    .filter(item => String(item.kind ?? 'fixed') === 'fixed')
    .map(item => String(item.cmd ?? item.command ?? ''))
);

interface PlanRow {
  index: number;
  kind: string;
  cmd: string;
}

const planRows = computed<PlanRow[]>(() =>
  (precheck.value?.plan ?? []).map((item, idx) => ({
    index: idx + 1,
    kind: String(item.kind ?? 'fixed'),
    cmd: String(item.cmd ?? item.command ?? '')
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

// ==================== 执行更新 ====================

const taskId = ref<string | null>(null);
const confirmShow = ref(false);
const confirmError = ref<string | null>(null);
const runLoading = ref(false);
const terminalPhase = ref('');
const terminalTask = ref<Api.OnlineUpdate.TaskDetail | null>(null);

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

const manualCommands = computed(() => {
  const value = terminalTask.value?.manualCommands;
  return typeof value === 'string' && value.trim() ? value : '';
});
</script>

<template>
  <NCard :title="$t('page.manage.onlineUpdate.back.title')" :bordered="false" size="small" class="card-wrapper">
    <!-- 固定命令 + 建议步骤说明 -->
    <NAlert type="info" class="mb-8px">
      <template #header>{{ $t('page.manage.onlineUpdate.back.fixedLead') }}</template>
      {{ $t('page.manage.onlineUpdate.back.fixedBody') }}
    </NAlert>
    <NDataTable
      size="small"
      class="mb-12px"
      :columns="planColumns"
      :data="planRows"
      :loading="precheckLoading"
      :row-key="(row: PlanRow) => row.index"
    />

    <!-- 三个布尔选项 -->
    <div class="mb-4px flex flex-col gap-4px">
      <NCheckbox v-model:checked="fetchFirst" :disabled="Boolean(taskId)">
        {{ $t('page.manage.onlineUpdate.back.optFetchFirst') }}
      </NCheckbox>
      <NCheckbox v-model:checked="keepLocalConfig" :disabled="Boolean(taskId)">
        {{ $t('page.manage.onlineUpdate.back.optKeepLocalConfig') }}
      </NCheckbox>
      <NCheckbox v-model:checked="autoRollback" :disabled="Boolean(taskId)">
        {{ $t('page.manage.onlineUpdate.back.optAutoRollback') }}
      </NCheckbox>
    </div>
    <div class="mb-12px text-12px text-gray-500">{{ $t('page.manage.onlineUpdate.back.optFetchHint') }}</div>

    <!-- 预检 -->
    <div class="mb-8px flex items-center gap-12px">
      <NButton size="small" :loading="precheckLoading" @click="loadPrecheck">
        {{ $t('page.manage.onlineUpdate.back.recheck') }}
      </NButton>
      <span class="text-12px text-gray-500">{{ $t('page.manage.onlineUpdate.back.rootCmdsHint') }}</span>
    </div>
    <NDataTable
      size="small"
      class="mb-12px"
      :columns="precheckColumns"
      :data="precheck?.checks ?? []"
      :loading="precheckLoading"
      :row-key="(row: Api.OnlineUpdate.PrecheckItem) => row.key"
    />

    <!-- 执行按钮 -->
    <NButton type="primary" :disabled="gated || Boolean(taskId)" @click="openConfirm">
      {{ taskId ? $t('page.manage.onlineUpdate.back.running') : $t('page.manage.onlineUpdate.back.run') }}
    </NButton>

    <!-- 终态提示 -->
    <NAlert v-if="terminalView" :type="terminalView.type" class="mt-12px" :title="terminalView.title">
      {{ terminalView.body }}
    </NAlert>
    <div v-if="manualCommands" class="mt-8px flex flex-col gap-8px">
      <div class="flex items-center justify-between">
        <span class="text-13px font-medium">{{ $t('page.manage.onlineUpdate.manual.title') }}</span>
        <NButton size="tiny" @click="copyText(manualCommands)">
          {{ $t('page.manage.onlineUpdate.back.copyCmds') }}
        </NButton>
      </div>
      <pre
        class="m-0 max-h-240px overflow-auto rounded-4px bg-gray-100 p-12px font-mono text-12px leading-18px dark:bg-dark"
        >{{ manualCommands }}</pre>
    </div>

    <!-- 进度（执行确认后） -->
    <template v-if="taskId">
      <div class="mt-12px text-14px font-medium">{{ $t('page.manage.onlineUpdate.back.progressTitle') }}</div>
      <TaskProgress :task-id="taskId" @terminal="handleTerminal" />
    </template>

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
