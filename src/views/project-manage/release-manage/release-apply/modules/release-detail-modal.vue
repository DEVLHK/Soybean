<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import type { VNode } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCheckbox, NSelect, NTag, NTooltip, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchDownloadDeliverableFile,
  fetchGetReleaseDetail,
  fetchUpdateDeliverableExec
} from '@/service/api/release-manage';
import { useAuth } from '@/hooks/business/auth';
import { RELEASE_PERMS, RELEASE_ROUTES } from '../shared/constants';
import type { ReleaseDict } from '../shared/constants';
import { dbIdDisplay, dbInfoLines, nacosGroupDisplay } from '../shared/db-info';
import DeliverableFilePreviewModal from './deliverable-file-preview-modal.vue';
import PackageShareLinkModal from './package-share-link-modal.vue';
import ReleaseFlowPanel from './release-flow-panel.vue';
import ReleaseMailPanel from './release-mail-panel.vue';

defineOptions({ name: 'ReleaseDetailModal' });

const props = withDefaults(
  defineProps<{
    releaseId: number | null;
    dict: ReleaseDict;
    /** modal: 旧弹窗；panel: 分栏/抽屉内嵌 */
    variant?: 'modal' | 'panel';
    /** 抽屉内更紧凑的标题区 */
    compact?: boolean;
  }>(),
  { variant: 'modal', compact: false }
);
const emit = defineEmits<{
  (e: 'edit', id: number): void;
  (e: 'submitReview', id: number): void;
  (e: 'editDeliverables', id: number): void;
  (e: 'changed'): void;
}>();
const visible = defineModel<boolean>('visible', { default: false });
const tab = defineModel<'info' | 'flow' | 'mail'>('tab', { default: 'info' });
const isModal = computed(() => props.variant !== 'panel');
/** panel 模式：有 releaseId 即加载；modal 模式：visible 为 true 时加载 */
const active = computed(() => (isModal.value ? visible.value : props.releaseId != null));

const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();
const canEdit = computed(() => hasAuth(RELEASE_PERMS.EDIT));
const canDeliverable = computed(() => hasAuth(RELEASE_PERMS.DELIVERABLE));
const canSubmit = computed(() => hasAuth(RELEASE_PERMS.SUBMIT));
const canExec = computed(() => hasAuth(RELEASE_PERMS.EXEC));
const canMarkReleased = computed(() => hasAuth(RELEASE_PERMS.MARK_RELEASED));
const canPkgShareLink = computed(() => hasAuth(RELEASE_PERMS.PKG_SHARE_LINK));
const canMailTemplate = computed(() => hasAuth(RELEASE_PERMS.MAIL_TEMPLATE));

/** 苹果风格状态胶囊（与列表 STATUS_PILL 一致） */
const STATUS_PILL: Record<string, { text: string; bg: string }> = {
  draft: { text: '#52525B', bg: 'rgba(113,113,122,0.12)' },
  reviewing: { text: '#8F5000', bg: 'rgba(255,159,10,0.15)' },
  approved: { text: '#005BB5', bg: 'rgba(0,122,255,0.12)' },
  releasing: { text: '#5B21B6', bg: 'rgba(139,92,246,0.13)' },
  rejected: { text: '#C41D1D', bg: 'rgba(255,59,48,0.12)' },
  released: { text: '#166534', bg: 'rgba(52,199,89,0.14)' },
  cancelled: { text: '#52525B', bg: 'rgba(113,113,122,0.12)' }
};

function statusPillStyle(status?: string | null) {
  const tone = STATUS_PILL[status || ''] || STATUS_PILL.draft;
  return {
    color: tone.text,
    background: tone.bg
  };
}

const detail = ref<Api.ReleaseManage.ReleaseDetail | null>(null);
const loading = ref(false);

async function load() {
  if (!props.releaseId) return;
  loading.value = true;
  const { data, error } = await fetchGetReleaseDetail(props.releaseId);
  loading.value = false;
  if (error || !data) return;
  detail.value = data;
}

watch(
  () => [active.value, props.releaseId] as const,
  ([show, id]) => {
    if (show && id != null) {
      detail.value = null;
      load();
    }
  },
  { immediate: true }
);

/** 已通过 / 发版中 / 已发版：开放甲方邮件模板 tab 与交付物执行跟踪 */
const unlocked = computed(() => ['approved', 'releasing', 'released'].includes(detail.value?.status || ''));

/** 甲方邮件模板 tab 仅在已通过 / 发版中 / 已发版且有「邮件模板」按钮权限时展示；否则若停在 mail tab 则回退到申请信息 */
const mailTabVisible = computed(() => unlocked.value && canMailTemplate.value);
watch(
  () => [active.value, detail.value?.status, tab.value, canMailTemplate.value] as const,
  ([show]) => {
    if (show && detail.value && tab.value === 'mail' && !mailTabVisible.value) {
      tab.value = 'info';
    }
  }
);

/** 交付物执行状态仅在已通过 / 发版中可维护；已发版后只读 */
const canMaximize = computed(() => hasAuth(RELEASE_PERMS.DETAIL_MAXIMIZE));
/** 打开详情时默认占满浏览器界面，可点「还原」缩回普通大小 */
const maximized = ref(true);
const isMaximized = computed(() => maximized.value && canMaximize.value);
watch(
  [active, () => props.releaseId],
  () => {
    if (isModal.value && active.value) maximized.value = true;
  },
  { flush: 'sync' }
);

const modalStyle = computed(() =>
  isMaximized.value
    ? {
        width: '100vw',
        maxWidth: '100vw',
        height: '100vh',
        maxHeight: '100vh',
        margin: '0',
        borderRadius: '0',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column' as const
      }
    : {
        width: 'min(1770px, 96vw)',
        maxWidth: 'calc(100vw - 24px)',
        maxHeight: '92vh',
        borderRadius: '16px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column' as const
      }
);

const deliverableScrollbarProps = { trigger: 'none' as const };
const deliverableTableTheme = {
  peers: {
    Scrollbar: {
      width: '10px',
      height: '10px',
      railInsetHorizontalBottom: 'auto 0 0 0',
      railInsetVerticalRight: '0 0 0 auto'
    }
  }
};

const trackable = computed(() => ['approved', 'releasing'].includes(detail.value?.status || '') && canExec.value);
const editable = computed(() => detail.value?.status === 'draft' || detail.value?.status === 'rejected');

// ---------- 银行资源包地址：首次打开邮件模板前填写，之后在邮件模板内可修改 ----------
const pkgModalVisible = ref(false);
const pkgModalMode = ref<'first' | 'edit'>('first');
/** 记录进入邮件模板 tab 之前所在的 tab，首次填写时点取消则切回 */
const lastNonMailTab = ref<'info' | 'flow'>('info');
watch(tab, (_nv, ov) => {
  if (ov && ov !== 'mail') lastNonMailTab.value = ov;
});

const pkgLinkMissing = computed(() => !(detail.value?.packageShareLink || '').trim());
/** 邮件模板可展示：已填写资源包地址，或当前账号没有设置权限（不阻断只读查看） */
const mailReady = computed(() => !pkgLinkMissing.value || !canPkgShareLink.value);

function maybePromptPackageLink() {
  if (!active.value || !detail.value || tab.value !== 'mail' || !mailTabVisible.value) return;
  if (pkgLinkMissing.value && canPkgShareLink.value && !pkgModalVisible.value) {
    pkgModalMode.value = 'first';
    pkgModalVisible.value = true;
  }
}

watch(
  () => [active.value, detail.value?.id, detail.value?.status, tab.value] as const,
  () => maybePromptPackageLink()
);

watch(active, show => {
  if (!show) pkgModalVisible.value = false;
});

function openPackageLinkEdit() {
  if (!detail.value || !canPkgShareLink.value) return;
  pkgModalMode.value = 'edit';
  pkgModalVisible.value = true;
}

function onPackageLinkSaved(link: string) {
  if (detail.value) detail.value.packageShareLink = link;
  emit('changed');
}

function onPackageLinkCancel() {
  if (pkgModalMode.value === 'first' && tab.value === 'mail') {
    tab.value = lastNonMailTab.value;
  }
}

function refresh() {
  load();
  emit('changed');
}

async function updateItem(itemId: number, patch: { execStatus?: string; done?: boolean }) {
  const { data, error } = await fetchUpdateDeliverableExec({ itemId, ...patch });
  if (error || !data || !detail.value) return;
  detail.value.deliverables = detail.value.deliverables.map(d => (d.id === itemId ? data.item : d));
  detail.value.progress = data.progress;
  if (data.autoReleased || (data.releaseStatus === 'released' && detail.value.status !== 'released')) {
    message.success('所有交付物已完成，发版单已自动更新为完成发版');
    refresh();
  } else if (data.releaseStatus && data.releaseStatus !== detail.value.status) {
    detail.value.status = data.releaseStatus;
    emit('changed');
  }
}

function go(name: string, id?: number) {
  if (!router.hasRoute(name)) {
    message.warning('当前账号没有该菜单的访问权限');
    return;
  }
  visible.value = false;
  router.push({ name, query: id ? { id: String(id) } : {} });
}

function rowKey(r: Api.ReleaseManage.Deliverable) {
  return r.id;
}

/** 新标签页打开操作手册并定位到该手册，保留当前详情弹窗 */
function openManual(id: number) {
  if (!router.hasRoute(RELEASE_ROUTES.MANUAL)) {
    message.warning('当前账号没有该菜单的访问权限');
    return;
  }
  const href = router.resolve({ name: RELEASE_ROUTES.MANUAL, query: { id: String(id) } }).href;
  window.open(href, '_blank', 'noopener');
}

function openWorkflow() {
  go(RELEASE_ROUTES.WORKFLOW);
}

const ROLE_LABEL: Record<string, string> = {
  backup: '备份',
  update: '发版脚本',
  main: '交付',
  rollback: '回滚'
};

function fmtSize(bytes: number) {
  if (!bytes || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function saveBlob(blob: Blob, filename: string) {
  if (blob.type && blob.type.includes('application/json')) {
    try {
      const parsed = JSON.parse(await blob.text());
      message.error(parsed.msg || '下载失败');
    } catch {
      message.error('下载失败');
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const canPreviewFile = computed(() => hasAuth(RELEASE_PERMS.PREVIEW_DELIVERABLE_FILE));
const previewVisible = ref(false);
const previewFile = ref<Api.ReleaseManage.DeliverableFileRef | null>(null);

function openFilePreview(f: Api.ReleaseManage.DeliverableFileRef) {
  if (!canPreviewFile.value) return;
  previewFile.value = f;
  previewVisible.value = true;
}

function previewButton(f: Api.ReleaseManage.DeliverableFileRef) {
  if (!canPreviewFile.value) return null;
  return h(
    NButton,
    { text: true, size: 'tiny', type: 'primary', class: 'rd-download-link', onClick: () => openFilePreview(f) },
    { default: () => '预览' }
  );
}

async function downloadFile(f: Api.ReleaseManage.DeliverableFileRef) {
  const { data, error } = await fetchDownloadDeliverableFile(f.fileId);
  if (error || !data) return;
  await saveBlob(data, f.originalName);
}

function renderRelatedIds(ids: string[] | undefined, type: 'error' | 'info') {
  const list = (ids || []).map(s => String(s).trim()).filter(Boolean);
  if (!list.length) return '—';
  return h(
    'div',
    { class: 'flex flex-wrap gap-4px py-2px' },
    list.map(id => h(NTag, { size: 'small', bordered: false, type }, { default: () => id }))
  );
}

/** Mobile App：deliverableId 固定三行存储（App Name / Version Name / Version Number）；无标签的历史文本整体视为 App Name */
function splitMobileId(id: string): [string, string, string] {
  const text = (id || '').trim();
  if (!text) return ['', '', ''];
  const rules: [RegExp, 0 | 1 | 2][] = [
    [/^(?:App(?:\s*Name)?|应用名(?:称)?)\s*[:：]\s*(.*)$/i, 0],
    [/^(?:Version\s*Name|版本名(?:称)?)\s*[:：]\s*(.*)$/i, 1],
    [/^(?:Version\s*Number|版本号)\s*[:：]\s*(.*)$/i, 2]
  ];
  const parts: [string, string, string] = ['', '', ''];
  let labeled = false;
  text.split(/\r?\n/).forEach(raw => {
    const line = raw.trim();
    if (!line) return;
    for (const [re, idx] of rules) {
      const m = line.match(re);
      if (m) {
        parts[idx] = (m[1] || '').trim();
        labeled = true;
        break;
      }
    }
  });
  if (!labeled) return [text.replace(/\s+/g, ' '), '', ''];
  return parts;
}

/** 交付物标识展示：Mobile App 统一按 App Name / Version Name / Version Number 三行展示 */
/** KMS Secret：Namespace、Secret 路径、文件名、GitLab 完整路径（后端按当前目标环境生成） */
function kmsIdText(r: Api.ReleaseManage.Deliverable): string {
  const info = r.kmsInfo;
  const ns = info?.namespace || r.k8sNamespace || '-';
  if (!info || (!info.configured && !info.secretPath)) return `Namespace: ${ns}\nKMS: 尚未配置`;
  return [
    `Namespace: ${ns}`,
    `KMS Cluster: ${info.cluster || '-'}`,
    `Secret Path: ${info.secretPath || '-'}`,
    `File Name: ${info.fileName || '-'}`,
    `GitLab 完整路径: ${info.gitlabPath || '-'}`
  ].join('\n');
}

function deliverableIdText(r: Api.ReleaseManage.Deliverable): string {
  if (r.deliverableType === 'kms') return kmsIdText(r);
  if (r.deliverableType === 'db') return dbIdDisplay(r.deliverableId) || '—';
  if (r.deliverableType === 'mobile' && (r.deliverableId || '').trim()) {
    const [app, vn, num] = splitMobileId(r.deliverableId);
    return `App Name: ${app || '—'}\nVersion Name: ${vn || '—'}\nVersion Number: ${num || '—'}`;
  }
  return r.deliverableId || '—';
}

function renderDeliverableIdContent(r: Api.ReleaseManage.Deliverable) {
  if (r.deliverableType === 'k8s') {
    return h('div', { class: 'flex flex-col gap-4px py-2px' }, [
      h(
        'div',
        { class: 'whitespace-pre-line break-all text-12px leading-5' },
        `GitLab仓库发布地址: ${(r.deliverableId || '').trim() || '-'}`
      ),
      ...(r.files || []).map(f =>
        h('div', { class: 'flex items-center gap-6px flex-wrap' }, [
          h(NTag, { size: 'tiny', bordered: false, type: 'info' }, { default: () => 'K8S 文件' }),
          h(
            NButton,
            { text: true, size: 'tiny', type: 'primary', class: 'rd-download-link', onClick: () => downloadFile(f) },
            { default: () => f.originalName }
          ),
          previewButton(f),
          f.fileSize ? h('span', { class: 'text-11px rd-muted' }, fmtSize(f.fileSize)) : null
        ])
      )
    ]);
  }
  if (r.files && r.files.length > 0) {
    return h(
      'div',
      { class: 'flex flex-col gap-4px py-2px' },
      r.files.map(f =>
        h('div', { class: 'flex items-center gap-6px flex-wrap' }, [
          h(
            NTag,
            { size: 'tiny', bordered: false, type: f.fileRole === 'rollback' ? 'warning' : 'info' },
            { default: () => ROLE_LABEL[f.fileRole] || f.fileRole }
          ),
          h(
            NButton,
            { text: true, size: 'tiny', type: 'primary', class: 'rd-download-link', onClick: () => downloadFile(f) },
            { default: () => f.originalName }
          ),
          previewButton(f),
          f.fileSize ? h('span', { class: 'text-11px rd-muted' }, fmtSize(f.fileSize)) : null
        ])
      )
    );
  }
  return h('div', { class: 'whitespace-pre-line break-all text-12px leading-5' }, deliverableIdText(r));
}

/** 详情页 Mobile App 下载地址：仅 http(s) 显示为可点击短链接，悬停显示完整内容 */
function renderMobileDownload(platform: 'iOS' | 'Android', url?: string) {
  const v = (url || '').trim();
  const label = () => h('span', { class: 'shrink-0 rd-muted' }, platform === 'iOS' ? 'iOS：' : 'Android：');
  if (!v) {
    return h('div', { class: 'flex items-start gap-4px' }, [label(), h('span', { class: 'rd-muted' }, '未填写')]);
  }
  let clickable = false;
  if (/^https?:\/\/\S+$/i.test(v)) {
    try {
      const parsed = new URL(v);
      clickable = parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      clickable = false;
    }
  }
  const chars = Array.from(v);
  const trigger: VNode = clickable
    ? h(
        'a',
        { href: v, target: '_blank', rel: 'noopener noreferrer', class: 'text-#2563eb underline break-all' },
        platform === 'iOS' ? 'iOS 下载' : 'Android 下载'
      )
    : h('span', { class: 'min-w-0 break-all' }, chars.length > 30 ? [chars.slice(0, 30).join(''), '…'].join('') : v);
  const tooltip = h(
    NTooltip,
    { trigger: 'hover', placement: 'top', style: { maxWidth: 'min(400px, 90vw)' } },
    {
      trigger: () => trigger,
      default: () =>
        h(
          'div',
          {
            style: {
              maxWidth: 'min(360px, 80vw)',
              maxHeight: '300px',
              overflowY: 'auto',
              overflowWrap: 'anywhere',
              wordBreak: 'break-all',
              whiteSpace: 'pre-wrap'
            }
          },
          v
        )
    }
  );
  return h('div', { class: 'flex items-start gap-4px' }, clickable ? [tooltip] : [label(), tooltip]);
}

const columns = computed<DataTableColumns<Api.ReleaseManage.Deliverable>>(() => [
  {
    title: '交付类型',
    key: 'deliverableType',
    width: 130,
    render: r => props.dict.label('RELEASE_DELIVERABLE_TYPE', r.deliverableType)
  },
  {
    title: '交付物标识 / 附件',
    key: 'deliverableId',
    minWidth: 220,
    render: r => {
      const content = renderDeliverableIdContent(r);
      if (r.deliverableType !== 'db' && r.deliverableType !== 'nacos') return content;
      const lines =
        r.deliverableType === 'db'
          ? dbInfoLines(r.dbInfo)
          : [{ label: 'Group', value: nacosGroupDisplay(r.nacosGroup) }];
      return h('div', { class: 'flex flex-col gap-4px' }, [
        content,
        h(
          'div',
          { class: 'whitespace-pre-line break-all text-12px leading-5' },
          lines.map(x => `${x.label}: ${x.value}`).join('\n')
        )
      ]);
    }
  },
  {
    title: 'App 下载链接',
    key: 'iosDownloadUrl',
    minWidth: 200,
    render: r => {
      if (r.deliverableType !== 'mobile') return '—';
      return h('div', { class: 'flex flex-col gap-2px py-2px text-12px leading-5' }, [
        renderMobileDownload('iOS', r.iosDownloadUrl),
        renderMobileDownload('Android', r.androidDownloadUrl)
      ]);
    }
  },
  { title: '变更说明', key: 'changeDesc', minWidth: 160, render: r => r.changeDesc || '—' },
  { title: '关联缺陷号', key: 'relatedBugIds', minWidth: 130, render: r => renderRelatedIds(r.relatedBugIds, 'error') },
  {
    title: '关联需求编号',
    key: 'relatedReqIds',
    minWidth: 130,
    render: r => renderRelatedIds(r.relatedReqIds, 'info')
  },
  { title: 'SOP 章节', key: 'sopChapter', width: 80 },
  {
    title: '执行状态',
    key: 'execStatus',
    width: 140,
    render: r =>
      trackable.value
        ? h(NSelect, {
            value: r.execStatus,
            size: 'small',
            options: props.dict.items('RELEASE_EXEC_STATUS').map(x => ({ label: x.enLabel, value: x.code })),
            onUpdateValue: (v: string) => updateItem(r.id, { execStatus: v })
          })
        : r.execStatus
  },
  {
    title: '完成',
    key: 'done',
    width: 60,
    align: 'center',
    render: r =>
      h(NCheckbox, {
        checked: r.done,
        disabled: !trackable.value,
        onUpdateChecked: (v: boolean) => updateItem(r.id, { done: v })
      })
  },
  {
    title: '提交人',
    key: 'submitterName',
    width: 100,
    ellipsis: { tooltip: true },
    render: r => r.submitterName || '—'
  },
  { title: '计划时间', key: 'plannedTime', width: 120, render: r => r.plannedTime || '—' }
]);

/** 横向滚动宽度与所有列宽之和保持一致，否则 Naive UI 无法识别实际溢出 */
const deliverableScrollX = computed(() =>
  columns.value.reduce((sum, col) => {
    if ('children' in col && col.children) return sum;
    const c = col as { width?: number | string; minWidth?: number | string };
    return sum + Number(c.width ?? c.minWidth ?? 0);
  }, 0)
);

const baseInfo = computed(() => {
  const d = detail.value;
  if (!d) return [];
  return [
    ['计划发版日期', d.releaseDate],
    ['计划发版窗口', d.releaseWindow],
    ['目标环境', props.dict.label('RELEASE_ENV', d.targetEnv)],
    ['SOP 章节（自动）', d.sopChapters],
    // 变更原因 - 功能 / 缺陷已从提交审批页移除：仅历史单据有值时展示
    ...(d.features ? [['变更原因 - 功能', d.features]] : []),
    ...(d.bugs ? [['变更原因 - 缺陷', d.bugs]] : []),
    ['负责人 / 申请人', `${d.ownerName || '—'} / ${d.applicantName || '—'}`],
    ['备注', d.remarks]
  ];
});

const riskInfo = computed(() => {
  const d = detail.value;
  if (!d) return [];
  return [
    ['是否涉及数据库', d.dbChange ? '是' : '否'],
    ['是否高风险', d.highRisk ? '是' : '否'],
    ['影响范围', d.impact],
    ['冒烟检查清单', d.smokeChecklist]
  ];
});

/** 关联需求编号 / 关联缺陷号：后端按全部交付物汇总去重；旧后端无该字段时前端自行汇总 */
function aggregateDetailIds(field: 'relatedReqIds' | 'relatedBugIds') {
  const out: string[] = [];
  (detail.value?.deliverables || []).forEach(d => {
    (d[field] || [])
      .map(x => String(x).trim())
      .filter(Boolean)
      .forEach(x => {
        if (!out.includes(x)) out.push(x);
      });
  });
  return out;
}

/** 基本信息「关联需求编号」回退旧 refIds 时，去掉「缺陷:」前缀，只保留编号 */
function legacyReqIdsText(refIds?: string | null) {
  const raw = (refIds || '').trim();
  if (!raw) return '—';
  const req = raw.match(/需求\s*[:：]\s*([^；;]+)/);
  if (req) return req[1].trim() || '—';
  const bug = raw.match(/缺陷\s*[:：]\s*([^；;]+)/);
  if (bug) return bug[1].trim() || '—';
  return raw.replace(/^缺陷\s*[:：]\s*/, '') || '—';
}

const detailReqIds = computed(() => detail.value?.aggregatedReqIds ?? aggregateDetailIds('relatedReqIds'));
const detailBugIds = computed(() => detail.value?.aggregatedBugIds ?? aggregateDetailIds('relatedBugIds'));
</script>

<template>
  <div class="release-detail-root release-detail-apple" :class="{ 'is-panel': !isModal }">
    <NModal
      v-if="isModal"
      v-model:show="visible"
      preset="card"
      class="release-detail-modal"
      :class="{ 'release-detail-modal--maximized': isMaximized }"
      :style="modalStyle"
      :mask-closable="false"
      :content-style="{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
        background: 'var(--rd-canvas, #f5f5f7)'
      }"
    >
      <template #header-extra>
        <NTooltip v-if="canMaximize" trigger="hover" placement="bottom">
          <template #trigger>
            <NButton
              quaternary
              circle
              size="small"
              class="release-detail-maximize"
              :aria-label="isMaximized ? '还原' : '放大'"
              :aria-pressed="isMaximized"
              @click="maximized = !maximized"
            >
              <template #icon>
                <icon-gridicons-fullscreen-exit v-if="isMaximized" />
                <icon-gridicons-fullscreen v-else />
              </template>
            </NButton>
          </template>
          {{ isMaximized ? '还原' : '放大' }}
        </NTooltip>
      </template>
      <template #header>
        <div v-if="detail" class="rd-header">
          <span class="rd-header__req">{{ detail.reqNo }}</span>
          <span class="rd-header__meta">{{ detail.projectId }} · {{ detail.targetEnv }}</span>
          <span class="rd-status-pill" :style="statusPillStyle(detail.status)">
            <span class="rd-status-pill__dot" :style="{ background: statusPillStyle(detail.status).color }" />
            {{ dict.label('RELEASE_STATUS', detail.status) }}
          </span>
          <div class="rd-header__spacer" />
          <template v-if="editable">
            <NButton v-if="canEdit" round size="small" class="rd-btn-secondary" @click="emit('edit', detail.id)">
              {{ detail.status === 'rejected' ? '修改基本信息' : '编辑基本信息' }}
            </NButton>
            <NButton
              v-if="canDeliverable"
              round
              size="small"
              class="rd-btn-secondary"
              @click="emit('editDeliverables', detail.id)"
            >
              编辑交付物
            </NButton>
            <NButton v-if="canSubmit" round size="small" type="primary" @click="emit('submitReview', detail.id)">
              提交审批
            </NButton>
          </template>
        </div>
        <span v-else>发版申请详情</span>
      </template>

      <NSpin :show="loading">
        <NTabs v-if="detail" v-model:value="tab" type="line" animated class="rd-tabs">
          <NTabPane name="info" tab="申请信息">
            <div class="grid grid-cols-1 gap-12px lg:grid-cols-2">
              <NCard size="small" class="rd-card" title="基本信息（Release Register）">
                <div class="kv">
                  <span class="k">交付类型</span>
                  <NSpace :size="4">
                    <NTag v-for="t in detail.deliverableTypes" :key="t" size="small" type="info" :bordered="false">
                      {{ dict.label('RELEASE_DELIVERABLE_TYPE', t) }}
                    </NTag>
                  </NSpace>
                </div>
                <div v-for="[k, v] in baseInfo" :key="k" class="kv">
                  <span class="k">{{ k }}</span>
                  <span class="v">{{ v || '—' }}</span>
                </div>
                <div class="kv">
                  <span class="k">关联需求编号</span>
                  <NSpace :size="4">
                    <NTag v-for="id in detailReqIds" :key="id" size="small" type="info" :bordered="false">
                      {{ id }}
                    </NTag>
                    <span v-if="!detailReqIds.length" class="v">{{ legacyReqIdsText(detail.refIds) }}</span>
                  </NSpace>
                </div>
                <div class="kv">
                  <span class="k">关联缺陷号</span>
                  <NSpace :size="4">
                    <NTag v-for="id in detailBugIds" :key="id" size="small" type="error" :bordered="false">
                      {{ id }}
                    </NTag>
                    <span v-if="!detailBugIds.length" class="v">
                      {{ detailReqIds.length ? '—' : detail.refIds || '—' }}
                    </span>
                  </NSpace>
                </div>
              </NCard>
              <NCard size="small" class="rd-card" title="发版申请要素（手册 CH00 前置条件）">
                <div v-for="[k, v] in riskInfo" :key="k" class="kv">
                  <span class="k">{{ k }}</span>
                  <span class="v">{{ v || '—' }}</span>
                </div>
                <div class="kv">
                  <span class="k">关联操作手册</span>
                  <NSpace :size="4">
                    <NTag
                      v-for="m in detail.manuals"
                      :key="m.id"
                      size="small"
                      type="primary"
                      class="cursor-pointer"
                      @click="openManual(m.id)"
                    >
                      {{ m.title }} {{ m.currentVersion }} ↗
                    </NTag>
                    <span v-if="!detail.manuals.length">—</span>
                  </NSpace>
                </div>
              </NCard>
            </div>

            <NCard size="small" class="mt-12px release-detail-deliverables-card rd-card">
              <div class="mb-8px flex-y-center flex-wrap gap-10px">
                <span class="text-14px font-600">交付物明细（Deliverable Items）</span>
                <div class="flex-1" />
                <span class="text-12px rd-muted">完成进度</span>
                <NProgress
                  type="line"
                  :percentage="detail.progress.percent"
                  :show-indicator="false"
                  class="!w-160px rd-progress"
                  :rail-style="{ background: 'var(--rd-surface-2, #f5f5f7)' }"
                  color="#0066CC"
                />
                <span class="text-12px">{{ detail.progress.done }}/{{ detail.progress.total }} 已完成</span>
                <span class="text-12px rd-muted">
                  Completed：{{ detail.progress.completed }}
                  <template v-if="detail.progress.rolledBack">· 已回滚：{{ detail.progress.rolledBack }}</template>
                </span>
              </div>
              <div class="mb-8px text-12px rd-muted">
                {{
                  trackable
                    ? '可直接在每行更新甲方执行状态并勾选完成，进度汇总实时更新。'
                    : unlocked
                      ? '当前账号没有执行跟踪权限。'
                      : '执行状态与完成勾选在申请审核通过后开放维护。'
                }}
              </div>
              <NDataTable
                class="release-detail-deliverables"
                :columns="columns"
                :data="detail.deliverables"
                :row-key="rowKey"
                size="small"
                :scroll-x="deliverableScrollX"
                :style="{ '--release-detail-scroll-x': deliverableScrollX + 'px' }"
                :max-height="isMaximized ? 'calc(100vh - 180px)' : '55vh'"
                :scrollbar-props="deliverableScrollbarProps"
                :theme-overrides="deliverableTableTheme"
              />
            </NCard>
          </NTabPane>

          <NTabPane name="flow" tab="审批流程">
            <ReleaseFlowPanel
              :detail="detail"
              :dict="dict"
              @changed="refresh"
              @open-mail="tab = 'mail'"
              @open-workflow="openWorkflow"
            />
          </NTabPane>

          <NTabPane v-if="mailTabVisible" name="mail" tab="甲方邮件模板">
            <ReleaseMailPanel
              v-if="unlocked && mailReady"
              :detail="detail"
              :dict="dict"
              :can-mark-released="canMarkReleased"
              :can-pkg-share-link="canPkgShareLink"
              @changed="refresh"
              @open-manual="openManual"
              @edit-package-link="openPackageLinkEdit"
            />
            <NAlert v-else-if="unlocked" type="info" :show-icon="false">
              请先填写共享给银行的资源包地址，保存后生成邮件模板。
            </NAlert>
          </NTabPane>
        </NTabs>
        <div v-else class="h-200px" />
      </NSpin>
      <DeliverableFilePreviewModal v-model:visible="previewVisible" :file="previewFile" />
      <PackageShareLinkModal
        v-model:visible="pkgModalVisible"
        :release-id="detail?.id ?? null"
        :req-no="detail?.reqNo"
        :current="detail?.packageShareLink"
        :mode="pkgModalMode"
        @saved="onPackageLinkSaved"
        @cancel="onPackageLinkCancel"
      />
    </NModal>

    <div v-else class="release-detail-panel" :class="{ 'release-detail-panel--compact': compact }">
      <div v-if="detail && !compact" class="release-detail-panel__head">
        <div class="rd-header rd-header--panel">
          <span class="rd-header__req">{{ detail.reqNo }}</span>
          <span class="rd-status-pill" :style="statusPillStyle(detail.status)">
            <span class="rd-status-pill__dot" :style="{ background: statusPillStyle(detail.status).color }" />
            {{ dict.label('RELEASE_STATUS', detail.status) }}
          </span>
          <span class="rd-env-pill">{{ dict.label('RELEASE_ENV', detail.targetEnv) }}</span>
        </div>
        <div class="release-detail-panel__types">
          {{ (detail.deliverableTypes || []).map(t => dict.label('RELEASE_DELIVERABLE_TYPE', t)).join(' / ') || '—' }}
        </div>
        <div v-if="editable" class="rd-panel-actions">
          <NButton v-if="canEdit" round size="small" class="rd-btn-secondary" @click="emit('edit', detail.id)">
            {{ detail.status === 'rejected' ? '修改基本信息' : '编辑基本信息' }}
          </NButton>
          <NButton
            v-if="canDeliverable"
            round
            size="small"
            class="rd-btn-secondary"
            @click="emit('editDeliverables', detail.id)"
          >
            编辑交付物
          </NButton>
          <NButton v-if="canSubmit" round size="small" type="primary" @click="emit('submitReview', detail.id)">
            提交审批
          </NButton>
        </div>
      </div>
      <div class="release-detail-panel__body">
        <NSpin :show="loading">
          <NTabs v-if="detail" v-model:value="tab" type="line" animated class="rd-tabs">
            <NTabPane name="info" tab="申请信息">
              <div class="grid grid-cols-1 gap-12px lg:grid-cols-2">
                <NCard size="small" class="rd-card" title="基本信息（Release Register）">
                  <div class="kv">
                    <span class="k">交付类型</span>
                    <NSpace :size="4">
                      <NTag v-for="t in detail.deliverableTypes" :key="t" size="small" type="info" :bordered="false">
                        {{ dict.label('RELEASE_DELIVERABLE_TYPE', t) }}
                      </NTag>
                    </NSpace>
                  </div>
                  <div v-for="[k, v] in baseInfo" :key="k" class="kv">
                    <span class="k">{{ k }}</span>
                    <span class="v">{{ v || '—' }}</span>
                  </div>
                  <div class="kv">
                    <span class="k">关联需求编号</span>
                    <NSpace :size="4">
                      <NTag v-for="id in detailReqIds" :key="id" size="small" type="info" :bordered="false">
                        {{ id }}
                      </NTag>
                      <span v-if="!detailReqIds.length" class="v">{{ legacyReqIdsText(detail.refIds) }}</span>
                    </NSpace>
                  </div>
                  <div class="kv">
                    <span class="k">关联缺陷号</span>
                    <NSpace :size="4">
                      <NTag v-for="id in detailBugIds" :key="id" size="small" type="error" :bordered="false">
                        {{ id }}
                      </NTag>
                      <span v-if="!detailBugIds.length" class="v">
                        {{ detailReqIds.length ? '—' : detail.refIds || '—' }}
                      </span>
                    </NSpace>
                  </div>
                </NCard>
                <NCard size="small" class="rd-card" title="发版申请要素（手册 CH00 前置条件）">
                  <div v-for="[k, v] in riskInfo" :key="k" class="kv">
                    <span class="k">{{ k }}</span>
                    <span class="v">{{ v || '—' }}</span>
                  </div>
                  <div class="kv">
                    <span class="k">关联操作手册</span>
                    <NSpace :size="4">
                      <NTag
                        v-for="m in detail.manuals"
                        :key="m.id"
                        size="small"
                        type="primary"
                        class="cursor-pointer"
                        @click="openManual(m.id)"
                      >
                        {{ m.title }} {{ m.currentVersion }} ↗
                      </NTag>
                      <span v-if="!detail.manuals.length">—</span>
                    </NSpace>
                  </div>
                </NCard>
              </div>

              <NCard size="small" class="mt-12px release-detail-deliverables-card rd-card">
                <div class="mb-8px flex-y-center flex-wrap gap-10px">
                  <span class="text-14px font-600">交付物明细（Deliverable Items）</span>
                  <div class="flex-1" />
                  <span class="text-12px rd-muted">完成进度</span>
                  <NProgress
                    type="line"
                    :percentage="detail.progress.percent"
                    :show-indicator="false"
                    class="!w-160px rd-progress"
                    :rail-style="{ background: 'var(--rd-surface-2, #f5f5f7)' }"
                    color="#0066CC"
                  />
                  <span class="text-12px">{{ detail.progress.done }}/{{ detail.progress.total }} 已完成</span>
                  <span class="text-12px rd-muted">
                    Completed：{{ detail.progress.completed }}
                    <template v-if="detail.progress.rolledBack">· 已回滚：{{ detail.progress.rolledBack }}</template>
                  </span>
                </div>
                <div class="mb-8px text-12px rd-muted">
                  {{
                    trackable
                      ? '可直接在每行更新甲方执行状态并勾选完成，进度汇总实时更新。'
                      : unlocked
                        ? '当前账号没有执行跟踪权限。'
                        : '执行状态与完成勾选在申请审核通过后开放维护。'
                  }}
                </div>
                <NDataTable
                  class="release-detail-deliverables"
                  :columns="columns"
                  :data="detail.deliverables"
                  :row-key="rowKey"
                  size="small"
                  :scroll-x="deliverableScrollX"
                  :style="{ '--release-detail-scroll-x': deliverableScrollX + 'px' }"
                  :max-height="isMaximized ? 'calc(100vh - 180px)' : '55vh'"
                  :scrollbar-props="deliverableScrollbarProps"
                  :theme-overrides="deliverableTableTheme"
                />
              </NCard>
            </NTabPane>

            <NTabPane name="flow" tab="审批流程">
              <ReleaseFlowPanel
                :detail="detail"
                :dict="dict"
                @changed="refresh"
                @open-mail="tab = 'mail'"
                @open-workflow="openWorkflow"
              />
            </NTabPane>

            <NTabPane v-if="mailTabVisible" name="mail" tab="甲方邮件模板">
              <ReleaseMailPanel
                v-if="unlocked && mailReady"
                :detail="detail"
                :dict="dict"
                :can-mark-released="canMarkReleased"
                :can-pkg-share-link="canPkgShareLink"
                @changed="refresh"
                @open-manual="openManual"
                @edit-package-link="openPackageLinkEdit"
              />
              <NAlert v-else-if="unlocked" type="info" :show-icon="false">
                请先填写共享给银行的资源包地址，保存后生成邮件模板。
              </NAlert>
            </NTabPane>
          </NTabs>
          <div v-else class="h-200px" />
        </NSpin>
        <PackageShareLinkModal
          v-model:visible="pkgModalVisible"
          :release-id="detail?.id ?? null"
          :req-no="detail?.reqNo"
          :current="detail?.packageShareLink"
          :mode="pkgModalMode"
          @saved="onPackageLinkSaved"
          @cancel="onPackageLinkCancel"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.rd-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
  width: 100%;
  padding-right: 4px;
}

.rd-header--panel {
  margin-bottom: 6px;
}

.rd-header__req {
  font-family: ui-monospace, 'SF Mono', Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  color: var(--rd-text, #1d1d1f);
}

.rd-header__meta {
  font-size: 13px;
  font-weight: 400;
  color: var(--rd-text-2, #515155);
}

.rd-header__spacer {
  flex: 1 1 auto;
  min-width: 8px;
}

.rd-status-pill,
.rd-env-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

.rd-env-pill {
  color: var(--rd-text-2, #515155);
  background: rgba(113, 113, 122, 0.12);
}

.rd-panel-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.rd-muted {
  color: var(--rd-text-3, #636366);
}

.kv {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 8px;
  padding: 6px 0;
  font-size: 13px;
  border-bottom: 1px solid var(--rd-border, rgba(0, 0, 0, 0.08));
}

.kv:last-child {
  border-bottom: 0;
}

.k {
  color: var(--rd-text-3, #636366);
  font-weight: 500;
}

.v {
  color: var(--rd-text, #1d1d1f);
  white-space: pre-wrap;
  word-break: break-word;
}

.release-detail-root.is-panel {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--rd-canvas, #f5f5f7);
  border-radius: 12px;
}

.release-detail-root.is-panel .release-detail-panel {
  flex: 1 1 auto;
  min-height: 0;
}

.release-detail-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  background: var(--rd-canvas, #f5f5f7);
}

.release-detail-panel__head {
  padding: 14px 16px 12px;
  border-bottom: 1px solid var(--rd-border, rgba(0, 0, 0, 0.08));
  flex-shrink: 0;
  background: var(--rd-surface, #ffffff);
}

.release-detail-panel__types {
  margin-top: 4px;
  font-size: 13px;
  color: var(--rd-text-2, #515155);
  word-break: break-word;
}

.release-detail-panel__body {
  min-height: 0;
  flex: 1;
  overflow: auto;
  padding: 12px 14px 18px;
  background: var(--rd-canvas, #f5f5f7);
}

.release-detail-panel--compact .release-detail-panel__body {
  padding-top: 8px;
}
</style>

<style>
.release-detail-apple {
  --rd-canvas: #f5f5f7;
  --rd-surface: #ffffff;
  --rd-text: #1d1d1f;
  --rd-text-2: #515155;
  --rd-text-3: #636366;
  --rd-border: rgba(0, 0, 0, 0.08);
  --rd-border-strong: rgba(0, 0, 0, 0.14);
  --rd-accent: #0066cc;
  --rd-accent-soft: rgba(0, 102, 204, 0.1);
  --rd-accent-text: #0066cc;
  --rd-surface-2: #f5f5f7;
}

html.dark .release-detail-apple {
  --rd-canvas: #1c1c1e;
  --rd-surface: #242426;
  --rd-text: #f5f5f7;
  --rd-text-2: #aeaeb2;
  --rd-text-3: #98989d;
  --rd-border: rgba(255, 255, 255, 0.1);
  --rd-border-strong: rgba(255, 255, 255, 0.16);
  --rd-accent: #0066cc;
  --rd-accent-soft: rgba(10, 132, 255, 0.18);
  --rd-accent-text: #4da3ff;
  --rd-surface-2: #2c2c2e;
}

.release-detail-modal {
  --rd-canvas: #f5f5f7;
  --rd-surface: #ffffff;
  --rd-text: #1d1d1f;
  --rd-text-2: #515155;
  --rd-text-3: #636366;
  --rd-border: rgba(0, 0, 0, 0.08);
  --rd-border-strong: rgba(0, 0, 0, 0.14);
  --rd-accent: #0066cc;
  --rd-accent-soft: rgba(0, 102, 204, 0.1);
  --rd-accent-text: #0066cc;
  --rd-surface-2: #f5f5f7;
}

html.dark .release-detail-modal {
  --rd-canvas: #1c1c1e;
  --rd-surface: #242426;
  --rd-text: #f5f5f7;
  --rd-text-2: #aeaeb2;
  --rd-text-3: #98989d;
  --rd-border: rgba(255, 255, 255, 0.1);
  --rd-border-strong: rgba(255, 255, 255, 0.16);
  --rd-accent: #0066cc;
  --rd-accent-soft: rgba(10, 132, 255, 0.18);
  --rd-accent-text: #4da3ff;
  --rd-surface-2: #2c2c2e;
}

.release-detail-modal.n-card,
.release-detail-modal {
  background: var(--rd-canvas) !important;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.18),
    0 0 0 1px rgba(0, 0, 0, 0.08);
}

.release-detail-modal.release-detail-modal--maximized.n-card,
.release-detail-modal.release-detail-modal--maximized {
  border-radius: 0 !important;
  box-shadow: none;
}

.release-detail-modal:not(.release-detail-modal--maximized).n-card,
.release-detail-modal:not(.release-detail-modal--maximized) {
  border-radius: 16px !important;
  overflow: hidden;
}

.release-detail-modal > .n-card-header {
  flex-shrink: 0;
  padding: 14px 20px !important;
  background: var(--rd-surface) !important;
  border-bottom: 1px solid var(--rd-border);
}

.release-detail-modal:not(.release-detail-modal--maximized) > .n-card-header {
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
}

.release-detail-modal > .n-card-header > .n-card-header__extra {
  margin-right: 8px;
}

.release-detail-modal > .n-card-header .rd-header__req {
  color: var(--rd-text);
}

.release-detail-modal > .n-card-content {
  background: var(--rd-canvas) !important;
  padding: 12px 16px 18px !important;
  scrollbar-width: auto;
  scrollbar-color: auto;
}

.release-detail-modal > .n-card-content::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

.release-detail-modal > .n-card-content::-webkit-scrollbar-track {
  background: rgba(127, 127, 127, 0.12);
}

.release-detail-modal > .n-card-content::-webkit-scrollbar-thumb {
  background: rgba(100, 116, 139, 0.75);
  border-radius: 5px;
}

.release-detail-modal > .n-card-content::-webkit-scrollbar-thumb:hover {
  background: rgba(100, 116, 139, 0.95);
}

.release-detail-modal .rd-status-pill,
.release-detail-apple .rd-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}
.release-detail-modal .rd-status-pill__dot,
.release-detail-apple .rd-status-pill__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}
.release-detail-modal .rd-btn-secondary,
.release-detail-apple .rd-btn-secondary {
  --n-color: var(--rd-surface, #fff) !important;
  --n-color-hover: rgba(0, 0, 0, 0.03) !important;
  --n-color-pressed: rgba(0, 0, 0, 0.06) !important;
  --n-color-focus: rgba(0, 0, 0, 0.03) !important;
  --n-text-color: var(--rd-text, #1d1d1f) !important;
  --n-border: 1px solid var(--rd-border-strong, rgba(0, 0, 0, 0.14)) !important;
  --n-border-hover: 1px solid var(--rd-border-strong, rgba(0, 0, 0, 0.14)) !important;
  --n-border-pressed: 1px solid var(--rd-border-strong, rgba(0, 0, 0, 0.14)) !important;
  --n-border-focus: 1px solid var(--rd-border-strong, rgba(0, 0, 0, 0.14)) !important;
  font-weight: 600;
}
.release-detail-modal .rd-progress .n-progress-graph-line-fill,
.release-detail-apple .rd-progress .n-progress-graph-line-fill {
  background: #0066cc !important;
}

.release-detail-modal .rd-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
  width: 100%;
}

.release-detail-modal .rd-header__req {
  font-family: ui-monospace, 'SF Mono', Menlo, Monaco, Consolas, 'Liberation Mono', monospace;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}

.release-detail-modal .rd-header__meta {
  font-size: 13px;
  color: var(--rd-text-2);
}

.release-detail-modal .rd-header__spacer {
  flex: 1 1 auto;
  min-width: 8px;
}

.release-detail-modal .n-button--primary-type:not(.n-button--text-type) {
  --n-color: #0066cc !important;
  --n-color-hover: #0055b3 !important;
  --n-color-pressed: #004499 !important;
  --n-color-focus: #0066cc !important;
}
.release-detail-modal .n-button--text-type,
.release-detail-apple .n-button--text-type {
  --n-color: transparent !important;
  --n-color-hover: transparent !important;
  --n-color-pressed: transparent !important;
  --n-color-focus: transparent !important;
  background: transparent !important;
}

.release-detail-modal .rd-card.n-card,
.release-detail-apple .rd-card.n-card {
  background: var(--rd-surface) !important;
  border: 1px solid var(--rd-border) !important;
  border-radius: 12px !important;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.release-detail-modal .rd-card > .n-card-header,
.release-detail-apple .rd-card > .n-card-header {
  padding: 12px 14px 0 !important;
  font-size: 13.5px !important;
  font-weight: 600 !important;
  color: var(--rd-text) !important;
}

.release-detail-modal .rd-card > .n-card-content,
.release-detail-apple .rd-card > .n-card-content,
.release-detail-modal .rd-card .n-card__content,
.release-detail-apple .rd-card .n-card__content {
  padding: 8px 14px 12px !important;
}

.release-detail-modal .rd-tabs > .n-tabs-nav,
.release-detail-apple .rd-tabs > .n-tabs-nav {
  margin-bottom: 12px;
}

.release-detail-modal .rd-tabs .n-tabs-tab,
.release-detail-apple .rd-tabs .n-tabs-tab {
  font-size: 13px;
  font-weight: 600;
  color: var(--rd-text-2) !important;
}

.release-detail-modal .rd-tabs .n-tabs-tab--active,
.release-detail-apple .rd-tabs .n-tabs-tab--active {
  color: var(--rd-accent) !important;
}

.release-detail-modal .rd-tabs .n-tabs-bar,
.release-detail-apple .rd-tabs .n-tabs-bar {
  background-color: var(--rd-accent) !important;
}

.release-detail-modal .kv,
.release-detail-apple .kv {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 8px;
  padding: 6px 0;
  font-size: 13px;
  border-bottom: 1px solid var(--rd-border);
}

.release-detail-modal .kv:last-child,
.release-detail-apple .kv:last-child {
  border-bottom: 0;
}

.release-detail-modal .k,
.release-detail-apple .k {
  color: var(--rd-text-3);
  font-weight: 500;
}

.release-detail-modal .v,
.release-detail-apple .v {
  color: var(--rd-text);
  white-space: pre-wrap;
  word-break: break-word;
}

.release-detail-modal .rd-muted,
.release-detail-apple .rd-muted {
  color: var(--rd-text-3);
}

.release-detail-modal .n-card,
.release-detail-apple .n-card {
  border-radius: 12px;
}

.release-detail-modal--maximized > .n-card-content {
  display: flex;
  flex-direction: column;
}

.release-detail-modal--maximized > .n-card-content > .n-spin-container,
.release-detail-modal--maximized > .n-card-content > .n-spin-container > .n-spin-content,
.release-detail-modal--maximized > .n-card-content > .n-spin-container > .n-spin-content > .n-tabs {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  min-width: 0;
}

.release-detail-modal--maximized > .n-card-content .n-tabs > .n-tabs-pane-wrapper,
.release-detail-modal--maximized
  > .n-card-content
  .n-tabs
  > .n-tabs-pane-wrapper
  > .n-tab-pane:not([style*='display: none']) {
  flex: 1 0 auto;
  width: 100%;
}

.release-detail-modal .release-detail-deliverables {
  width: 100%;
}

.release-detail-modal .release-detail-deliverables .n-data-table-base-table-body {
  --n-scrollbar-width: 10px !important;
  --n-scrollbar-height: 10px !important;
  --n-scrollbar-color: rgba(100, 116, 139, 0.75) !important;
  --n-scrollbar-color-hover: rgba(100, 116, 139, 0.95) !important;
  --n-scrollbar-rail-color: rgba(127, 127, 127, 0.12) !important;
}

.release-detail-modal .release-detail-deliverables .n-scrollbar-rail {
  z-index: 5 !important;
}

.release-detail-modal .release-detail-deliverables .n-scrollbar-rail--disabled {
  visibility: hidden;
}

.release-detail-modal
  .release-detail-deliverables
  .n-data-table-base-table-body:has(> .n-scrollbar-rail--horizontal:not(.n-scrollbar-rail--disabled))
  > .n-scrollbar-container
  > .n-scrollbar-content {
  padding-bottom: 12px;
}

.release-detail-modal
  .release-detail-deliverables
  .n-data-table-base-table-body:has(> .n-scrollbar-rail--vertical:not(.n-scrollbar-rail--disabled))
  > .n-scrollbar-container
  > .n-scrollbar-content {
  padding-right: 12px;
  min-width: calc(var(--release-detail-scroll-x) + 12px) !important;
}

.release-detail-modal
  .release-detail-deliverables:has(
    .n-data-table-base-table-body > .n-scrollbar-rail--vertical:not(.n-scrollbar-rail--disabled)
  )
  .n-data-table-base-table-header {
  box-sizing: border-box;
  padding-right: 12px;
}

.release-detail-modal
  .release-detail-deliverables
  .n-data-table-base-table-body:has(> .n-scrollbar-rail--vertical:not(.n-scrollbar-rail--disabled))
  > .n-scrollbar-rail--horizontal {
  right: 12px;
}

.release-detail-modal
  .release-detail-deliverables
  .n-data-table-base-table-body:has(> .n-scrollbar-rail--horizontal:not(.n-scrollbar-rail--disabled))
  > .n-scrollbar-rail--vertical {
  bottom: 12px;
}

html.dark .release-detail-modal .n-button--primary-type:not(.n-button--text-type) {
  --n-color: #0066cc !important;
}

.release-detail-modal .rd-download-link,
.release-detail-apple .rd-download-link,
.release-detail-modal .rd-download-link.n-button,
.release-detail-apple .rd-download-link.n-button {
  --n-color: transparent !important;
  --n-color-hover: transparent !important;
  --n-color-pressed: transparent !important;
  --n-color-focus: transparent !important;
  --n-text-color: #0066cc !important;
  --n-text-color-hover: #0055b3 !important;
  --n-text-color-pressed: #004499 !important;
  --n-text-color-focus: #0066cc !important;
  background: transparent !important;
  background-color: transparent !important;
  color: #0066cc !important;
}
html.dark .release-detail-modal .rd-download-link,
html.dark .release-detail-apple .rd-download-link {
  --n-text-color: #4da3ff !important;
  color: #4da3ff !important;
  background: transparent !important;
}
</style>
