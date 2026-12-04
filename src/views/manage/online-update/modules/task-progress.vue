<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { fetchOnlineUpdateTask, fetchOnlineUpdateTaskLog } from '@/service/api';
import { $t } from '@/locales';

defineOptions({ name: 'TaskProgress' });

interface Props {
  taskId: string;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'terminal', phase: string, task: Api.OnlineUpdate.TaskDetail | null): void;
}

const emit = defineEmits<Emits>();

const POLL_INTERVAL = 1500;
const MAX_WAIT = 3 * 60 * 1000;
const LOG_KEEP = 5000;

const task = ref<Api.OnlineUpdate.TaskDetail | null>(null);
const logLines = ref<string[]>([]);
const logEndLine = ref(0);
const logFilter = ref('');
const autoScroll = ref(true);
const logBoxRef = ref<HTMLElement | null>(null);
const restarting = ref(false);
const waitTimedOut = ref(false);

let timer: ReturnType<typeof setInterval> | null = null;
let waitStartedAt = 0;

const phase = computed(() => String(task.value?.phase ?? 'IDLE'));

const isTerminalPhase = (value: string) =>
  ['SUCCESS', 'ROLLED_BACK', 'ROLLBACK_FAILED', 'FAILED', 'STALLED'].includes(value);

/** phase 枚举 → i18n 键尾（phase.ROLLING_BACK → rollingBack） */
const PHASE_KEY_MAP: Record<string, string> = {
  IDLE: 'idle',
  QUEUED: 'queued',
  RUNNING: 'running',
  RESTARTING: 'restarting',
  PROBING: 'probing',
  SUCCESS: 'success',
  ROLLING_BACK: 'rollingBack',
  ROLLED_BACK: 'rolledBack',
  ROLLBACK_FAILED: 'rollbackFailed',
  FAILED: 'failed',
  STALLED: 'stalled'
};

const phaseTagType = computed(() => {
  switch (phase.value) {
    case 'SUCCESS':
      return 'success';
    case 'ROLLING_BACK':
    case 'ROLLED_BACK':
      return 'warning';
    case 'ROLLBACK_FAILED':
    case 'FAILED':
    case 'STALLED':
      return 'error';
    default:
      return 'info';
  }
});

function phaseText(value: string) {
  const tail = PHASE_KEY_MAP[value];
  if (!tail) return value;
  const key = `page.manage.onlineUpdate.phase.${tail}` as App.I18n.I18nKey;
  const text = $t(key);
  return text === key ? value : text;
}

function stepText(status?: string) {
  if (['process', 'run'].includes(status ?? '')) return $t('page.manage.onlineUpdate.step.process');
  if (['finish', 'ok'].includes(status ?? '')) return $t('page.manage.onlineUpdate.step.finish');
  if (['error', 'fail'].includes(status ?? '')) return $t('page.manage.onlineUpdate.step.error');
  if (status === 'skip') return $t('page.manage.onlineUpdate.step.skip');
  return $t('page.manage.onlineUpdate.step.wait');
}

function stepTagType(status?: string) {
  if (['finish', 'ok'].includes(status ?? '')) return 'success';
  if (['error', 'fail'].includes(status ?? '')) return 'error';
  if (['process', 'run'].includes(status ?? '')) return 'info';
  return 'default';
}

function kindText(kind?: string) {
  if (kind === 'fixed') return $t('page.manage.onlineUpdate.tag.fixed');
  if (kind === 'suggested') return $t('page.manage.onlineUpdate.tag.suggested');
  if (kind === 'rollback') return $t('page.manage.onlineUpdate.tag.rollback');
  return kind ?? '';
}

const filteredLines = computed(() => {
  const keyword = logFilter.value.trim().toLowerCase();
  if (!keyword) return logLines.value;
  return logLines.value.filter(line => line.toLowerCase().includes(keyword));
});

const isLogTruncated = computed(() => filteredLines.value.length > LOG_KEEP);
const visibleLogLines = computed(() =>
  isLogTruncated.value ? filteredLines.value.slice(-LOG_KEEP) : filteredLines.value
);

function onLogScroll() {
  const el = logBoxRef.value;
  if (!el) return;
  autoScroll.value = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
}

async function pollOnce() {
  const { data, error } = await fetchOnlineUpdateTask(props.taskId);

  // oms 重启期间接口会短暂失败：容忍网络错误，退避等待，不登出、不报错退出
  if (error || !data) {
    restarting.value = true;
    if (Date.now() - waitStartedAt > MAX_WAIT) {
      waitTimedOut.value = true;
      stopPolling();
    }
    return;
  }

  restarting.value = false;
  task.value = data;

  await appendLog();

  const currentPhase = String(data.phase ?? '');
  if (isTerminalPhase(currentPhase)) {
    stopPolling();
    emit('terminal', currentPhase, data);
  }
}

async function appendLog() {
  const { data, error } = await fetchOnlineUpdateTaskLog({
    taskId: props.taskId,
    limit: 500,
    after: logEndLine.value
  });
  if (error || !data) return;

  logEndLine.value = data.endLine;
  if (data.lines.length) {
    logLines.value = [...logLines.value, ...data.lines].slice(-LOG_KEEP);
  }
}

function startPolling() {
  stopPolling();
  waitStartedAt = Date.now();
  pollOnce();
  timer = setInterval(() => {
    pollOnce();
  }, POLL_INTERVAL);
}

function stopPolling() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function copyLog() {
  const text = filteredLines.value.join('\n');
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text);
  } else {
    // HTTP 非安全上下文兜底
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.append(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
  }
}

function downloadLog() {
  const blob = new Blob([filteredLines.value.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `online-update-${props.taskId}.log`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function onStepTagType(kind?: string) {
  if (kind === 'fixed') return 'success';
  if (kind === 'rollback') return 'warning';
  return 'info';
}

onMounted(() => {
  startPolling();
});

onBeforeUnmount(() => {
  stopPolling();
});
</script>

<template>
  <div class="flex flex-col gap-12px">
    <div class="flex items-center gap-8px">
      <span class="text-14px">{{ $t('page.manage.onlineUpdate.front.statusLabel') }}</span>
      <NTag :type="phaseTagType" size="small">{{ phaseText(phase) }}</NTag>
    </div>

    <NAlert v-if="restarting && !isTerminalPhase(phase)" type="info">
      {{ $t('page.manage.onlineUpdate.poll.restarting') }}
    </NAlert>
    <NAlert v-if="waitTimedOut" type="error">
      {{ $t('page.manage.onlineUpdate.poll.timeout') }}
    </NAlert>

    <ol class="m-0 list-none p-0">
      <li v-for="(step, index) in task?.steps ?? []" :key="index" class="mb-6px flex items-start gap-8px">
        <NTag :type="onStepTagType(step.kind)" size="small">{{ kindText(step.kind) }}</NTag>
        <div class="min-w-0 flex-1">
          <div class="text-13px">
            {{ step.title }}
            <NTag :type="stepTagType(step.status)" size="small" class="ml-8px">{{ stepText(step.status) }}</NTag>
          </div>
          <div v-if="step.detail" class="text-12px text-gray-500">{{ step.detail }}</div>
        </div>
      </li>
    </ol>

    <div
      ref="logBoxRef"
      class="max-h-320px overflow-auto rounded-4px bg-gray-100 p-12px font-mono text-12px leading-18px dark:bg-dark"
      @scroll="onLogScroll"
    >
      <div v-for="(line, index) in visibleLogLines" :key="index">{{ line }}</div>
    </div>
    <div v-if="isLogTruncated" class="text-12px text-gray-400">{{ $t('page.manage.onlineUpdate.log.truncated') }}</div>

    <div class="flex flex-wrap items-center gap-12px">
      <NInput
        v-model:value="logFilter"
        size="small"
        class="w-200px"
        clearable
        :placeholder="$t('page.manage.onlineUpdate.log.filter')"
      />
      <NButton size="small" @click="copyLog">{{ $t('page.manage.onlineUpdate.log.copy') }}</NButton>
      <NButton size="small" @click="downloadLog">{{ $t('page.manage.onlineUpdate.log.download') }}</NButton>
    </div>
  </div>
</template>

<style scoped></style>
