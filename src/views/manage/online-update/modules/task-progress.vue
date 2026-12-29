<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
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
/** 重启断连期间退避到 3 秒（UI-SPEC 0.4） */
const POLL_INTERVAL_DISCONNECTED = 3000;
const MAX_WAIT = 3 * 60 * 1000;
const LOG_KEEP = 5000;
const LOG_PAGE = 500;

const task = ref<Api.OnlineUpdate.TaskDetail | null>(null);
const logLines = ref<string[]>([]);
const logEndLine = ref(0);
const logFilter = ref('');
const autoScroll = ref(true);
const logBoxRef = ref<HTMLElement | null>(null);
const restarting = ref(false);
const waitTimedOut = ref(false);

let timer: ReturnType<typeof setTimeout> | null = null;
let polling = false;
let inFlight = false;
let inFlightGen = -1;
/** 每次启动/停止递增，旧任务的迟到响应据此丢弃 */
let generation = 0;
let disconnectedSince = 0;
let terminalEmitted = false;

/** 后端 getTask 原样返回 status.json，阶段字段是 state；兼容 phase */
function phaseOf(detail: Api.OnlineUpdate.TaskDetail | null) {
  const raw = detail?.state ?? detail?.phase;
  return raw ? String(raw) : '';
}

const phase = computed(() => phaseOf(task.value) || 'IDLE');

/** 真正的终态：停止轮询并通知父组件 */
const isTerminalPhase = (value: string) => ['SUCCESS', 'ROLLED_BACK', 'ROLLBACK_FAILED', 'FAILED'].includes(value);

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

/** 步骤视图：后端 steps 元素为 {key, name, suggested, state}，兼容旧的 {kind, title, status} */
interface StepView {
  key: string;
  kind: string;
  title: string;
  detail?: string;
  status: string;
}

const FIXED_KEYS = ['reset', 'pull', 'pip', 'restart'];

function normalizeStepStatus(value?: string) {
  switch (value) {
    case 'running':
    case 'process':
    case 'run':
      return 'process';
    case 'success':
    case 'finish':
    case 'ok':
      return 'finish';
    case 'failed':
    case 'error':
    case 'fail':
      return 'error';
    case 'skipped':
    case 'skip':
      return 'skip';
    default:
      return 'wait';
  }
}

const steps = computed<StepView[]>(() =>
  (task.value?.steps ?? []).map((raw, index) => {
    const step = raw as Api.OnlineUpdate.TaskStep & {
      key?: string;
      name?: string;
      suggested?: boolean;
      state?: string;
    };
    const key = String(step.key ?? index);
    let kind = step.kind ?? '';
    if (!kind) {
      if (key.startsWith('rollback')) kind = 'rollback';
      else if (step.suggested) kind = 'suggested';
      else if (FIXED_KEYS.includes(key)) kind = 'fixed';
    }
    return {
      key,
      kind,
      title: step.title ?? step.name ?? key,
      detail: step.detail,
      status: normalizeStepStatus(step.status ?? step.state)
    };
  })
);

function stepText(status: string) {
  if (status === 'process') return $t('page.manage.onlineUpdate.step.process');
  if (status === 'finish') return $t('page.manage.onlineUpdate.step.finish');
  if (status === 'error') return $t('page.manage.onlineUpdate.step.error');
  if (status === 'skip') return $t('page.manage.onlineUpdate.step.skip');
  return $t('page.manage.onlineUpdate.step.wait');
}

function stepTagType(status: string) {
  if (status === 'finish') return 'success';
  if (status === 'error') return 'error';
  if (status === 'process') return 'info';
  return 'default';
}

function kindText(kind: string) {
  if (kind === 'fixed') return $t('page.manage.onlineUpdate.tag.fixed');
  if (kind === 'suggested') return $t('page.manage.onlineUpdate.tag.suggested');
  if (kind === 'rollback') return $t('page.manage.onlineUpdate.tag.rollback');
  return kind;
}

function onStepTagType(kind: string) {
  if (kind === 'fixed') return 'success';
  if (kind === 'rollback') return 'warning';
  return 'info';
}

/** 失败类终态展示错误码与说明；后端字段为 errorCode / errorMsg，兼容 error 对象 */
const errorText = computed(() => {
  const detail = task.value;
  if (!detail || !['FAILED', 'ROLLED_BACK', 'ROLLBACK_FAILED', 'STALLED'].includes(phase.value)) return '';
  const legacy = detail.error;
  const code = detail.errorCode ?? (typeof legacy === 'object' && legacy ? legacy.code : undefined);
  const msg =
    detail.errorMsg ?? (typeof legacy === 'object' && legacy ? legacy.msg : typeof legacy === 'string' ? legacy : '');
  return [code, msg].filter(Boolean).join('：');
});

/** 手工应急命令：后端字段为 emergencyCmds，兼容 manualCommands */
const emergencyText = computed(() => {
  const detail = task.value;
  if (!detail || !['FAILED', 'ROLLBACK_FAILED', 'STALLED'].includes(phase.value)) return '';
  const cmds = detail.emergencyCmds ?? detail.manualCommands;
  if (!cmds) return '';
  return Array.isArray(cmds) ? cmds.join('\n') : String(cmds);
});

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

async function scrollLogToBottom() {
  if (!autoScroll.value) return;
  await nextTick();
  const el = logBoxRef.value;
  if (el) el.scrollTop = el.scrollHeight;
}

/** 日志行轻量着色（仅样式，不做 HTML 注入；优先级：错误 > 成功 > 警告 > 命令 > 弱化） */
function logLineClass(line: string) {
  if (/E6\d{3}|ERROR|FATAL|Traceback|失败|错误|timeout/i.test(line)) return 'ln-err';
  if (/SUCCESS|探测通过|成功/.test(line)) return 'ln-ok';
  if (/WARN|ROLLED_BACK|回滚|警告/i.test(line)) return 'ln-warn';
  if (/^\s*(\$|#|>)/.test(line)) return 'ln-cmd';
  if (/^\s*[([]\]|（示例）/.test(line)) return 'ln-dim';
  return '';
}

/** 兼容两种日志返回：对象（修复后的后端）与旧后端的数组 [total, lines, start, end, ...] */
function normalizeLog(data: unknown): { lines: string[]; endLine: number; hasMoreAfter: boolean } | null {
  if (Array.isArray(data)) {
    const lines = Array.isArray(data[1]) ? (data[1] as string[]) : [];
    return { lines, endLine: Number(data[3] ?? 0), hasMoreAfter: Boolean(data[5]) };
  }
  if (data && typeof data === 'object') {
    const obj = data as Partial<Api.OnlineUpdate.TaskLogContent>;
    return {
      lines: Array.isArray(obj.lines) ? obj.lines : [],
      endLine: Number(obj.endLine ?? 0),
      hasMoreAfter: Boolean(obj.hasMoreAfter)
    };
  }
  return null;
}

async function appendLog(gen: number) {
  // 单次最多取 LOG_PAGE 行，落后较多时连续补齐
  for (let round = 0; round < 20; round += 1) {
    const before = logEndLine.value;
    const { data, error } = await fetchOnlineUpdateTaskLog({ taskId: props.taskId, limit: LOG_PAGE, after: before });
    if (gen !== generation) return;
    if (error || !data) return;
    const page = normalizeLog(data);
    if (!page) return;
    if (page.lines.length) {
      logLines.value = [...logLines.value, ...page.lines].slice(-LOG_KEEP);
      scrollLogToBottom();
    }
    if (page.endLine > logEndLine.value) logEndLine.value = page.endLine;
    if (!page.hasMoreAfter || logEndLine.value <= before) return;
  }
}

function markDisconnected() {
  restarting.value = true;
  if (!disconnectedSince) disconnectedSince = Date.now();
  if (Date.now() - disconnectedSince > MAX_WAIT) {
    waitTimedOut.value = true;
    stopPolling();
  }
}

async function pollOnce() {
  // 同一轮询代内不并发；切换任务后旧请求未返回也不阻塞新任务的首次查询
  if (inFlight && inFlightGen === generation) return;
  inFlight = true;
  inFlightGen = generation;
  const gen = generation;
  try {
    const { data, error } = await fetchOnlineUpdateTask(props.taskId);
    if (gen !== generation) return;

    // oms 重启期间接口会短暂失败：容忍网络错误，退避等待，不登出、不报错退出
    if (error || !data) {
      markDisconnected();
      return;
    }

    restarting.value = false;
    disconnectedSince = 0;
    task.value = data;

    await appendLog(gen);
    if (gen !== generation) return;

    const currentPhase = phaseOf(data);
    if (isTerminalPhase(currentPhase)) {
      // 终态后再补一次日志，确保最后几行已显示
      await appendLog(gen);
      if (gen !== generation) return;
      stopPolling();
      if (!terminalEmitted) {
        terminalEmitted = true;
        emit('terminal', currentPhase, data);
      }
    }
  } catch {
    if (gen === generation) markDisconnected();
  } finally {
    if (inFlightGen === gen) inFlight = false;
  }
}

function scheduleNext() {
  if (!polling) return;
  timer = setTimeout(
    async () => {
      timer = null;
      await pollOnce();
      scheduleNext();
    },
    restarting.value ? POLL_INTERVAL_DISCONNECTED : POLL_INTERVAL
  );
}

function startPolling() {
  stopPolling();
  polling = true;
  terminalEmitted = false;
  disconnectedSince = 0;
  waitTimedOut.value = false;
  restarting.value = false;
  pollOnce().finally(scheduleNext);
}

function stopPolling() {
  polling = false;
  generation += 1;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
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
}

function copyLog() {
  copyText(filteredLines.value.join('\n'));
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

watch(
  () => props.taskId,
  () => {
    task.value = null;
    logLines.value = [];
    logEndLine.value = 0;
    startPolling();
  }
);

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
      <li v-for="(step, index) in steps" :key="step.key" class="mb-6px flex items-start gap-8px">
        <NTag v-if="step.kind" :type="onStepTagType(step.kind)" size="small">{{ kindText(step.kind) }}</NTag>
        <div class="min-w-0 flex-1">
          <div class="text-13px">
            {{ index + 1 }}. {{ step.title }}
            <NTag :type="stepTagType(step.status)" size="small" class="ml-8px">{{ stepText(step.status) }}</NTag>
          </div>
          <div v-if="step.detail" class="text-12px text-gray-500">{{ step.detail }}</div>
        </div>
      </li>
    </ol>

    <NAlert v-if="errorText" type="error">{{ errorText }}</NAlert>
    <pre
      v-if="emergencyText"
      class="m-0 overflow-auto rounded-4px bg-gray-100 p-8px font-mono text-12px dark:bg-dark"
      >{{ emergencyText }}</pre>

    <!-- 日志工具栏（面板上方） -->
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

    <!-- 日志面板（深色底、等宽 13/20，亮暗模式一致） -->
    <div ref="logBoxRef" class="log-panel" @scroll="onLogScroll">
      <div v-for="(line, index) in visibleLogLines" :key="index" :class="logLineClass(line)">{{ line }}</div>
    </div>
    <div v-if="isLogTruncated" class="text-12px op-40">{{ $t('page.manage.onlineUpdate.log.truncated') }}</div>
  </div>
</template>

<style scoped>
/* 仅本页日志面板：深色底、系统等宽栈、浅边框（亮暗模式均保持深底） */
.log-panel {
  font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace;
  font-size: 13px;
  line-height: 20px;
  color: #d4d4d8;
  background: #0f1115;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 12px 14px;
  max-height: 320px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  tab-size: 2;
}
.log-panel .ln-cmd {
  color: #9cdcfe;
}
.log-panel .ln-ok {
  color: #7ee2a8;
}
.log-panel .ln-warn {
  color: #f0c36a;
}
.log-panel .ln-err {
  color: #ff8a8a;
}
.log-panel .ln-dim {
  color: #8b8f98;
}
</style>
