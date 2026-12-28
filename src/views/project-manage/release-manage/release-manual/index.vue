<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDebounceFn } from '@vueuse/core';
import { NTag, useDialog, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  fetchGetReleaseManualDetail,
  fetchGetReleaseManuals,
  fetchPublishReleaseManual,
  fetchSaveReleaseManual,
  fetchDeleteReleaseManual,
  fetchShareReleaseManual,
  fetchBatchExportReleaseManualPdf
} from '@/service/api/release-manage';
import { useProjectContextStore } from '@/store/modules/project-context';
import { useAuth } from '@/hooks/business/auth';
import { RELEASE_PERMS, RELEASE_ROUTES, useReleaseDict } from '../release-apply/shared/constants';
import { readMarkdownFile, renderMarkdown } from './shared/markdown';
import ManualHistoryDrawer from './modules/manual-history-drawer.vue';
import ManualMetaModal from './modules/manual-meta-modal.vue';
import MarkdownView from './modules/markdown-view.vue';

defineOptions({ name: 'ReleaseManualPage' });

type Meta = Api.ReleaseManage.ManualSaveBody;

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const projectContext = useProjectContextStore();
const dict = useReleaseDict([
  'RELEASE_MANUAL_LANG',
  'RELEASE_MANUAL_STATUS',
  'RELEASE_MANUAL_MODULE',
  'RELEASE_SOP_CHAPTER'
]);

const canEdit = computed(() => hasAuth(RELEASE_PERMS.MANUAL_EDIT));
const canPublish = computed(() => hasAuth(RELEASE_PERMS.MANUAL_PUBLISH));
const canDelete = computed(() => hasAuth(RELEASE_PERMS.MANUAL_DELETE));
const canShare = computed(() => hasAuth(RELEASE_PERMS.MANUAL_SHARE));
const canBatchExportPdf = computed(() => hasAuth(RELEASE_PERMS.MANUAL_BATCH_EXPORT_PDF));

/** 状态标签颜色：已发布 success、已分享 info、草稿 warning */
function statusTagType(status: string): 'success' | 'info' | 'warning' {
  if (status === 'published') return 'success';
  if (status === 'shared') return 'info';
  return 'warning';
}

/** 仅 http(s) 链接可作为可点击的共享链接 */
function isHttpLink(link?: string) {
  return /^https?:\/\/\S+$/i.test((link || '').trim());
}

const projectId = computed(() => projectContext.activeProjectId || '');
const lang = ref<string | null>(null);
const keyword = ref('');
const list = ref<Api.ReleaseManage.ManualSummary[]>([]);
const listLoading = ref(false);
const current = ref<Api.ReleaseManage.ManualDetail | null>(null);
const mode = ref<'preview' | 'split'>('preview');
const draft = ref('');
const saving = ref(false);
const editorRef = ref<HTMLTextAreaElement | null>(null);

const dirty = computed(() => !!current.value && mode.value === 'split' && draft.value !== current.value.contentMd);

/** 章节自然排序：CH00 < CH01 < CH02 < CH10；无章节的排在最后；章节相同按标题、id 稳定排序 */
function compareChapter(a: string, b: string) {
  const ca = (a || '').trim();
  const cb = (b || '').trim();
  if (!ca || !cb) return ca ? -1 : cb ? 1 : 0;
  return ca.localeCompare(cb, undefined, { numeric: true, sensitivity: 'base' });
}

/** 平铺目录：不再按项目 / 模块分组，所有手册按章节排序 */
const flatList = computed(() =>
  [...list.value].sort(
    (a, b) =>
      compareChapter(a.chapter, b.chapter) ||
      (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' }) ||
      a.id - b.id
  )
);

let listSeq = 0;

async function loadList() {
  const seq = ++listSeq;
  listLoading.value = true;
  const { data, error } = await fetchGetReleaseManuals({
    projectId: projectId.value || '*',
    includeGlobal: true,
    lang: lang.value || undefined,
    keyword: keyword.value.trim() || undefined
  });
  if (seq !== listSeq) return;
  listLoading.value = false;
  if (error || !data) return;
  list.value = data.list;
  if (!current.value && flatList.value.length) select(flatList.value[0].id);
}

const debouncedLoad = useDebounceFn(loadList, 300);

async function loadDetail(id: number, nextMode: 'preview' | 'split' = 'preview') {
  const { data, error } = await fetchGetReleaseManualDetail(id);
  if (error || !data) return;
  current.value = data;
  draft.value = data.contentMd;
  mode.value = nextMode;
}

function guard(fn: () => void) {
  if (!dirty.value) {
    fn();
    return;
  }
  dialog.warning({
    title: '放弃未保存的修改？',
    content: '当前手册有未保存的修改，继续将丢失这些修改。',
    positiveText: '放弃修改',
    negativeText: '继续编辑',
    onPositiveClick: fn
  });
}

function select(id: number) {
  guard(() => loadDetail(id));
}

function switchMode(next: 'preview' | 'split') {
  if (next === mode.value) return;
  if (next === 'preview') {
    guard(() => {
      draft.value = current.value?.contentMd || '';
      mode.value = 'preview';
    });
    return;
  }
  draft.value = current.value?.contentMd || '';
  mode.value = 'split';
}

function metaOf(d: Api.ReleaseManage.ManualDetail, content = d.contentMd): Meta {
  return {
    id: d.id,
    docCode: d.docCode,
    projectId: d.projectId,
    moduleName: d.moduleName,
    title: d.title,
    chapter: d.chapter,
    lang: d.lang,
    contentMd: content,
    ownerName: d.ownerName
  };
}

async function persist(body: Meta) {
  saving.value = true;
  const { data, error } = await fetchSaveReleaseManual(body);
  saving.value = false;
  return error || !data ? null : data.id;
}

async function saveDraft() {
  if (!current.value) return;
  const id = await persist(metaOf(current.value, draft.value));
  if (!id) return;
  message.success('手册草稿已保存');
  await loadDetail(id);
  loadList();
}

const metaVisible = ref(false);
const metaInitial = ref<Meta>({
  docCode: '',
  projectId: '*',
  moduleName: '',
  title: '',
  chapter: 'CH00',
  lang: 'en',
  contentMd: '',
  ownerName: ''
});

function openCreate() {
  guard(() => {
    metaInitial.value = {
      id: null,
      docCode: '',
      projectId: projectId.value || '*',
      moduleName: dict.items('RELEASE_MANUAL_MODULE')[0]?.code || '',
      title: '',
      chapter: dict.items('RELEASE_SOP_CHAPTER')[0]?.code || 'CH00',
      lang: dict.items('RELEASE_MANUAL_LANG')[0]?.code || 'en',
      contentMd: '',
      ownerName: dict.base.value?.currentUser.name || ''
    };
    metaVisible.value = true;
  });
}

function openEditMeta() {
  if (!current.value) return;
  metaInitial.value = metaOf(current.value, mode.value === 'split' ? draft.value : current.value.contentMd);
  metaVisible.value = true;
}

function skeleton(m: Meta) {
  const code = m.docCode || `SOP-${m.chapter}-${m.lang.toUpperCase()}`;
  if (m.lang === 'zh') {
    return `# ${m.title}\n\n| 字段 | 内容 |\n| :--- | :--- |\n| 文档编号 | ${code} |\n| 章节 | ${m.chapter} |\n\n## 1. 目的与范围\n\n## 2. 角色与职责\n\n## 3. 前置条件\n\n## 4. 操作步骤\n\n1. \n\n## 5. 验证\n\n## 6. 回滚\n`;
  }
  return `# ${m.title}\n\n| Field | Value |\n| :--- | :--- |\n| Document ID | ${code} |\n| Chapter | ${m.chapter} |\n\n## 1. Purpose & Scope\n\n## 2. Roles & Responsibilities\n\n## 3. Prerequisites\n\n## 4. Standard Procedure\n\n1. \n\n## 5. Verification\n\n## 6. Rollback\n`;
}

async function submitMeta(body: Meta) {
  const creating = !body.id;
  // 新建时若已上传 .md 文件，则以其内容作为正文；否则使用默认骨架
  const imported = creating && !!body.contentMd.trim();
  const id = await persist(creating && !imported ? { ...body, contentMd: skeleton(body) } : body);
  if (!id) return;
  metaVisible.value = false;
  message.success(
    creating
      ? imported
        ? '已按上传的 Markdown 新建手册草稿，进入分屏编辑'
        : '已新建手册草稿，进入分屏编辑'
      : '手册信息已保存为草稿'
  );
  await loadDetail(id, creating ? 'split' : 'preview');
  loadList();
}

const publishVisible = ref(false);
const changeLog = ref('');

function openPublish() {
  changeLog.value = '';
  publishVisible.value = true;
}

async function publish() {
  if (!current.value) return;
  saving.value = true;
  const { data, error } = await fetchPublishReleaseManual({
    id: current.value.id,
    contentMd: mode.value === 'split' ? draft.value : undefined,
    changeLog: changeLog.value.trim()
  });
  saving.value = false;
  if (error || !data) return;
  publishVisible.value = false;
  message.success(`手册已发布为 ${data.version}`);
  await loadDetail(data.id);
  loadList();
}

const historyVisible = ref(false);

// ---------- 分享（已发布 -> 已分享）：每次打开弹窗都清空输入框，强制重新填写共享链接 ----------
const shareVisible = ref(false);
const shareLinkInput = ref('');
const shareError = ref('');
const sharing = ref(false);

function openShare() {
  if (!current.value || current.value.status !== 'published') return;
  shareLinkInput.value = '';
  shareError.value = '';
  shareVisible.value = true;
}

watch(shareVisible, visible => {
  if (visible) {
    shareLinkInput.value = '';
    shareError.value = '';
  }
});

function validateShareLink(value: string) {
  const link = value.trim();
  if (!link) return '请填写共享链接';
  if (link.length > 1000) return '共享链接长度不能超过 1000 个字符';
  if (!isHttpLink(link)) return '共享链接须以 http:// 或 https:// 开头';
  return '';
}

async function submitShare() {
  const target = current.value;
  if (!target || sharing.value) return;
  const err = validateShareLink(shareLinkInput.value);
  shareError.value = err;
  if (err) return;
  sharing.value = true;
  const { data, error } = await fetchShareReleaseManual({ id: target.id, shareLink: shareLinkInput.value.trim() });
  sharing.value = false;
  if (error || !data) return;
  shareVisible.value = false;
  message.success('操作手册已分享');
  await loadDetail(target.id);
  loadList();
}

async function copyShareLink() {
  const link = current.value?.shareLink || '';
  if (!link) return;
  try {
    await navigator.clipboard.writeText(link);
    message.success('共享链接已复制');
  } catch {
    message.warning('复制失败，请手动复制');
  }
}

function editFrom(v: Api.ReleaseManage.ManualVersion) {
  guard(() => {
    mode.value = 'split';
    draft.value = v.contentMd || '';
    message.info(`已载入 ${v.version} 内容，可编辑后保存草稿或发布为新版本`);
  });
}

function onRestored() {
  if (current.value) loadDetail(current.value.id);
  loadList();
}

const deleting = ref(false);

async function deleteCurrent() {
  const target = current.value;
  if (!target || deleting.value) return;
  deleting.value = true;
  const { error } = await fetchDeleteReleaseManual(target.id);
  deleting.value = false;
  if (error) return;
  message.success(`操作手册「${target.title}」已删除`);
  historyVisible.value = false;
  publishVisible.value = false;
  // 按平铺后的章节顺序记录位置，删除后选中相邻手册
  const idx = flatList.value.findIndex(m => m.id === target.id);
  current.value = null;
  draft.value = '';
  mode.value = 'preview';
  await loadList();
  if (!current.value && flatList.value.length) {
    const next = flatList.value[Math.min(Math.max(idx, 0), flatList.value.length - 1)];
    await loadDetail(next.id);
  }
}

/** 分屏编辑中上传 .md 文件覆盖正文，用于后续维护；保存草稿或发布前不会写入后端 */
const mdFileList = ref<UploadFileInfo[]>([]);
const importingMd = ref(false);

function applyImportedMd(file: File, text: string) {
  draft.value = text;
  message.success(`已导入「${file.name}」（${text.length} 字），可继续编辑，保存草稿或发布后生效`);
}

async function importMdFile(file: File | null | undefined) {
  // 每次处理完清空上传列表，便于重复选择同一个或新的文件
  mdFileList.value = [];
  if (!file || !current.value || mode.value !== 'split' || importingMd.value) return;
  importingMd.value = true;
  try {
    const { text, error } = await readMarkdownFile(file);
    if (error || text === undefined) {
      message.error(error || '读取文件失败');
      return;
    }
    if (draft.value.trim()) {
      dialog.warning({
        title: '覆盖当前正文？',
        content: `当前手册正文已有内容，导入「${file.name}」将替换编辑器中的全部内容，是否继续？`,
        positiveText: '覆盖导入',
        negativeText: '取消',
        onPositiveClick: () => applyImportedMd(file, text)
      });
      return;
    }
    applyImportedMd(file, text);
  } finally {
    importingMd.value = false;
  }
}

function onMdChange({ file }: { file: UploadFileInfo }) {
  importMdFile(file.file);
}

function onMdDrop(e: DragEvent) {
  const files = e.dataTransfer?.files;
  if (!files?.length) return;
  if (files.length > 1) message.warning('一次只能导入一个 .md 文件，已读取第一个文件');
  importMdFile(files[0]);
}

const snippets: [string, string][] = [
  ['H2', '## '],
  ['H3', '### '],
  ['列表', '- '],
  ['步骤', '1. '],
  ['加粗', '**粗体**'],
  ['代码块', '```bash\n\n```\n'],
  ['表格', '| 列1 | 列2 |\n| :--- | :--- |\n|  |  |\n']
];

async function insert(snip: string) {
  const el = editorRef.value;
  const pos = el ? el.selectionStart : draft.value.length;
  const end = el ? el.selectionEnd : pos;
  const before = draft.value.slice(0, pos);
  const prefix = before && !before.endsWith('\n') && snip !== '**粗体**' ? '\n' : '';
  const text = prefix + snip;
  draft.value = before + text + draft.value.slice(end);
  await nextTick();
  el?.focus();
  el?.setSelectionRange(pos + text.length, pos + text.length);
}

/** 系统标准文档编号：SOP-CHxx 或 SOP-CHxx-语言（如 SOP-CH00-EN） */
const STD_DOC_CODE = /^(SOP-)(CH\d+)((?:-[A-Za-z]{2})?)$/i;

/** 标准格式文档编号的章节段与手册章节不一致时，以手册章节为准（兼容历史数据中编号停留在 CH00 的情况） */
function alignDocCodeChapter(docCode: string, chapter: string) {
  const code = (docCode || '').trim();
  const ch = (chapter || '').trim();
  const m = STD_DOC_CODE.exec(code);
  if (m && ch && m[2].toUpperCase() !== ch.toUpperCase()) return `${m[1]}${ch.toUpperCase()}${m[3]}`;
  return code;
}

/** 版本号：已带 v/V 前缀则统一为小写 v 且不重复；纯数字开头补 v；为空返回空串 */
function versionLabel(version: string) {
  const v = (version || '').trim();
  if (!v) return '';
  if (/^[vV]/.test(v)) {
    const rest = v.slice(1).trim();
    return rest ? `v${rest}` : '';
  }
  return /^\d/.test(v) ? `v${v}` : v;
}

/**
 * 导出 PDF 的文件名（打印窗口标题），与后端批量导出 PDF 的命名规则一致：
 * 文档编号（去掉语言标记 EN 及其前面的分隔符，章节段按手册章节校正）+ 标题 + 版本号，如「SOP-CH05 SSL Certificate v1.0」
 */
function pdfFileName(docCode: string, title: string, chapter: string, version: string) {
  const code = alignDocCodeChapter(docCode, chapter)
    .replace(/([\s_-])EN(?=$|[\s_.-])/gi, '')
    .replace(/^EN[\s_-]+/i, '')
    .replace(/^EN$/i, '');
  return [code.trim(), (title || '').trim(), versionLabel(version)].filter(Boolean).join(' ');
}

function exportPdf() {
  if (!current.value) return;
  const win = window.open('', '_blank');
  if (!win) {
    message.warning('浏览器拦截了打印窗口');
    return;
  }
  const doc = win.document;
  doc.title = pdfFileName(
    current.value.docCode,
    current.value.title,
    current.value.chapter,
    current.value.currentVersion
  );
  const style = doc.createElement('style');
  style.textContent =
    'body{font-family:-apple-system,Segoe UI,sans-serif;font-size:13px;line-height:1.7;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:4px 8px;text-align:left}pre{background:#f5f5f5;padding:10px;white-space:pre-wrap}blockquote{border-left:3px solid #646cff;margin:8px 0;padding-left:10px}img{max-width:100%}';
  doc.head.appendChild(style);
  doc.body.innerHTML = renderMarkdown(current.value.contentMd);
  win.focus();
  win.print();
}

// ---------- 批量导出 PDF（左侧列表勾选多本手册，后端逐本生成 PDF 并打包为 zip） ----------
const checkedIds = ref<number[]>([]);
const batchExporting = ref(false);

const checkedInList = computed(() => {
  const ids = new Set(checkedIds.value);
  return flatList.value.filter(m => ids.has(m.id)).map(m => m.id);
});
const allChecked = computed(() => flatList.value.length > 0 && checkedInList.value.length === flatList.value.length);
const someChecked = computed(() => checkedInList.value.length > 0 && !allChecked.value);

function isChecked(id: number) {
  return checkedIds.value.includes(id);
}

function toggleChecked(id: number, checked: boolean) {
  if (checked) {
    if (!checkedIds.value.includes(id)) checkedIds.value = [...checkedIds.value, id];
  } else {
    checkedIds.value = checkedIds.value.filter(x => x !== id);
  }
}

function toggleCheckAll(checked: boolean) {
  const visible = new Set(flatList.value.map(m => m.id));
  checkedIds.value = checked
    ? [...new Set([...checkedIds.value, ...visible])]
    : checkedIds.value.filter(id => !visible.has(id));
}

function batchZipName() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `Release_SOP_Manuals_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.zip`;
}

/** 保存下载的 zip；后端业务错误以 JSON 信封返回时解析并提示 */
async function saveZipBlob(blob: Blob, filename: string) {
  if (blob.type && blob.type.includes('application/json')) {
    try {
      const parsed = JSON.parse(await blob.text());
      message.error(parsed.msg || '批量导出 PDF 失败');
    } catch {
      message.error('批量导出 PDF 失败');
    }
    return false;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

async function batchExportPdf() {
  if (!canBatchExportPdf.value || batchExporting.value) return;
  const ids = checkedInList.value;
  if (!ids.length) {
    message.warning('请至少勾选一本操作手册');
    return;
  }
  batchExporting.value = true;
  try {
    const { data, error } = await fetchBatchExportReleaseManualPdf(ids);
    if (error || !data) return;
    if (await saveZipBlob(data, batchZipName())) {
      message.success(`已批量导出 ${ids.length} 本操作手册的 PDF`);
    }
  } finally {
    batchExporting.value = false;
  }
}

function openRelease(id: number) {
  if (!router.hasRoute(RELEASE_ROUTES.APPLY)) {
    message.warning('当前账号没有该菜单的访问权限');
    return;
  }
  guard(() => router.push({ name: RELEASE_ROUTES.APPLY, query: { id: String(id) } }));
}

watch(
  () => projectContext.activeProjectId,
  pid => {
    const cur = current.value;
    if (cur && cur.projectId !== '*' && cur.projectId !== pid && !dirty.value) {
      current.value = null;
      draft.value = '';
      mode.value = 'preview';
    }
    loadList();
  }
);

/** 支持通过 ?id= 或 ?manualId= 直接定位并打开指定手册（发版申请中的手册跳转链接） */
function queryManualId() {
  const raw = route.query.id ?? route.query.manualId;
  const qid = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isFinite(qid) && qid > 0 ? qid : 0;
}

async function openFromQuery() {
  const qid = queryManualId();
  if (!qid) return false;
  await loadDetail(qid);
  router.replace({ query: {} });
  return true;
}

onMounted(async () => {
  await Promise.all([dict.load(), projectContext.refreshProjects()]);
  await openFromQuery();
  loadList();
});

// 页面被缓存（keep-alive）时，再次带参数跳转进来也能定位到对应手册
watch(
  () => [route.query.id, route.query.manualId],
  async () => {
    if (route.name !== RELEASE_ROUTES.MANUAL) return;
    await openFromQuery();
  }
);
</script>

<template>
  <div class="h-full min-h-560px flex gap-12px">
    <NCard
      :bordered="false"
      size="small"
      class="card-wrapper w-300px shrink-0"
      content-style="display:flex;flex-direction:column;gap:8px;min-height:0;"
    >
      <div class="flex gap-6px">
        <NInput
          v-model:value="keyword"
          size="small"
          clearable
          placeholder="搜索标题 / 编号 / 正文"
          @update:value="debouncedLoad"
        />
        <NSelect
          v-model:value="lang"
          :options="dict.options('RELEASE_MANUAL_LANG')"
          size="small"
          clearable
          placeholder="语言"
          class="!w-110px shrink-0"
          @update:value="loadList"
        />
      </div>
      <NButton v-if="canEdit" type="primary" size="small" block @click="openCreate">+ 新建手册</NButton>
      <div v-if="canBatchExportPdf" class="batch-bar">
        <NCheckbox
          :checked="allChecked"
          :indeterminate="someChecked"
          :disabled="!flatList.length || batchExporting"
          @update:checked="toggleCheckAll"
        >
          <span class="text-12px">全选</span>
        </NCheckbox>
        <span class="text-12px text-#94a3b8">已选 ${checkedInList.length}</span>
        <div class="flex-1" />
        <NButton
          size="tiny"
          type="primary"
          ghost
          :disabled="!checkedInList.length"
          :loading="batchExporting"
          @click="batchExportPdf"
        >
          批量导出 PDF
        </NButton>
      </div>
      <NSpin :show="listLoading" class="min-h-0 flex-1 overflow-auto">
        <div v-if="flatList.length" class="manual-list">
          <div
            v-for="m in flatList"
            :key="m.id"
            role="button"
            tabindex="0"
            class="manual-item"
            :class="{ 'is-active': current?.id === m.id }"
            :title="`${m.chapter} ${m.title}`"
            @click="select(m.id)"
            @keydown.enter.prevent="select(m.id)"
          >
            <NCheckbox
              v-if="canBatchExportPdf"
              :checked="isChecked(m.id)"
              class="manual-check"
              @click.stop
              @update:checked="(checked: boolean) => toggleChecked(m.id, checked)"
            />
            <span class="chapter-badge">{{ m.chapter || '—' }}</span>
            <span class="manual-main">
              <span class="manual-title">{{ m.title }}</span>
              <span class="manual-meta">
                {{ m.projectId === '*' ? '全局共用' : m.projectName || m.projectId }} ·
                {{ dict.label('RELEASE_MANUAL_LANG', m.lang) }}
              </span>
            </span>
            <NTag size="tiny" :bordered="false" :type="statusTagType(m.status)">
              {{ m.currentVersion }}
            </NTag>
          </div>
        </div>
        <NEmpty v-else description="没有匹配的手册" class="py-30px" />
      </NSpin>
    </NCard>

    <NCard
      :bordered="false"
      size="small"
      class="card-wrapper min-w-0 flex-1"
      content-style="display:flex;flex-direction:column;gap:10px;min-height:0;"
    >
      <template v-if="current">
        <div class="flex-y-center flex-wrap gap-8px">
          <div class="min-w-0 flex-1">
            <div class="flex-y-center gap-8px">
              <span class="truncate text-16px font-600">{{ current.title }}</span>
              <NTag size="small" :type="statusTagType(current.status)">
                {{ dict.label('RELEASE_MANUAL_STATUS', current.status) }}
              </NTag>
              <NTag size="small" :bordered="false">{{ current.currentVersion }}</NTag>
            </div>
            <div class="mt-2px text-12px text-#94a3b8">
              {{ current.docCode }} · {{ current.projectId === '*' ? '全局共用' : current.projectId }} ·
              {{ dict.label('RELEASE_MANUAL_MODULE', current.moduleName) }} · {{ current.chapter }} ·
              {{ dict.label('RELEASE_MANUAL_LANG', current.lang) }} · 更新 {{ current.updatedAt }} · 维护人
              {{ current.ownerName || '—' }}
            </div>
            <div class="mt-2px flex-y-center gap-6px text-12px text-#94a3b8">
              <span class="shrink-0">共享链接：</span>
              <template v-if="current.shareLink">
                <NTooltip v-if="isHttpLink(current.shareLink)" trigger="hover" :style="{ maxWidth: '520px' }">
                  <template #trigger>
                    <a
                      :href="current.shareLink"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="share-link truncate text-primary"
                    >
                      {{ current.shareLink }}
                    </a>
                  </template>
                  {{ current.shareLink }}
                </NTooltip>
                <span v-else class="share-link truncate" :title="current.shareLink">{{ current.shareLink }}</span>
                <NButton text type="primary" size="tiny" class="shrink-0" @click="copyShareLink">复制</NButton>
              </template>
              <span v-else>未填写</span>
            </div>
          </div>
          <NRadioGroup :value="mode" size="small" @update:value="switchMode">
            <NRadioButton value="preview">预览模式</NRadioButton>
            <NRadioButton v-if="canEdit" value="split">分屏编辑</NRadioButton>
          </NRadioGroup>
          <NButton v-if="canEdit" size="small" @click="openEditMeta">编辑信息</NButton>
          <NButton size="small" @click="historyVisible = true">历史版本（{{ current.versionCount }}）</NButton>
          <NPopconfirm v-if="canDelete" positive-text="确认删除" negative-text="取消" @positive-click="deleteCurrent">
            <template #trigger>
              <NButton size="small" type="error" ghost :loading="deleting">删除</NButton>
            </template>
            确认删除操作手册「{{ current.title }}」？删除后其历史版本将一并移除，无法恢复。
          </NPopconfirm>
        </div>

        <div class="min-h-0 flex flex-1 gap-10px">
          <div v-if="mode === 'split'" class="pane">
            <div class="pane-head">
              <span>Markdown 源码</span>
              <div class="flex-1" />
              <NButton v-for="[name, snip] in snippets" :key="name" size="tiny" quaternary @click="insert(snip)">
                {{ name }}
              </NButton>
              <NUpload
                v-if="canEdit"
                :file-list="mdFileList"
                accept=".md,.markdown,text/markdown,text/plain"
                :show-file-list="false"
                :default-upload="false"
                :multiple="false"
                class="!w-auto"
                @change="onMdChange"
              >
                <NButton
                  size="tiny"
                  :loading="importingMd"
                  title="上传 .md / .markdown 文件覆盖正文（UTF-8，≤ 2 MB），也可直接拖入编辑区"
                >
                  上传 .md 文件
                </NButton>
              </NUpload>
            </div>
            <textarea
              ref="editorRef"
              v-model="draft"
              class="editor"
              spellcheck="false"
              @dragover.prevent
              @drop.prevent="onMdDrop"
            />
          </div>
          <div class="pane">
            <div v-if="mode === 'split'" class="pane-head">实时渲染预览</div>
            <div class="min-h-0 flex-1 overflow-auto p-16px">
              <MarkdownView :source="mode === 'split' ? draft : current.contentMd" />
            </div>
          </div>
        </div>

        <div class="flex-y-center flex-wrap gap-8px">
          <span class="text-12px text-#64748b">被 {{ current.refCount }} 个发版申请引用</span>
          <NButton v-for="r in current.refs" :key="r.id" text type="primary" size="tiny" @click="openRelease(r.id)">
            {{ r.reqNo }}
          </NButton>
          <div class="flex-1" />
          <template v-if="mode === 'split'">
            <NButton size="small" @click="switchMode('preview')">放弃修改</NButton>
            <NButton size="small" :loading="saving" @click="saveDraft">保存草稿</NButton>
          </template>
          <NButton v-else size="small" @click="exportPdf">导出 PDF</NButton>
          <NButton
            v-if="canPublish && (mode === 'split' || current.status === 'draft')"
            size="small"
            type="primary"
            @click="openPublish"
          >
            发布新版本
          </NButton>
          <NButton v-if="canShare && current.status === 'published'" size="small" type="info" @click="openShare">
            分享
          </NButton>
        </div>
      </template>
      <NEmpty v-else description="请选择或新建一本操作手册" class="m-auto" />
    </NCard>

    <ManualMetaModal
      v-model:visible="metaVisible"
      :dict="dict"
      :initial="metaInitial"
      :saving="saving"
      @submit="submitMeta"
    />
    <ManualHistoryDrawer
      v-if="current"
      v-model:visible="historyVisible"
      :manual-id="current.id"
      :can-edit="canEdit"
      @edit-from="editFrom"
      @restored="onRestored"
    />
    <NModal v-model:show="shareVisible" preset="card" title="分享操作手册" class="w-520px max-w-94vw">
      <div class="mb-8px text-13px">
        分享「{{ current?.title }}」（{{ current?.currentVersion }}），分享后状态变为「已分享」。
      </div>
      <NInput
        v-model:value="shareLinkInput"
        placeholder="请填写共享链接（http:// 或 https:// 开头）"
        maxlength="1000"
        clearable
        :status="shareError ? 'error' : undefined"
        @update:value="shareError = ''"
        @keyup.enter="submitShare"
      />
      <div v-if="shareError" class="mt-4px text-12px text-error">{{ shareError }}</div>
      <div class="mt-6px text-12px text-#94a3b8">每次分享需重新填写共享链接</div>
      <div v-if="current?.shareLink" class="mt-2px truncate text-12px text-#94a3b8" :title="current.shareLink">
        上次分享的共享链接（仅供参考）：{{ current.shareLink }}
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="shareVisible = false">取消</NButton>
          <NButton type="info" :loading="sharing" @click="submitShare">确认分享</NButton>
        </NSpace>
      </template>
    </NModal>
    <NModal v-model:show="publishVisible" preset="card" title="发布新版本" class="w-460px max-w-94vw">
      <NInput
        v-model:value="changeLog"
        type="textarea"
        maxlength="500"
        placeholder="本次变更说明"
        :autosize="{ minRows: 3 }"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="publishVisible = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="publish">确认发布</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.batch-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 4px;
}
.manual-check {
  flex-shrink: 0;
}
.manual-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.manual-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.manual-item:hover {
  background: rgba(148, 163, 184, 0.12);
}
.manual-item.is-active {
  background: rgba(100, 108, 255, 0.12);
}
.manual-item.is-active .manual-title {
  color: #646cff;
  font-weight: 600;
}
.chapter-badge {
  flex-shrink: 0;
  min-width: 40px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  background: rgba(100, 108, 255, 0.12);
  color: #646cff;
}
.manual-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.manual-title {
  overflow: hidden;
  font-size: 13px;
  line-height: 18px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.manual-meta {
  overflow: hidden;
  font-size: 11px;
  line-height: 16px;
  color: #94a3b8;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.share-link {
  display: inline-block;
  max-width: 520px;
  vertical-align: bottom;
}
.pane {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid rgba(148, 163, 184, 0.3);
  border-radius: 6px;
  overflow: hidden;
}
.pane-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  min-height: 32px;
  padding: 4px 10px;
  font-size: 12px;
  color: #64748b;
  background: rgba(148, 163, 184, 0.1);
}
.editor {
  flex: 1;
  min-height: 0;
  width: 100%;
  padding: 12px;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: inherit;
  font-family: Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.7;
}
</style>
