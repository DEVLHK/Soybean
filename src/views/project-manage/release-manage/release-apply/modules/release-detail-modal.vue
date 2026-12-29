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
import { RELEASE_PERMS, RELEASE_ROUTES, STATUS_TAG } from '../shared/constants';
import type { ReleaseDict } from '../shared/constants';
import { dbIdDisplay, dbInfoLines, nacosGroupDisplay } from '../shared/db-info';
import PackageShareLinkModal from './package-share-link-modal.vue';
import ReleaseFlowPanel from './release-flow-panel.vue';
import ReleaseMailPanel from './release-mail-panel.vue';

defineOptions({ name: 'ReleaseDetailModal' });

const props = defineProps<{ releaseId: number | null; dict: ReleaseDict }>();
const emit = defineEmits<{
  (e: 'edit', id: number): void;
  (e: 'submitReview', id: number): void;
  (e: 'editDeliverables', id: number): void;
  (e: 'changed'): void;
}>();
const visible = defineModel<boolean>('visible', { default: false });
const tab = defineModel<'info' | 'flow' | 'mail'>('tab', { default: 'info' });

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
  () => [visible.value, props.releaseId] as const,
  ([show]) => {
    if (show) {
      detail.value = null;
      load();
    }
  }
);

/** 已通过 / 发版中 / 已发版：开放甲方邮件模板 tab 与交付物执行跟踪 */
const unlocked = computed(() => ['approved', 'releasing', 'released'].includes(detail.value?.status || ''));

/** 甲方邮件模板 tab 仅在已通过 / 发版中 / 已发版且有「邮件模板」按钮权限时展示；否则若停在 mail tab 则回退到申请信息 */
const mailTabVisible = computed(() => unlocked.value && canMailTemplate.value);
watch(
  () => [visible.value, detail.value?.status, tab.value, canMailTemplate.value] as const,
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
  [visible, () => props.releaseId],
  () => {
    if (visible.value) maximized.value = true;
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
        display: 'flex',
        flexDirection: 'column' as const
      }
    : {
        width: 'min(1770px, 96vw)',
        maxWidth: 'calc(100vw - 24px)',
        maxHeight: '92vh',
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
  if (!visible.value || !detail.value || tab.value !== 'mail' || !mailTabVisible.value) return;
  if (pkgLinkMissing.value && canPkgShareLink.value && !pkgModalVisible.value) {
    pkgModalMode.value = 'first';
    pkgModalVisible.value = true;
  }
}

watch(
  () => [visible.value, detail.value?.id, detail.value?.status, tab.value] as const,
  () => maybePromptPackageLink()
);

watch(visible, show => {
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
            { text: true, size: 'tiny', type: 'primary', onClick: () => downloadFile(f) },
            { default: () => f.originalName }
          ),
          f.fileSize ? h('span', { class: 'text-11px text-#94a3b8' }, fmtSize(f.fileSize)) : null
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
            { text: true, size: 'tiny', type: 'primary', onClick: () => downloadFile(f) },
            { default: () => f.originalName }
          ),
          f.fileSize ? h('span', { class: 'text-11px text-#94a3b8' }, fmtSize(f.fileSize)) : null
        ])
      )
    );
  }
  return h('div', { class: 'whitespace-pre-line break-all text-12px leading-5' }, deliverableIdText(r));
}

/** 详情页 Mobile App 下载地址：仅 http(s) 显示为可点击短链接，悬停显示完整内容 */
function renderMobileDownload(platform: 'iOS' | 'Android', url?: string) {
  const v = (url || '').trim();
  const label = () => h('span', { class: 'shrink-0 text-#64748b' }, platform === 'iOS' ? 'iOS：' : 'Android：');
  if (!v) {
    return h('div', { class: 'flex items-start gap-4px' }, [label(), h('span', { class: 'text-#94a3b8' }, '未填写')]);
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
const detailReqIds = computed(() => detail.value?.aggregatedReqIds ?? aggregateDetailIds('relatedReqIds'));
const detailBugIds = computed(() => detail.value?.aggregatedBugIds ?? aggregateDetailIds('relatedBugIds'));
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    class="release-detail-modal"
    :class="{ 'release-detail-modal--maximized': isMaximized }"
    :style="modalStyle"
    :content-style="{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }"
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
      <div v-if="detail" class="flex-y-center flex-wrap gap-8px">
        <span>{{ detail.reqNo }}</span>
        <span class="text-13px font-400 text-#64748b">{{ detail.projectId }} · {{ detail.targetEnv }}</span>
        <NTag size="small" :type="STATUS_TAG[detail.status]">{{ dict.label('RELEASE_STATUS', detail.status) }}</NTag>
        <div class="flex-1" />
        <template v-if="editable">
          <NButton v-if="canEdit" size="small" @click="emit('edit', detail.id)">
            {{ detail.status === 'rejected' ? '修改基本信息' : '编辑基本信息' }}
          </NButton>
          <NButton v-if="canDeliverable" size="small" @click="emit('editDeliverables', detail.id)">编辑交付物</NButton>
          <NButton v-if="canSubmit" size="small" type="primary" @click="emit('submitReview', detail.id)">
            提交审批
          </NButton>
        </template>
      </div>
      <span v-else>发版申请详情</span>
    </template>

    <NSpin :show="loading">
      <NTabs v-if="detail" v-model:value="tab" type="line" animated>
        <NTabPane name="info" tab="申请信息">
          <div class="grid grid-cols-1 gap-12px lg:grid-cols-2">
            <NCard size="small" title="基本信息（Release Register）">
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
                  <NTag v-for="id in detailReqIds" :key="id" size="small" type="info" :bordered="false">{{ id }}</NTag>
                  <span v-if="!detailReqIds.length" class="v">{{ detail.refIds || '—' }}</span>
                </NSpace>
              </div>
              <div class="kv">
                <span class="k">关联缺陷号</span>
                <NSpace :size="4">
                  <NTag v-for="id in detailBugIds" :key="id" size="small" type="error" :bordered="false">{{ id }}</NTag>
                  <span v-if="!detailBugIds.length" class="v">
                    {{ detailReqIds.length ? '—' : detail.refIds || '—' }}
                  </span>
                </NSpace>
              </div>
            </NCard>
            <NCard size="small" title="发版申请要素（手册 CH00 前置条件）">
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

          <NCard size="small" class="mt-12px release-detail-deliverables-card">
            <div class="mb-8px flex-y-center flex-wrap gap-10px">
              <span class="text-14px font-600">交付物明细（Deliverable Items）</span>
              <div class="flex-1" />
              <span class="text-12px text-#64748b">完成进度</span>
              <NProgress type="line" :percentage="detail.progress.percent" :show-indicator="false" class="!w-160px" />
              <span class="text-12px">{{ detail.progress.done }}/{{ detail.progress.total }} 已完成</span>
              <span class="text-12px text-#94a3b8">
                Completed：{{ detail.progress.completed }}
                <template v-if="detail.progress.rolledBack">· 已回滚：{{ detail.progress.rolledBack }}</template>
              </span>
            </div>
            <div class="mb-8px text-12px text-#94a3b8">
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
  </NModal>
</template>

<style scoped>
.kv {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr);
  gap: 8px;
  padding: 5px 0;
  font-size: 13px;
}
.k {
  color: #64748b;
}
.v {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>

<style>
/* 仅作用于发版详情窗口（弹窗会传送到 body） */
.release-detail-modal.release-detail-modal--maximized.n-card {
  border-radius: 0 !important;
}

.release-detail-modal > .n-card-header {
  flex-shrink: 0;
}

.release-detail-modal > .n-card-header > .n-card-header__extra {
  margin-right: 8px;
}

.release-detail-modal > .n-card-content {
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
</style>
