<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import ini from 'highlight.js/lib/languages/ini';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import properties from 'highlight.js/lib/languages/properties';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import { fetchDownloadDeliverableFile } from '@/service/api/release-manage';

defineOptions({ name: 'DeliverableFilePreviewModal' });

hljs.registerLanguage('sql', sql);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('json', json);
hljs.registerLanguage('properties', properties);
hljs.registerLanguage('ini', ini);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('python', python);
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);

const props = defineProps<{
  file: Api.ReleaseManage.DeliverableFileRef | null;
}>();

const visible = defineModel<boolean>('visible', { default: false });

const loading = ref(false);
const errorText = ref('');
const content = ref('');
const fullscreen = ref(false);
const codeType = ref('plaintext');

const codeTypeOptions = [
  { label: '纯文本', value: 'plaintext' },
  { label: 'SQL', value: 'sql' },
  { label: 'XML', value: 'xml' },
  { label: 'YAML', value: 'yaml' },
  { label: 'JSON', value: 'json' },
  { label: 'Properties', value: 'properties' },
  { label: 'INI', value: 'ini' },
  { label: 'Shell', value: 'bash' },
  { label: 'Python', value: 'python' },
  { label: 'Java', value: 'java' },
  { label: 'JavaScript', value: 'javascript' }
];

const fileName = computed(() => props.file?.originalName || '文件预览');

function languageOf(name: string) {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (ext === 'sql') return 'sql';
  if (ext === 'xml' || ext === 'html' || ext === 'htm') return 'xml';
  if (ext === 'yml' || ext === 'yaml') return 'yaml';
  if (ext === 'json') return 'json';
  if (ext === 'properties') return 'properties';
  if (ext === 'ini' || ext === 'conf' || ext === 'cfg') return 'ini';
  if (ext === 'sh' || ext === 'bash') return 'bash';
  if (ext === 'py') return 'python';
  if (ext === 'java') return 'java';
  if (ext === 'js' || ext === 'mjs' || ext === 'cjs') return 'javascript';
  return '';
}

const activeLanguage = computed(() => (codeType.value === 'plaintext' ? '' : codeType.value));

function selectCodeTypeByExtension() {
  codeType.value = languageOf(fileName.value) || 'plaintext';
}

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const lines = computed(() => {
  const raw = content.value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const parts = raw.length ? raw.split('\n') : [''];
  const lang = activeLanguage.value;
  return parts.map((line, index) => {
    let html = escapeHtml(line);
    if (lang && line) {
      try {
        html = hljs.highlight(line, { language: lang, ignoreIllegals: true }).value;
      } catch {
        html = escapeHtml(line);
      }
    }
    return { no: index + 1, html: html || ' ' };
  });
});

async function loadFile() {
  const file = props.file;
  errorText.value = '';
  content.value = '';
  if (!file?.fileId) {
    errorText.value = '没有可预览的文件';
    return;
  }
  loading.value = true;
  try {
    const { data, error } = await fetchDownloadDeliverableFile(file.fileId);
    if (error || !data) {
      errorText.value = '预览失败';
      return;
    }
    if (data.type && data.type.includes('application/json')) {
      try {
        const parsed = JSON.parse(await data.text());
        errorText.value = parsed.msg || '预览失败';
      } catch {
        errorText.value = '预览失败';
      }
      return;
    }
    if (data.size > 2 * 1024 * 1024) {
      errorText.value = '文件超过 2MB，请下载后查看';
      return;
    }
    const buf = new Uint8Array(await data.arrayBuffer());
    if (buf.includes(0)) {
      errorText.value = '该文件不是文本内容，无法在线预览，请下载后查看';
      return;
    }
    content.value = new TextDecoder('utf-8').decode(buf);
  } finally {
    loading.value = false;
  }
}

watch(
  () => [visible.value, props.file?.fileId] as const,
  ([show]) => {
    if (show) {
      fullscreen.value = false;
      selectCodeTypeByExtension();
      loadFile();
    }
  }
);
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    class="deliverable-file-preview-modal"
    :class="{ 'is-fullscreen': fullscreen }"
    :title="fileName"
    :style="
      fullscreen
        ? 'width: 100vw; height: 100vh; max-width: 100vw;'
        : 'width: min(1000px, 94vw); min-height: 50vh; max-height: 85vh;'
    "
    :mask-closable="false"
  >
    <template #header-extra>
      <div class="dfp-header-extra">
        <NSelect
          v-model:value="codeType"
          size="small"
          class="dfp-code-type"
          :options="codeTypeOptions"
          :consistent-menu-width="false"
          aria-label="代码类型"
        />
        <NTooltip trigger="hover" placement="bottom">
          <template #trigger>
            <NButton
              quaternary
              circle
              size="small"
              class="dfp-fullscreen"
              :aria-label="fullscreen ? '退出全屏' : '全屏'"
              :aria-pressed="fullscreen"
              @click="fullscreen = !fullscreen"
            >
              <template #icon>
                <icon-gridicons-fullscreen-exit v-if="fullscreen" />
                <icon-gridicons-fullscreen v-else />
              </template>
            </NButton>
          </template>
          {{ fullscreen ? '退出全屏' : '全屏' }}
        </NTooltip>
      </div>
    </template>
    <NSpin :show="loading">
      <div v-if="errorText" class="dfp-error">{{ errorText }}</div>
      <div v-else class="dfp-code" :class="{ fullscreen }">
        <div v-for="line in lines" :key="line.no" class="dfp-line">
          <span class="dfp-no">{{ line.no }}</span>
          <code class="dfp-text" v-html="line.html" />
        </div>
      </div>
    </NSpin>
  </NModal>
</template>

<style>
.deliverable-file-preview-modal.n-card:not(.is-fullscreen) {
  min-height: 50vh;
  max-height: 85vh;
  display: flex;
  flex-direction: column;
}
.deliverable-file-preview-modal:not(.is-fullscreen) .n-card__content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.deliverable-file-preview-modal .n-spin-container,
.deliverable-file-preview-modal .n-spin-content {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}
.deliverable-file-preview-modal .dfp-header-extra {
  display: flex;
  align-items: center;
  gap: 8px;
}
.deliverable-file-preview-modal .dfp-code-type {
  width: 132px;
}
.deliverable-file-preview-modal .dfp-fullscreen {
  border: none;
  box-shadow: none;
  background: transparent;
}
.deliverable-file-preview-modal.n-card,
.deliverable-file-preview-modal {
  border-radius: 16px;
  overflow: hidden;
}
.deliverable-file-preview-modal.is-fullscreen.n-card,
.deliverable-file-preview-modal.is-fullscreen {
  border-radius: 0;
}
.deliverable-file-preview-modal .dfp-error {
  padding: 24px 8px;
  color: #c41d1d;
  font-size: 13px;
}
.deliverable-file-preview-modal:not(.is-fullscreen) .dfp-code,
.deliverable-file-preview-modal:not(.is-fullscreen) .dfp-error {
  min-height: calc(50vh - 108px);
  max-height: calc(85vh - 108px);
}
.deliverable-file-preview-modal .dfp-code {
  flex: 1;
  min-height: 0;
  height: 100%;
  overflow: auto;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  background: #f8fafc;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.6;
}
.deliverable-file-preview-modal.is-fullscreen .n-card__content,
.deliverable-file-preview-modal.is-fullscreen .n-spin-container,
.deliverable-file-preview-modal.is-fullscreen .n-spin-content {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
}
.deliverable-file-preview-modal .dfp-code.fullscreen {
  flex: 1;
  min-height: 0;
  height: 100%;
}
.deliverable-file-preview-modal .dfp-line {
  display: flex;
  align-items: flex-start;
}
.deliverable-file-preview-modal .dfp-no {
  flex: 0 0 52px;
  padding: 0 10px;
  text-align: right;
  color: #94a3b8;
  user-select: none;
  border-right: 1px solid rgba(0, 0, 0, 0.06);
}
.deliverable-file-preview-modal .dfp-text {
  flex: 1;
  min-width: 0;
  padding: 0 12px;
  white-space: pre;
  color: #1d1d1f;
}
.deliverable-file-preview-modal .hljs-string {
  color: #0a7a3e;
}
.deliverable-file-preview-modal .hljs-number {
  color: #b45309;
}
.deliverable-file-preview-modal .hljs-comment {
  color: #6b7280;
  font-style: italic;
}
.deliverable-file-preview-modal .hljs-keyword,
.deliverable-file-preview-modal .hljs-selector-tag,
.deliverable-file-preview-modal .hljs-literal {
  color: #1d4ed8;
}
.deliverable-file-preview-modal .hljs-title,
.deliverable-file-preview-modal .hljs-name {
  color: #7c3aed;
}
.deliverable-file-preview-modal .hljs-attr,
.deliverable-file-preview-modal .hljs-built_in {
  color: #0f766e;
}
</style>
