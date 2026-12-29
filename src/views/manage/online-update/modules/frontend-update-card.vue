<script setup lang="tsx">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchOnlineUpdateUploadChunk,
  fetchOnlineUpdateUploadComplete,
  fetchOnlineUpdateUploadInit
} from '@/service/api';
import { $t } from '@/locales';
import { sha256Blob } from './hash';
import TaskProgress from './task-progress.vue';

defineOptions({ name: 'FrontendUpdateCard' });

interface Props {
  /** 总览（互斥占用 / layoutOk 门禁） */
  overview: Api.OnlineUpdate.Overview | null;
  /** 前端发布任务 id（发布确认后由父组件传入，进入进度视图） */
  taskId: string | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'publish', uploadId: string): void;
  (e: 'terminal', phase: string, task: Api.OnlineUpdate.TaskDetail | null): void;
}

const emit = defineEmits<Emits>();

const CHUNK_SIZE_DEFAULT = 2 * 1024 * 1024;
const MAX_RETRY = 3;
const ZIP_MAX = 200 * 1024 * 1024;
const RAW_MAX = 600 * 1024 * 1024;
const ENTRIES_MAX = 20000;
const RESERVED_TOP_DIRS = ['Soybean-backend', 'tempFile', 'uploadFile', 'updater', 'dist_releases'];
const STORE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'woff', 'woff2', 'ttf', 'eot', 'ico', 'mp3', 'mp4']);

// ==================== 选择与校验 ====================

const source = ref<'folder' | 'zip'>('folder');
const ignoreMap = ref(true);
const dragOver = ref(false);
const zipInputRef = ref<HTMLInputElement | null>(null);
const folderInputRef = ref<HTMLInputElement | null>(null);

const pickedEntries = ref<Array<{ path: string; file: File; level: 0 | 6 }>>([]);
const rawSize = ref(0);
const reservedHit = ref('');
const missingIndex = ref(false);
const limitsText = ref('');

/** 收集 File 列表为 {path, file}（zip 单文件；folder 输入取 webkitRelativePath） */
function filesToEntries(list: FileList | File[]): Array<{ path: string; file: File }> {
  return Array.from(list).map(file => ({
    path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    file
  }));
}

/** 拖拽文件夹：递归读取 DataTransferItem（webkitGetAsEntry） */
async function collectFromDataTransfer(items: DataTransferItemList): Promise<File[]> {
  const files: File[] = [];

  function readEntry(entry: FileSystemEntry, prefix: string): Promise<void> {
    if (entry.isFile) {
      return new Promise(resolve => {
        (entry as FileSystemFileEntry).file(
          file => {
            Object.assign(file, { __relativePath: prefix + file.name });
            files.push(file);
            resolve();
          },
          () => resolve()
        );
      });
    }
    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      return new Promise(resolve => {
        reader.readEntries(
          async children => {
            for (const child of children) {
              await readEntry(child, `${prefix}${entry.name}/`);
            }
            resolve();
          },
          () => resolve()
        );
      });
    }
    return Promise.resolve();
  }

  const dragEntries: FileSystemEntry[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const entry = items[i].webkitGetAsEntry?.();
    if (entry) dragEntries.push(entry);
  }
  for (const entry of dragEntries) {
    await readEntry(entry, '');
  }
  return files;
}

function levelOf(path: string): 0 | 6 {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  return STORE_EXTS.has(ext) ? 0 : 6;
}

interface ValidatedEntries {
  ok: boolean;
  reservedHit: string;
  missingIndex: boolean;
  limitsText: string;
  entries: Array<{ path: string; file: File; level: 0 | 6 }>;
  rawSize: number;
}

function validateEntries(list: Array<{ path: string; file: File }>): ValidatedEntries {
  const isJunk = (path: string) =>
    path.endsWith('.DS_Store') ||
    path.includes('__MACOSX/') ||
    path.includes('/.git/') ||
    path.split('/').includes('node_modules');

  const filtered = list.filter(entry => !isJunk(entry.path) && !(ignoreMap.value && entry.path.endsWith('.map')));

  const reservedEntry = filtered.find(entry => RESERVED_TOP_DIRS.includes(entry.path.split('/')[0]));

  // zip 来源客户端无法查看包内条目：只校验 zip 大小，index.html/条目数交由后端预检
  if (source.value === 'zip') {
    const zipFile = filtered[0];
    const limitsHint =
      zipFile && zipFile.file.size > ZIP_MAX ? `zip 大小超过 ${(ZIP_MAX / 1024 / 1024).toFixed(0)} MB 上限` : '';

    return {
      ok: Boolean(zipFile) && !limitsHint,
      reservedHit: '',
      missingIndex: false,
      limitsText: limitsHint,
      entries: filtered.map(entry => ({ path: entry.path, file: entry.file, level: levelOf(entry.path) })),
      rawSize: zipFile?.file.size ?? 0
    };
  }

  const hasIndex = filtered.some(entry => entry.path === 'index.html' || /^[^/]+\/index\.html$/.test(entry.path));
  const totalRaw = filtered.reduce((sum, entry) => sum + entry.file.size, 0);

  let limitsHint = '';
  if (filtered.length > ENTRIES_MAX) limitsHint = `条目数 ${filtered.length} 超过上限 ${ENTRIES_MAX}`;
  else if (totalRaw > RAW_MAX) limitsHint = `原始总大小超过 ${(RAW_MAX / 1024 / 1024).toFixed(0)} MB 上限`;

  const reservedHint = reservedEntry ? $t('page.manage.onlineUpdate.front.rejectReserved') : '';
  const missing = !hasIndex;

  return {
    ok: !reservedEntry && hasIndex && !limitsHint,
    reservedHit: reservedHint,
    missingIndex: missing,
    limitsText: limitsHint,
    entries: filtered.map(entry => ({ path: entry.path, file: entry.file, level: levelOf(entry.path) })),
    rawSize: totalRaw
  };
}

// ==================== 压缩 / sha256 / 上传状态 ====================

interface StageState {
  status: 'idle' | 'processing' | 'done' | 'skip' | 'paused';
  done: number;
  total: number;
  rawBytes: number;
  outBytes: number;
  pct: number;
}

const compressStage = ref<StageState>({ status: 'idle', done: 0, total: 0, rawBytes: 0, outBytes: 0, pct: 0 });
const hashStage = ref<StageState & { hash: string }>({
  status: 'idle',
  done: 0,
  total: 0,
  rawBytes: 0,
  outBytes: 0,
  pct: 0,
  hash: ''
});
const uploadStage = ref<StageState & { chunkDone: number; chunkTotal: number; retries: number }>({
  status: 'idle',
  done: 0,
  total: 0,
  rawBytes: 0,
  outBytes: 0,
  pct: 0,
  chunkDone: 0,
  chunkTotal: 0,
  retries: 0
});

const zipBlob = ref<Blob | null>(null);
const zipSha = ref('');
const zipName = ref('');
const uploadId = ref('');
const receivedIndexes = ref<Set<number>>(new Set());
const confirmedBytes = ref(0);
const precheck = ref<Api.OnlineUpdate.UploadCompleteResult | null>(null);

// ==================== 发布终态提示 ====================

const terminalPhase = ref('');
/** 发布任务已创建且未到终态 */
const running = computed(() => Boolean(props.taskId) && !terminalPhase.value);

watch(
  () => props.taskId,
  () => {
    terminalPhase.value = '';
  }
);

function handleTerminal(phase: string, task: Api.OnlineUpdate.TaskDetail | null) {
  terminalPhase.value = phase;
  // 本次上传已用于发布，清空后可重新选择文件再次发布
  if (uploadStage.value.status === 'done') handleReselect();
  emit('terminal', phase, task);
}

const terminalView = computed(() => {
  switch (terminalPhase.value) {
    case 'SUCCESS':
      return {
        type: 'success' as const,
        title: $t('page.manage.onlineUpdate.front.okTitle'),
        body: $t('page.manage.onlineUpdate.front.okBody')
      };
    case 'ROLLED_BACK':
      return {
        type: 'warning' as const,
        title: $t('page.manage.onlineUpdate.front.rollbackTitle'),
        body: $t('page.manage.onlineUpdate.front.rollbackBody')
      };
    default:
      return null;
  }
});

const publishDisabled = computed(() => {
  if (!props.overview?.layoutOk) return true;
  if (props.overview.busy) return true;
  if (!precheck.value?.canPublish) return true;
  if (uploadStage.value.status !== 'done') return true;
  return false;
});

// ==================== 压缩（Web Worker，fflate 流式） ====================

let compressWorker: Worker | null = null;
/** 当前分片请求的中止控制器（组件卸载时中止进行中的上传） */
let activeController: AbortController | null = null;

function compressInWorker(entries: Array<{ path: string; file: File; level: 0 | 6 }>): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const outParts: BlobPart[] = [];
    let fileIndex = 0;
    let chunkOffset = 0;
    let outTotal = 0;
    let activeFile: File | null = null;

    const worker = new Worker(new URL('./zip.worker.ts', import.meta.url), { type: 'module' });
    compressWorker = worker;

    const pump = () => {
      if (!activeFile) return;
      const slice = activeFile.slice(chunkOffset, chunkOffset + 4 * 1024 * 1024);
      chunkOffset += slice.size;
      const done = chunkOffset >= activeFile.size;
      slice.arrayBuffer().then(buffer => {
        worker.postMessage({ type: 'chunk', data: buffer, last: done }, [buffer]);
      });
    };

    const sendFileHeader = () => {
      if (fileIndex >= entries.length) {
        worker.postMessage({ type: 'end' }, []);
        return;
      }
      const entry = entries[fileIndex];
      chunkOffset = 0;
      activeFile = entry.file;
      worker.postMessage({ type: 'file', name: entry.path, level: entry.level }, []);
      // 消息按序投递：file 头之后立刻开始泵第一个分片
      pump();
    };

    worker.addEventListener('message', (event: MessageEvent) => {
      const msg = event.data as { type: string; data?: Uint8Array; message?: string };
      switch (msg.type) {
        case 'out':
          if (msg.data?.byteLength) {
            outParts.push(msg.data as unknown as BlobPart);
            outTotal += msg.data.byteLength;
            compressStage.value.outBytes = outTotal;
          }
          break;
        case 'file-done':
          fileIndex += 1;
          compressStage.value.done = fileIndex;
          compressStage.value.pct = Math.round((fileIndex / entries.length) * 100);
          sendFileHeader();
          break;
        case 'done': {
          const blob = new Blob(outParts, { type: 'application/zip' });
          worker.terminate();
          compressWorker = null;
          resolve(blob);
          break;
        }
        case 'error':
          worker.terminate();
          compressWorker = null;
          reject(new Error(msg.message ?? 'zip worker error'));
          break;
        default:
          break;
      }
    });

    worker.addEventListener('error', event => {
      worker.terminate();
      compressWorker = null;
      reject(new Error(event.message || 'zip worker crashed'));
    });

    sendFileHeader();
  });
}

onBeforeUnmount(() => {
  compressWorker?.terminate();
  compressWorker = null;
  activeController?.abort();
  activeController = null;
});

function handleReselect() {
  activeController?.abort();
  pickedEntries.value = [];
  rawSize.value = 0;
  resetPipeline();
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ==================== 分片上传（并发 3，重试 3 次） ====================

async function uploadChunks(
  targetUploadId: string,
  chunkSize: number,
  blob: Blob,
  received: number[],
  onChunkOk: (index: number, bytes: number) => void
): Promise<boolean> {
  const pending: number[] = [];
  const total = Math.ceil(blob.size / chunkSize);
  for (let index = 0; index < total; index += 1) {
    if (!received.includes(index)) pending.push(index);
  }

  let cursor = 0;
  let aborted = false;

  async function runner() {
    while (cursor < pending.length && !aborted) {
      const index = pending[cursor];
      cursor += 1;
      const start = index * chunkSize;
      const part = blob.slice(start, Math.min(start + chunkSize, blob.size));
      const file = new File([part], `chunk-${index}`);

      let attempt = 0;
      let ok = false;
      while (!ok && attempt < MAX_RETRY) {
        const controller = new AbortController();
        activeController = controller;
        const { error } = await fetchOnlineUpdateUploadChunk({
          uploadId: targetUploadId,
          index,
          file,
          signal: controller.signal
        });
        if (!error) {
          ok = true;
        } else {
          attempt += 1;
          uploadStage.value.retries = attempt;
          if (attempt < MAX_RETRY) {
            await sleep(500 * 2 ** (attempt - 1));
          }
        }
      }

      if (ok) {
        // 进度记账统一由调用方的 onChunkOk 处理，此处重复累加会导致百分比翻倍
        onChunkOk(index, part.size);
      } else {
        aborted = true;
      }
    }
  }

  await Promise.all([runner(), runner(), runner()]);
  return !aborted;
}

// ==================== 上传流水线 ====================

async function startPipeline(entries: Array<{ path: string; file: File; level: 0 | 6 }>, rawTotal: number) {
  try {
    // 1) 浏览器端压缩（zip 来源跳过，直接用所选 zip）
    let zip: Blob | null = null;
    if (source.value === 'zip') {
      compressStage.value.status = 'skip';
      compressStage.value.rawBytes = rawTotal;
      compressStage.value.outBytes = rawTotal;
      zip = entries[0]?.file ?? null;
    } else {
      compressStage.value.status = 'processing';
      compressStage.value.total = entries.length;
      const blob = await compressInWorker(entries);
      zipBlob.value = blob;
      compressStage.value.rawBytes = rawTotal;
      compressStage.value.outBytes = blob.size;
      compressStage.value.pct = 100;
      compressStage.value.status = 'done';
      zip = blob;
    }

    if (!zip) {
      uploadStage.value.status = 'paused';
      return;
    }

    // 2) sha256
    hashStage.value.status = 'processing';
    zipSha.value = await sha256Blob(zip, pct => {
      hashStage.value.pct = pct;
      hashStage.value.status = 'processing';
    });
    hashStage.value.hash = zipSha.value;
    hashStage.value.status = 'done';

    // 3) 分片上传
    uploadStage.value.status = 'processing';
    uploadStage.value.total = Math.ceil(zip.size / CHUNK_SIZE_DEFAULT);
    uploadStage.value.chunkTotal = uploadStage.value.total;
    const initResult = await fetchOnlineUpdateUploadInit({
      fileName: zipName.value,
      size: zip.size,
      sha256: zipSha.value,
      chunkSize: CHUNK_SIZE_DEFAULT,
      totalChunks: uploadStage.value.total,
      source: source.value === 'zip' ? 'zip' : 'folder',
      rawSize: rawTotal,
      fileCount: entries.length
    });

    if (initResult.error || !initResult.data) {
      uploadStage.value.status = 'paused';
      return;
    }
    uploadId.value = initResult.data.uploadId;
    receivedIndexes.value = new Set(initResult.data.received);

    const ok = await uploadChunks(
      uploadId.value,
      initResult.data.chunkSize,
      zip,
      initResult.data.received,
      (index, bytes) => {
        receivedIndexes.value.add(index);
        confirmedBytes.value += bytes;
        uploadStage.value.chunkDone = receivedIndexes.value.size;
        uploadStage.value.pct = Math.round((confirmedBytes.value / zip.size) * 100);
      }
    );

    if (!ok) {
      uploadStage.value.status = 'paused';
      return;
    }

    // 4) 完成并获取预检
    const completeResult = await fetchOnlineUpdateUploadComplete(uploadId.value);
    if (completeResult.error || !completeResult.data) {
      uploadStage.value.status = 'paused';
      return;
    }
    precheck.value = completeResult.data;
    uploadStage.value.status = 'done';
  } catch (error) {
    uploadStage.value.status = 'paused';
    window.$message?.error(error instanceof Error ? error.message : String(error));
  }
}

// ==================== 事件 ====================

function acceptEntries(entries: Array<{ path: string; file: File }>) {
  const result = validateEntries(entries);
  reservedHit.value = result.reservedHit;
  missingIndex.value = result.missingIndex;
  limitsText.value = result.limitsText;

  if (!result.ok) {
    window.$message?.error(
      result.reservedHit || (result.missingIndex ? $t('page.manage.onlineUpdate.error.E6204') : result.limitsText)
    );
    return;
  }

  pickedEntries.value = result.entries;
  rawSize.value = result.rawSize;
  zipName.value = source.value === 'zip' ? (result.entries[0]?.file.name ?? '') : `dist-${formatNow()}.zip`;
  resetPipeline();
  startPipeline(result.entries, result.rawSize);
}

function resetPipeline() {
  compressStage.value = { status: 'idle', done: 0, total: 0, rawBytes: 0, outBytes: 0, pct: 0 };
  hashStage.value = { status: 'idle', done: 0, total: 0, rawBytes: 0, outBytes: 0, pct: 0, hash: '' };
  uploadStage.value = {
    status: 'idle',
    done: 0,
    total: 0,
    rawBytes: 0,
    outBytes: 0,
    pct: 0,
    chunkDone: 0,
    chunkTotal: 0,
    retries: 0
  };
  zipBlob.value = null;
  zipSha.value = '';
  uploadId.value = '';
  receivedIndexes.value = new Set();
  confirmedBytes.value = 0;
  precheck.value = null;
}

function onPickFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.files?.length) return;
  acceptEntries(filesToEntries(input.files));
  input.value = '';
}

function onDrop(event: DragEvent) {
  event.preventDefault();
  dragOver.value = false;
  if (!event.dataTransfer) return;
  if (source.value === 'zip') {
    if (event.dataTransfer.files.length) acceptEntries(filesToEntries(event.dataTransfer.files));
    return;
  }
  collectFromDataTransfer(event.dataTransfer.items).then(files => {
    acceptEntries(filesToEntries(files));
  });
}

function formatNow() {
  const now = new Date();
  const pad = (value: number, width = 2) => String(value).padStart(width, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function formatMB(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function precheckResultTag(status?: string) {
  if (status === 'pass') return 'success';
  if (status === 'warn') return 'warning';
  return 'error';
}

const precheckColumns: DataTableColumns<Api.OnlineUpdate.PrecheckItem> = [
  { title: $t('page.manage.onlineUpdate.front.precheckColItem'), key: 'name', align: 'left' },
  {
    title: $t('page.manage.onlineUpdate.front.precheckColResult'),
    key: 'status',
    align: 'center',
    width: 90,
    render: row => (
      <NTag type={precheckResultTag(row.status)} size="small">
        {row.status}
      </NTag>
    )
  },
  { title: $t('page.manage.onlineUpdate.front.precheckColNote'), key: 'detail', align: 'left' }
];
</script>

<template>
  <NCard :title="$t('page.manage.onlineUpdate.front.title')" :bordered="false" size="small" class="card-wrapper">
    <!-- 选择区 -->
    <NRadioGroup v-model:value="source" class="mb-8px" :disabled="running">
      <NRadioButton value="folder">{{ $t('page.manage.onlineUpdate.front.sourceFolder') }}</NRadioButton>
      <NRadioButton value="zip">{{ $t('page.manage.onlineUpdate.front.sourceZip') }}</NRadioButton>
    </NRadioGroup>
    <div
      class="flex flex-col items-center justify-center gap-8px rounded-6px border border-dashed border-gray-300 p-24px dark:border-gray-600"
      :class="dragOver ? 'border-primary' : ''"
      @dragover.prevent="dragOver = true"
      @dragleave="dragOver = false"
      @drop="onDrop"
    >
      <span>{{ $t('page.manage.onlineUpdate.front.dropHint') }}</span>
      <NButton size="small" @click="source === 'zip' ? zipInputRef?.click() : folderInputRef?.click()">
        {{
          source === 'zip'
            ? $t('page.manage.onlineUpdate.front.sourceZip')
            : $t('page.manage.onlineUpdate.front.sourceFolder')
        }}
      </NButton>
      <div class="mt-4px flex items-center gap-8px">
        <NSwitch v-model:value="ignoreMap" size="small" :disabled="running" />
        <span class="text-13px op-70">{{ $t('page.manage.onlineUpdate.front.ignoreMap') }}</span>
      </div>
    </div>
    <input ref="zipInputRef" type="file" accept=".zip,application/zip" hidden @change="onPickFiles" />
    <input ref="folderInputRef" type="file" webkitdirectory hidden multiple @change="onPickFiles" />

    <NAlert v-if="reservedHit" type="error" class="mt-8px">{{ reservedHit }}</NAlert>
    <NAlert v-if="missingIndex" type="warning" class="mt-8px">
      {{ $t('page.manage.onlineUpdate.error.E6204') }}
    </NAlert>
    <NAlert v-if="limitsText" type="error" class="mt-8px">{{ limitsText }}</NAlert>

    <!-- 进度：压缩 / sha256 / 分片上传（8px 高、圆角 4、无内置指示器，说明文字在右侧） -->
    <div v-if="pickedEntries.length" class="mt-12px flex flex-col gap-8px">
      <div class="flex items-center gap-8px">
        <span class="w-110px shrink-0 text-13px">{{ $t('page.manage.onlineUpdate.front.compress') }}</span>
        <NProgress
          type="line"
          :height="8"
          :border-radius="4"
          :show-indicator="false"
          :percentage="compressStage.pct"
          :status="compressStage.status === 'done' ? 'success' : 'default'"
          class="flex-1"
        />
        <span class="w-340px text-right text-12px text-gray-500">
          {{
            compressStage.status === 'skip'
              ? $t('page.manage.onlineUpdate.front.compressSkip')
              : compressStage.status === 'done'
                ? `${compressStage.done} 个文件：${formatMB(compressStage.rawBytes)} → ${formatMB(compressStage.outBytes)}`
                : $t('page.manage.onlineUpdate.front.compressProgress', {
                    done: compressStage.done,
                    total: compressStage.total
                  })
          }}
        </span>
      </div>
      <div class="flex items-center gap-8px">
        <span class="w-110px shrink-0 text-13px">{{ $t('page.manage.onlineUpdate.front.sha256') }}</span>
        <NProgress
          type="line"
          :height="8"
          :border-radius="4"
          :show-indicator="false"
          :percentage="hashStage.pct"
          :status="hashStage.status === 'done' ? 'success' : 'default'"
          class="flex-1"
        />
        <span class="w-340px text-right text-12px text-gray-500">
          {{
            hashStage.status === 'done'
              ? `${zipSha.slice(0, 8)}…（${$t('page.manage.onlineUpdate.front.hashDone')}）`
              : ''
          }}
        </span>
      </div>
      <div class="flex items-center gap-8px">
        <span class="w-110px shrink-0 text-13px">{{ $t('page.manage.onlineUpdate.front.upload') }}</span>
        <NProgress
          type="line"
          :height="8"
          :border-radius="4"
          :show-indicator="false"
          :percentage="uploadStage.pct"
          :status="uploadStage.status === 'done' ? 'success' : uploadStage.status === 'paused' ? 'error' : 'default'"
          class="flex-1"
        />
        <span class="w-340px text-right text-12px text-gray-500">
          {{
            uploadStage.status === 'paused'
              ? $t('page.manage.onlineUpdate.front.uploadPaused')
              : `${uploadStage.chunkDone} / ${uploadStage.chunkTotal}`
          }}
        </span>
      </div>
    </div>

    <!-- 后端预检表 -->
    <NDataTable
      v-if="precheck"
      size="small"
      class="mt-12px"
      :single-line="false"
      :columns="precheckColumns"
      :data="precheck.checks"
      :row-key="(row: Api.OnlineUpdate.PrecheckItem) => row.key"
    />

    <!-- 操作按钮 -->
    <div class="mt-12px flex items-center gap-12px">
      <NButton type="primary" :disabled="publishDisabled || running" @click="emit('publish', uploadId)">
        {{ running ? $t('page.manage.onlineUpdate.front.publishing') : $t('page.manage.onlineUpdate.front.publish') }}
      </NButton>
      <NButton :disabled="uploadStage.status === 'processing'" @click="handleReselect">
        {{ $t('page.manage.onlineUpdate.front.reselect') }}
      </NButton>
    </div>

    <!-- 发布进度（发布确认后；更新卡内的内嵌子卡，对应原型 #front-progress 子节） -->
    <NCard
      v-if="taskId"
      embedded
      size="small"
      :bordered="false"
      class="mt-12px"
      :title="$t('page.manage.onlineUpdate.front.progressTitle')"
    >
      <TaskProgress :key="taskId" :task-id="taskId" @terminal="handleTerminal" />
      <NAlert v-if="terminalView" :type="terminalView.type" class="mt-12px" :title="terminalView.title">
        {{ terminalView.body }}
      </NAlert>
    </NCard>
  </NCard>
</template>

<style scoped></style>
