<script setup lang="ts">
import { computed, h, onMounted, reactive, ref, resolveComponent, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NPopover,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { ButtonProps, DataTableColumns, PaginationProps, SelectOption } from 'naive-ui';
import {
  fetchCancelRelease,
  fetchDeleteRelease,
  fetchDownloadReleasePackage,
  fetchGetReleaseList,
  fetchRejectRelease,
  fetchStartRelease
} from '@/service/api/release-manage';
import { $t } from '@/locales';
import { useProjectContextStore } from '@/store/modules/project-context';
import { useAuth } from '@/hooks/business/auth';
import { RELEASE_PERMS, useReleaseDict } from './shared/constants';
import { lastReleaseRejection } from './shared/rejection';
import ReleaseDeliverablesModal from './modules/release-deliverables-modal.vue';
import ReleaseDetailModal from './modules/release-detail-modal.vue';
import ReleaseFormModal from './modules/release-form-modal.vue';
import type { ReleaseFormMode } from './modules/release-form-modal.vue';

defineOptions({ name: 'ReleaseApplyPage' });

type Row = Api.ReleaseManage.ReleaseRecord;
type DetailTab = 'info' | 'flow' | 'mail';
type ViewMode = 'split' | 'table';

const VIEW_STORAGE_KEY = 'soybean.release-apply.view-mode';

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();
const projectContext = useProjectContextStore();
const dict = useReleaseDict([
  'RELEASE_STATUS',
  'RELEASE_DELIVERABLE_TYPE',
  'RELEASE_ENV',
  'RELEASE_EXEC_STATUS',
  'RELEASE_SOP_CHAPTER',
  'RELEASE_MANUAL_LANG',
  'RELEASE_MANUAL_STATUS',
  'WF_APPROVER_TYPE',
  'WF_PASS_MODE',
  'WF_NODE_STATUS',
  'WF_INSTANCE_STATUS',
  'WF_CONDITION'
]);

const canCreate = computed(() => hasAuth(RELEASE_PERMS.CREATE));
const canEdit = computed(() => hasAuth(RELEASE_PERMS.EDIT));
const canDeliverable = computed(() => hasAuth(RELEASE_PERMS.DELIVERABLE));
const canSubmit = computed(() => hasAuth(RELEASE_PERMS.SUBMIT));
const canDelete = computed(() => hasAuth(RELEASE_PERMS.DELETE));
const canDownloadPkg = computed(() => hasAuth(RELEASE_PERMS.DOWNLOAD_PKG));
const canStartRelease = computed(() => hasAuth(RELEASE_PERMS.START_RELEASE));
const canRejectRelease = computed(() => hasAuth(RELEASE_PERMS.REJECT_RELEASE));
const canCancel = computed(() => hasAuth(RELEASE_PERMS.CANCEL));
const canMailTemplate = computed(() => hasAuth(RELEASE_PERMS.MAIL_TEMPLATE));
const canCopyReqNo = computed(() => hasAuth(RELEASE_PERMS.COPY_REQ_NO));

const filters = reactive({
  status: null as string | null,
  targetEnv: null as string | null,
  deliverableType: null as string | null,
  keyword: ''
});
const rows = ref<Row[]>([]);
const summary = ref<Record<string, number>>({});
const loading = ref(false);
const filterOpen = ref(false);
const viewMode = ref<ViewMode>('table');
const selectedId = ref<number | null>(null);
const detailVisible = ref(false);
const detailId = ref<number | null>(null);

const pagination = reactive<PaginationProps>({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: info => $t('page.releaseApply.paginationTotal', { total: info.itemCount ?? 0 }),
  onUpdatePage: page => {
    pagination.page = page;
    loadList();
  },
  onUpdatePageSize: size => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadList();
  }
});

const STATUS_PILL: Record<string, { text: string; bg: string }> = {
  draft: { text: '#52525B', bg: 'rgba(113,113,122,0.12)' },
  reviewing: { text: '#8F5000', bg: 'rgba(255,159,10,0.15)' },
  approved: { text: '#005BB5', bg: 'rgba(0,122,255,0.12)' },
  releasing: { text: '#5B21B6', bg: 'rgba(139,92,246,0.13)' },
  rejected: { text: '#C41D1D', bg: 'rgba(255,59,48,0.12)' },
  released: { text: '#166534', bg: 'rgba(52,199,89,0.14)' },
  cancelled: { text: '#52525B', bg: 'rgba(113,113,122,0.12)' }
};

const statCards = computed(() => [
  { code: '', label: $t('page.releaseApply.statusAll'), count: summary.value.all || 0 },
  ...dict.items('RELEASE_STATUS').map(s => ({ code: s.code, label: s.label, count: summary.value[s.code] || 0 }))
]);

const filterCount = computed(() => {
  let n = 0;
  if (filters.targetEnv) n += 1;
  if (filters.deliverableType) n += 1;
  // status chip is separate persistent filter; still count when set via filter popover sync
  if (filters.status) n += 1;
  return n;
});

const selectedRow = computed(() => rows.value.find(r => r.id === selectedId.value) || null);

const envOptions = computed<SelectOption[]>(() => dict.options('RELEASE_ENV'));
const typeOptions = computed<SelectOption[]>(() => dict.options('RELEASE_DELIVERABLE_TYPE'));
const statusOptions = computed<SelectOption[]>(() => dict.options('RELEASE_STATUS'));

let loadSeq = 0;

async function loadList() {
  const seq = ++loadSeq;
  const projectId = projectContext.activeProjectId;
  if (!projectId) {
    rows.value = [];
    summary.value = {};
    pagination.itemCount = 0;
    selectedId.value = null;
    loading.value = false;
    return;
  }
  loading.value = true;
  const { data, error } = await fetchGetReleaseList({
    current: pagination.page || 1,
    size: pagination.pageSize || 10,
    projectId,
    status: filters.status || undefined,
    targetEnv: filters.targetEnv || undefined,
    deliverableType: filters.deliverableType || undefined,
    keyword: filters.keyword.trim() || undefined
  });
  if (seq !== loadSeq) return;
  loading.value = false;
  if (error || !data) return;
  rows.value = data.records;
  summary.value = data.summary;
  pagination.itemCount = data.total;

  if (selectedId.value && !rows.value.some(r => r.id === selectedId.value)) {
    selectedId.value = rows.value[0]?.id ?? null;
    if (!selectedId.value) detailVisible.value = false;
  } else if (viewMode.value === 'split' && !selectedId.value && rows.value.length) {
    selectedId.value = rows.value[0].id;
  }
}

function search() {
  pagination.page = 1;
  loadList();
}

function resetFilters() {
  filters.status = null;
  filters.targetEnv = null;
  filters.deliverableType = null;
  filters.keyword = '';
  search();
}

function pickStatus(code: string) {
  filters.status = code || null;
  search();
}

function setViewMode(mode: ViewMode) {
  viewMode.value = mode;
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
  if (mode === 'split') {
    detailVisible.value = false;
    if (!selectedId.value && rows.value.length) selectedId.value = rows.value[0].id;
  }
}

function selectRow(row: Row) {
  selectedId.value = row.id;
  if (viewMode.value === 'table') openDetail(row.id);
}

const formVisible = ref(false);
const formMode = ref<ReleaseFormMode>('create');
const editId = ref<number | null>(null);
const deliverablesVisible = ref(false);
const deliverablesId = ref<number | null>(null);
const detailTab = ref<DetailTab>('info');

function openForm(id: number | null = null, mode?: ReleaseFormMode) {
  if (!id && !projectContext.activeProjectId) {
    message.warning($t('page.releaseApply.msgSelectProject'));
    return;
  }
  editId.value = id;
  formMode.value = mode || (id ? 'editBasic' : 'create');
  detailVisible.value = false;
  formVisible.value = true;
}

function openDeliverables(id: number) {
  deliverablesId.value = id;
  detailVisible.value = false;
  deliverablesVisible.value = true;
}

function openSubmitReview(id: number) {
  openForm(id, 'submitReview');
}

function openDetail(id: number, tab: DetailTab = 'info') {
  selectedId.value = id;
  detailId.value = id;
  detailTab.value = tab;
  if (viewMode.value === 'table') detailVisible.value = true;
}

function onSaved(id: number, submitted: boolean) {
  loadList().then(() => {
    selectedId.value = id;
    if (submitted) {
      detailTab.value = 'flow';
      detailId.value = id;
      if (viewMode.value === 'table') detailVisible.value = true;
    }
  });
}

async function saveBlob(blob: Blob, filename: string) {
  if (blob.type && blob.type.includes('application/json')) {
    try {
      const parsed = JSON.parse(await blob.text());
      message.error(parsed.msg || $t('page.releaseApply.msgDownloadFail'));
    } catch {
      message.error($t('page.releaseApply.msgDownloadFail'));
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

const pkgDownloadingId = ref<number | null>(null);

async function downloadPackage(r: Row) {
  if (pkgDownloadingId.value !== null) return;
  pkgDownloadingId.value = r.id;
  try {
    const { data, error } = await fetchDownloadReleasePackage(r.id);
    if (error || !data) return;
    await saveBlob(data, `${r.reqNo}.zip`);
  } finally {
    pkgDownloadingId.value = null;
  }
}

async function startRelease(id: number) {
  const { error } = await fetchStartRelease(id);
  if (error) return;
  message.success($t('page.releaseApply.msgStarted'));
  loadList();
}

const reasonVisible = ref(false);
const reasonAction = ref<'reject' | 'cancel'>('reject');
const reasonTarget = ref<Row | null>(null);
const reasonText = ref('');
const reasonSubmitting = ref(false);

function openReason(r: Row, action: 'reject' | 'cancel') {
  reasonTarget.value = r;
  reasonAction.value = action;
  reasonText.value = '';
  reasonVisible.value = true;
}

async function submitReason() {
  const target = reasonTarget.value;
  if (!target || reasonSubmitting.value) return;
  const reason = reasonText.value.trim();
  if (reasonAction.value === 'reject' && !reason) {
    message.warning($t('page.releaseApply.msgRejectRequired'));
    return;
  }
  reasonSubmitting.value = true;
  try {
    const { error } =
      reasonAction.value === 'reject'
        ? await fetchRejectRelease({ id: target.id, reason })
        : await fetchCancelRelease({ id: target.id, reason });
    if (error) return;
    message.success(
      reasonAction.value === 'reject' ? $t('page.releaseApply.msgRejected') : $t('page.releaseApply.msgCancelled')
    );
    reasonVisible.value = false;
    loadList();
  } finally {
    reasonSubmitting.value = false;
  }
}

async function deleteRow(id: number) {
  const { error } = await fetchDeleteRelease(id);
  if (error) return;
  message.success($t('page.releaseApply.msgDeleted'));
  if (selectedId.value === id) {
    selectedId.value = null;
    detailVisible.value = false;
  }
  if (detailId.value === id) {
    detailId.value = null;
    detailVisible.value = false;
  }
  loadList();
}

function renderDeliverableTypes(types?: string[] | null) {
  const list = types || [];
  if (!list.length) return '—';
  const labels = list.map(t => dict.label('RELEASE_DELIVERABLE_TYPE', t));
  const rest = labels.length - 1;
  const cell = h(
    'div',
    {
      class: 'flex flex-nowrap items-center gap-4px overflow-hidden whitespace-nowrap min-w-0 max-w-full cursor-default'
    },
    [
      h(
        NTag,
        { size: 'small', bordered: false, round: true, type: 'info', class: 'min-w-0 max-w-full overflow-hidden' },
        { default: () => h('span', { class: 'block truncate max-w-110px' }, labels[0]) }
      ),
      rest > 0
        ? h(NTag, { size: 'small', bordered: false, round: true, class: 'shrink-0' }, { default: () => `+${rest}` })
        : null
    ]
  );
  return h(
    NTooltip,
    { trigger: 'hover', placement: 'top' },
    {
      trigger: () => cell,
      default: () =>
        h(
          'div',
          { class: 'flex flex-wrap gap-4px max-w-360px' },
          labels.map(label =>
            h(
              NTag,
              {
                size: 'small',
                bordered: false,
                round: true,
                color: {
                  color: 'rgba(255, 255, 255, 0.16)',
                  textColor: '#ffffff',
                  borderColor: 'rgba(255, 255, 255, 0.3)'
                }
              },
              { default: () => label }
            )
          )
        )
    }
  );
}

function nodeText(r: Row) {
  if (r.status === 'draft') return $t('page.releaseApply.nodeUnsubmitted');
  if (r.status === 'reviewing' && r.currentNodeName) {
    const who = (r.currentNodeApprovers || []).join('、');
    return who ? `${r.currentNodeName}（${who}）` : r.currentNodeName;
  }
  if (r.status === 'rejected' && r.currentNodeName) {
    return $t('page.releaseApply.nodeRejectedAt', { name: r.currentNodeName });
  }
  return '—';
}

function typeSummary(r: Row) {
  const list = r.deliverableTypes || [];
  if (!list.length) return '—';
  return list.map(t => dict.label('RELEASE_DELIVERABLE_TYPE', t)).join(' / ');
}

function relativeTime(value?: string | null) {
  if (!value) return '';
  const t = Date.parse(value.replace(/-/g, '/'));
  if (Number.isNaN(t)) return value;
  const diff = Date.now() - t;
  const min = Math.floor(diff / 60000);
  if (min < 1) return $t('page.releaseApply.timeJustNow');
  if (min < 60) return $t('page.releaseApply.timeMinutes', { n: min });
  const hr = Math.floor(min / 60);
  if (hr < 24) return $t('page.releaseApply.timeHours', { n: hr });
  const day = Math.floor(hr / 24);
  if (day < 30) return $t('page.releaseApply.timeDays', { n: day });
  return value.slice(0, 16);
}

function compactTime(value?: string | null) {
  if (!value) return '—';
  // expect YYYY-MM-DD HH:mm:ss -> MM-DD HH:mm
  const m = value.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!m) return value;
  return `${m[2]}-${m[3]} ${m[4]}:${m[5]}`;
}

type BtnType = NonNullable<ButtonProps['type']>;

function stopRowClick(e: MouseEvent) {
  e.stopPropagation();
}

function linkBtn(text: string, onClick: () => void, type: BtnType = 'primary') {
  return h(
    NButton,
    {
      text: true,
      type,
      size: 'small',
      onClick: (e: MouseEvent) => {
        stopRowClick(e);
        onClick();
      }
    },
    { default: () => text }
  );
}

function loadingLinkBtn(text: string, isLoading: boolean, onClick: () => void) {
  return h(
    NButton,
    {
      text: true,
      type: 'primary',
      size: 'small',
      loading: isLoading,
      onClick: (e: MouseEvent) => {
        stopRowClick(e);
        onClick();
      }
    },
    { default: () => text }
  );
}

function confirmBtn(text: string, tip: string, onOk: () => void, type: BtnType = 'primary') {
  return h(
    NPopconfirm,
    { onPositiveClick: onOk },
    {
      trigger: () =>
        h(
          NButton,
          { text: true, type, size: 'small', onClick: (e: MouseEvent) => stopRowClick(e) },
          { default: () => text }
        ),
      default: () => tip
    }
  );
}

function statusTag(code: string) {
  const pill = STATUS_PILL[code] || STATUS_PILL.draft;
  return h(
    NTag,
    {
      size: 'small',
      round: true,
      bordered: false,
      color: { color: pill.bg, textColor: pill.text, borderColor: 'transparent' }
    },
    { default: () => dict.label('RELEASE_STATUS', code) }
  );
}

async function copyReqNo(reqNo: string) {
  try {
    await navigator.clipboard.writeText(reqNo);
    message.success('已复制发版单号');
  } catch {
    message.error('复制失败');
  }
}

const columns = computed<DataTableColumns<Row>>(() => {
  const cols: DataTableColumns<Row> = [
    {
      title: $t('page.releaseApply.colReqNo'),
      key: 'reqNo',
      width: 340,
      fixed: 'left',
      render: r =>
        h('div', { class: 'flex-y-center gap-8px' }, [
          statusTag(r.status),
          h(
            'button',
            {
              class: 'ra-link',
              type: 'button',
              onClick: (e: MouseEvent) => {
                e.stopPropagation();
                openDetail(r.id);
              }
            },
            r.reqNo
          ),
          canCopyReqNo.value
            ? h(
                'button',
                {
                  class: 'ra-copy-btn',
                  type: 'button',
                  title: '复制发版单号',
                  'aria-label': '复制发版单号',
                  onClick: (e: MouseEvent) => {
                    e.stopPropagation();
                    copyReqNo(r.reqNo);
                  }
                },
                [h(resolveComponent('SvgIcon'), { icon: 'mdi:content-copy', class: 'text-14px' })]
              )
            : null
        ])
    },
    {
      title: $t('page.releaseApply.colProject'),
      key: 'projectId',
      width: 110,
      ellipsis: { tooltip: true }
    },
    {
      title: $t('page.releaseApply.colDate'),
      key: 'releaseDate',
      width: 140,
      render: r =>
        h('div', [h('div', r.releaseDate || '—'), h('div', { class: 'text-12px text-#636366' }, r.releaseWindow || '')])
    },
    {
      title: $t('page.releaseApply.colEnv'),
      key: 'targetEnv',
      width: 120,
      render: r => dict.label('RELEASE_ENV', r.targetEnv)
    },
    {
      title: $t('page.releaseApply.colTypes'),
      key: 'deliverableTypes',
      width: 200,
      render: r => renderDeliverableTypes(r.deliverableTypes)
    },
    {
      title: $t('page.releaseApply.colSop'),
      key: 'sopChapters',
      width: 150,
      ellipsis: { tooltip: true }
    },
    {
      title: $t('page.releaseApply.colReqIds'),
      key: 'aggregatedReqIds',
      width: 160,
      ellipsis: { tooltip: true },
      render: r => {
        const ids = r.aggregatedReqIds || [];
        if (ids.length) return ids.join(', ');
        if (!(r.aggregatedBugIds || []).length) return r.refIds || '—';
        return '—';
      }
    },
    {
      title: $t('page.releaseApply.colBugIds'),
      key: 'aggregatedBugIds',
      width: 160,
      ellipsis: { tooltip: true },
      render: r => {
        const ids = r.aggregatedBugIds || [];
        return ids.length ? ids.join(', ') : '—';
      }
    },
    {
      title: $t('page.releaseApply.colNode'),
      key: 'currentNodeName',
      width: 170,
      ellipsis: { tooltip: true },
      render: r => {
        const text = nodeText(r);
        if (r.status !== 'draft') return text;
        let tip = '';
        if (r.currentNodeName) tip = ['上次审批驳回于 ', r.currentNodeName].join('');
        else {
          const last = lastReleaseRejection(r.remarks);
          if (last) tip = ['最近一次发版驳回：', last.by, ' ', last.time, '，', last.reason].join('');
        }
        if (!tip) return text;
        return h(
          NTooltip,
          { trigger: 'hover' },
          {
            trigger: () => h('span', { class: 'cursor-default' }, text),
            default: () =>
              h(
                'div',
                { style: { maxWidth: 'min(360px, 80vw)', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' } },
                tip
              )
          }
        );
      }
    },
    {
      title: $t('page.releaseApply.colStatus'),
      key: 'status',
      width: 90,
      render: r => statusTag(r.status)
    }
  ];

  cols.push({
    title: $t('page.releaseApply.colActions'),
    key: 'actions',
    width: 420,
    fixed: 'right',
    render: r => {
      const btns = [
        linkBtn(
          r.status === 'reviewing' ? $t('page.releaseApply.actionApprove') : $t('page.releaseApply.actionDetail'),
          () => openDetail(r.id)
        )
      ];
      if (r.status === 'draft' || r.status === 'rejected') {
        if (canEdit.value) {
          btns.push(
            linkBtn(
              r.status === 'rejected' ? $t('page.releaseApply.actionModify') : $t('page.releaseApply.actionEdit'),
              () => openForm(r.id, 'editBasic')
            )
          );
        }
        if (canDeliverable.value) {
          btns.push(linkBtn($t('page.releaseApply.actionDeliverables'), () => openDeliverables(r.id)));
        }
        if (canSubmit.value) {
          btns.push(linkBtn($t('page.releaseApply.actionSubmit'), () => openSubmitReview(r.id)));
        }
      }
      if (canDelete.value && (r.status === 'draft' || r.status === 'rejected')) {
        btns.push(
          confirmBtn($t('common.delete'), $t('page.releaseApply.confirmDelete'), () => deleteRow(r.id), 'error')
        );
      }
      if (r.status === 'approved' && canDownloadPkg.value) {
        btns.push(
          loadingLinkBtn($t('page.releaseApply.actionDownloadPkg'), pkgDownloadingId.value === r.id, () =>
            downloadPackage(r)
          )
        );
      }
      if (['approved', 'releasing', 'released'].includes(r.status) && canMailTemplate.value) {
        btns.push(linkBtn($t('page.releaseApply.actionMail'), () => openDetail(r.id, 'mail')));
      }
      if (r.status === 'approved' && canStartRelease.value) {
        btns.push(
          confirmBtn(
            $t('page.releaseApply.actionStart'),
            $t('page.releaseApply.confirmStart'),
            () => startRelease(r.id),
            'warning'
          )
        );
      }
      if (r.status === 'approved' || r.status === 'releasing') {
        if (canRejectRelease.value) {
          btns.push(linkBtn($t('page.releaseApply.actionReject'), () => openReason(r, 'reject'), 'error'));
        }
        if (canCancel.value) {
          btns.push(linkBtn($t('common.cancel'), () => openReason(r, 'cancel'), 'error'));
        }
      }
      return h(NSpace, { size: 10, wrap: true }, () => btns);
    }
  });

  return cols;
});

function listActions(r: Row) {
  return {
    canEdit: canEdit.value && (r.status === 'draft' || r.status === 'rejected'),
    canDeliverable: canDeliverable.value && (r.status === 'draft' || r.status === 'rejected'),
    canSubmit: canSubmit.value && (r.status === 'draft' || r.status === 'rejected'),
    canDelete: canDelete.value && (r.status === 'draft' || r.status === 'rejected'),
    canDownload: canDownloadPkg.value && r.status === 'approved',
    canMail: canMailTemplate.value && ['approved', 'releasing', 'released'].includes(r.status),
    canStart: canStartRelease.value && r.status === 'approved',
    canReject: canRejectRelease.value && (r.status === 'approved' || r.status === 'releasing'),
    canCancel: canCancel.value && (r.status === 'approved' || r.status === 'releasing')
  };
}

watch(
  () => projectContext.activeProjectId,
  () => {
    selectedId.value = null;
    detailVisible.value = false;
    search();
  }
);

onMounted(() => {
  try {
    const saved = localStorage.getItem(VIEW_STORAGE_KEY);
    if (saved === 'split' || saved === 'table') viewMode.value = saved;
  } catch {
    /* ignore */
  }
  dict.load();
  if (projectContext.activeProjectId) {
    loadList();
    projectContext.refreshProjects();
  } else {
    projectContext.refreshProjects().then(() => {
      if (projectContext.activeProjectId) loadList();
    });
  }
  const qid = Number(route.query.id);
  if (qid) {
    selectedId.value = qid;
    if (viewMode.value === 'table') openDetail(qid);
    router.replace({ query: {} });
  }
});
</script>

<template>
  <div class="ra-page">
    <div class="ra-toolbar">
      <div class="ra-toolbar__left min-w-0">
        <div class="ra-title truncate">{{ $t('page.releaseApply.title') }}</div>
        <div class="ra-subtitle truncate">
          {{ $t('page.releaseApply.subtitle', { count: pagination.itemCount || 0 }) }}
        </div>
      </div>
      <div class="ra-toolbar__right">
        <div class="ra-segment" role="tablist">
          <button
            type="button"
            class="ra-segment__item"
            :class="{ 'is-active': viewMode === 'split' }"
            @click="setViewMode('split')"
          >
            {{ $t('page.releaseApply.viewSplit') }}
          </button>
          <button
            type="button"
            class="ra-segment__item"
            :class="{ 'is-active': viewMode === 'table' }"
            @click="setViewMode('table')"
          >
            {{ $t('page.releaseApply.viewTable') }}
          </button>
        </div>
        <NInput
          v-model:value="filters.keyword"
          round
          clearable
          size="small"
          class="ra-search"
          :placeholder="$t('page.releaseApply.searchPlaceholder')"
          @keyup.enter="search"
          @clear="search"
        >
          <template #prefix>
            <icon-uil-search class="text-14px text-#636366" />
          </template>
        </NInput>
        <NPopover v-model:show="filterOpen" trigger="click" placement="bottom-end" :width="288">
          <template #trigger>
            <NButton round size="small" class="ra-filter-btn" :class="{ 'is-on': filterCount > 0 }">
              {{ $t('page.releaseApply.filter') }}
              <span v-if="filterCount" class="ra-filter-count">{{ filterCount }}</span>
            </NButton>
          </template>
          <div class="ra-filter-pop">
            <div class="ra-filter-pop__head">
              <span>{{ $t('page.releaseApply.filter') }}</span>
              <NButton text size="tiny" @click="resetFilters">{{ $t('common.reset') }}</NButton>
            </div>
            <div class="ra-filter-field">
              <div class="ra-filter-label">{{ $t('page.releaseApply.colStatus') }}</div>
              <NSelect
                v-model:value="filters.status"
                :options="statusOptions"
                clearable
                size="small"
                :placeholder="$t('page.releaseApply.allStatus')"
                @update:value="search"
              />
            </div>
            <div class="ra-filter-field">
              <div class="ra-filter-label">{{ $t('page.releaseApply.colEnv') }}</div>
              <NSelect
                v-model:value="filters.targetEnv"
                :options="envOptions"
                clearable
                size="small"
                :placeholder="$t('page.releaseApply.allEnv')"
                @update:value="search"
              />
            </div>
            <div class="ra-filter-field">
              <div class="ra-filter-label">{{ $t('page.releaseApply.colTypes') }}</div>
              <NSelect
                v-model:value="filters.deliverableType"
                :options="typeOptions"
                clearable
                size="small"
                :placeholder="$t('page.releaseApply.allTypes')"
                @update:value="search"
              />
            </div>
            <div class="ra-filter-pop__foot">
              <NButton round type="primary" size="small" @click="filterOpen = false">
                {{ $t('common.confirm') }}
              </NButton>
            </div>
          </div>
        </NPopover>
        <NButton v-if="canCreate" round type="primary" size="small" @click="openForm()">
          {{ $t('page.releaseApply.create') }}
        </NButton>
      </div>
    </div>

    <div class="ra-status-row">
      <button
        v-for="c in statCards"
        :key="c.code || 'all'"
        type="button"
        class="ra-status-chip"
        :class="{ 'is-active': (filters.status || '') === c.code }"
        @click="pickStatus(c.code)"
      >
        <span class="ra-status-chip__label">{{ c.label }}</span>
        <span class="ra-status-chip__count">{{ c.count }}</span>
      </button>
    </div>

    <div v-if="viewMode === 'split'" class="ra-split">
      <div class="ra-split__list">
        <NSpin :show="loading" class="h-full">
          <div v-if="!rows.length && !loading" class="ra-empty">
            <NEmpty :description="$t('page.releaseApply.empty')">
              <template #extra>
                <NSpace>
                  <NButton v-if="filterCount || filters.keyword" round size="small" @click="resetFilters">
                    {{ $t('page.releaseApply.clearFilters') }}
                  </NButton>
                  <NButton v-if="canCreate" round type="primary" size="small" @click="openForm()">
                    {{ $t('page.releaseApply.create') }}
                  </NButton>
                </NSpace>
              </template>
            </NEmpty>
          </div>
          <div v-else class="ra-list">
            <button
              v-for="r in rows"
              :key="r.id"
              type="button"
              class="ra-list-item"
              :class="{ 'is-active': selectedId === r.id }"
              @click="selectRow(r)"
            >
              <div class="ra-list-item__top">
                <span class="ra-mono">{{ r.reqNo }}</span>
                <span class="ra-muted">{{ relativeTime(r.updatedAt || r.releaseDate) }}</span>
              </div>
              <div class="ra-list-item__title truncate">{{ typeSummary(r) }}</div>
              <div class="ra-list-item__meta">
                <NTag size="tiny" round :bordered="false" class="ra-env-tag">
                  {{ dict.label('RELEASE_ENV', r.targetEnv) }}
                </NTag>
                <NTag
                  size="tiny"
                  round
                  :bordered="false"
                  :color="{
                    color: (STATUS_PILL[r.status] || STATUS_PILL.draft).bg,
                    textColor: (STATUS_PILL[r.status] || STATUS_PILL.draft).text,
                    borderColor: 'transparent'
                  }"
                >
                  {{ dict.label('RELEASE_STATUS', r.status) }}
                </NTag>
              </div>
            </button>
          </div>
        </NSpin>
        <div class="ra-pager">
          <NPagination
            v-model:page="pagination.page"
            v-model:page-size="pagination.pageSize"
            :item-count="pagination.itemCount"
            :page-sizes="pagination.pageSizes"
            size="small"
            show-size-picker
            @update:page="pagination.onUpdatePage!"
            @update:page-size="pagination.onUpdatePageSize!"
          />
        </div>
      </div>

      <div class="ra-split__detail">
        <template v-if="selectedRow">
          <div class="ra-detail-actions">
            <template v-if="listActions(selectedRow).canEdit">
              <NButton v-if="canEdit" round size="small" @click="openForm(selectedRow.id, 'editBasic')">
                {{
                  selectedRow.status === 'rejected'
                    ? $t('page.releaseApply.actionModify')
                    : $t('page.releaseApply.actionEdit')
                }}
              </NButton>
            </template>
            <NButton
              v-if="listActions(selectedRow).canDeliverable"
              round
              size="small"
              @click="openDeliverables(selectedRow.id)"
            >
              {{ $t('page.releaseApply.actionDeliverables') }}
            </NButton>
            <NButton
              v-if="listActions(selectedRow).canSubmit"
              round
              type="primary"
              size="small"
              @click="openSubmitReview(selectedRow.id)"
            >
              {{ $t('page.releaseApply.actionSubmit') }}
            </NButton>
            <NPopconfirm v-if="listActions(selectedRow).canDelete" @positive-click="deleteRow(selectedRow.id)">
              <template #trigger>
                <NButton round size="small" type="error" secondary>
                  {{ $t('common.delete') }}
                </NButton>
              </template>
              {{ $t('page.releaseApply.confirmDelete') }}
            </NPopconfirm>
            <NButton
              v-if="listActions(selectedRow).canDownload"
              round
              size="small"
              :loading="pkgDownloadingId === selectedRow.id"
              @click="downloadPackage(selectedRow)"
            >
              {{ $t('page.releaseApply.actionDownloadPkg') }}
            </NButton>
            <NButton
              v-if="listActions(selectedRow).canMail"
              round
              size="small"
              @click="openDetail(selectedRow.id, 'mail')"
            >
              {{ $t('page.releaseApply.actionMail') }}
            </NButton>
            <NPopconfirm v-if="listActions(selectedRow).canStart" @positive-click="startRelease(selectedRow.id)">
              <template #trigger>
                <NButton round size="small" type="warning">
                  {{ $t('page.releaseApply.actionStart') }}
                </NButton>
              </template>
              {{ $t('page.releaseApply.confirmStart') }}
            </NPopconfirm>
            <NButton
              v-if="listActions(selectedRow).canReject"
              round
              size="small"
              type="error"
              secondary
              @click="openReason(selectedRow, 'reject')"
            >
              {{ $t('page.releaseApply.actionReject') }}
            </NButton>
            <NButton
              v-if="listActions(selectedRow).canCancel"
              round
              size="small"
              type="error"
              secondary
              @click="openReason(selectedRow, 'cancel')"
            >
              {{ $t('common.cancel') }}
            </NButton>
          </div>
          <ReleaseDetailModal
            v-model:tab="detailTab"
            variant="panel"
            class="min-h-0 flex-1"
            :release-id="selectedId"
            :dict="dict"
            @edit="(id: number) => openForm(id, 'editBasic')"
            @submit-review="openSubmitReview"
            @edit-deliverables="openDeliverables"
            @changed="loadList"
          />
        </template>
        <div v-else class="ra-empty">
          <NEmpty :description="$t('page.releaseApply.selectHint')" />
        </div>
      </div>
    </div>

    <div v-else class="ra-table-wrap">
      <div class="ra-table-card">
        <NDataTable
          remote
          :columns="columns"
          :data="rows"
          :loading="loading"
          :pagination="pagination"
          :row-key="(r: Row) => r.id"
          :scroll-x="1920"
          size="small"
          striped
          class="ra-table"
          :row-props="
            (r: Row) => ({
              style: 'cursor: pointer',
              onClick: () => selectRow(r)
            })
          "
        />
      </div>
    </div>

    <ReleaseDetailModal
      v-model:visible="detailVisible"
      v-model:tab="detailTab"
      :release-id="detailId"
      :dict="dict"
      @edit="(id: number) => openForm(id, 'editBasic')"
      @submit-review="openSubmitReview"
      @edit-deliverables="openDeliverables"
      @changed="loadList"
    />

    <NModal
      v-model:show="reasonVisible"
      preset="card"
      class="ra-modal"
      :title="reasonAction === 'reject' ? $t('page.releaseApply.rejectTitle') : $t('page.releaseApply.cancelTitle')"
      style="width: min(520px, 92vw)"
      :mask-closable="false"
    >
      <div v-if="reasonTarget" class="mb-8px text-13px text-#636366">
        {{ $t('page.releaseApply.colReqNo') }}：{{ reasonTarget.reqNo }}
        <template v-if="reasonAction === 'reject'">{{ $t('page.releaseApply.rejectHint') }}</template>
        <template v-else>{{ $t('page.releaseApply.cancelHint') }}</template>
      </div>
      <NInput
        v-model:value="reasonText"
        type="textarea"
        :rows="3"
        :maxlength="500"
        show-count
        :placeholder="
          reasonAction === 'reject'
            ? $t('page.releaseApply.rejectPlaceholder')
            : $t('page.releaseApply.cancelPlaceholder')
        "
      />
      <template #footer>
        <NSpace justify="end">
          <NButton round @click="reasonVisible = false">{{ $t('common.close') }}</NButton>
          <NButton round type="error" :loading="reasonSubmitting" @click="submitReason">
            {{
              reasonAction === 'reject' ? $t('page.releaseApply.confirmReject') : $t('page.releaseApply.confirmCancel')
            }}
          </NButton>
        </NSpace>
      </template>
    </NModal>

    <ReleaseFormModal v-model:visible="formVisible" :edit-id="editId" :mode="formMode" :dict="dict" @saved="onSaved" />
    <ReleaseDeliverablesModal
      v-model:visible="deliverablesVisible"
      :release-id="deliverablesId"
      :dict="dict"
      @saved="loadList"
    />
  </div>
</template>

<style scoped>
.ra-page {
  --ra-canvas: #f5f5f7;
  --ra-surface: #ffffff;
  --ra-surface-2: #f5f5f7;
  --ra-text: #1d1d1f;
  --ra-text-2: #515155;
  --ra-text-3: #636366;
  --ra-border: rgba(0, 0, 0, 0.08);
  --ra-border-strong: rgba(0, 0, 0, 0.14);
  --ra-accent: #0066cc;
  --ra-accent-soft: rgba(0, 102, 204, 0.1);
  --ra-control: rgba(0, 0, 0, 0.055);
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
  color: var(--ra-text);
}

.ra-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 52px;
  padding: 8px 2px;
  flex-shrink: 0;
}

.ra-toolbar__left,
.ra-toolbar__right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.ra-toolbar__right {
  flex-wrap: wrap;
  justify-content: flex-end;
}

.ra-title {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.25;
}

.ra-subtitle {
  margin-left: 8px;
  font-size: 12px;
  color: var(--ra-text-3);
}

.ra-segment {
  display: inline-flex;
  padding: 2px;
  border-radius: 8px;
  background: var(--ra-control);
}

.ra-segment__item {
  height: 26px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ra-text-2);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.ra-segment__item.is-active {
  background: var(--ra-surface);
  color: var(--ra-text);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}

.ra-search {
  width: min(220px, 32vw);
}

.ra-filter-btn.is-on {
  background: var(--ra-accent-soft) !important;
  color: var(--ra-accent) !important;
}

.ra-filter-count {
  margin-left: 4px;
  font-variant-numeric: tabular-nums;
}

.ra-filter-pop {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ra-filter-pop__head,
.ra-filter-pop__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ra-filter-pop__foot {
  justify-content: flex-end;
}

.ra-filter-label {
  margin-bottom: 4px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ra-text-3);
}

.ra-status-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  flex-shrink: 0;
}

.ra-status-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--ra-border);
  border-radius: 999px;
  background: var(--ra-surface);
  color: var(--ra-text-2);
  cursor: pointer;
}

.ra-status-chip.is-active {
  border-color: transparent;
  background: var(--ra-accent);
  color: #fff;
}

.ra-status-chip__label {
  font-size: 12px;
  font-weight: 600;
}

.ra-status-chip__count {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
}

.ra-split {
  min-height: 0;
  flex: 1;
  display: grid;
  grid-template-columns: 344px minmax(0, 1fr);
  gap: 12px;
  overflow: hidden;
}

@media (max-width: 1120px) {
  .ra-split {
    grid-template-columns: 296px minmax(0, 1fr);
  }
}

.ra-split__list,
.ra-split__detail,
.ra-table-card,
.ra-drawer {
  background: var(--ra-surface);
  border: 1px solid var(--ra-border);
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.ra-split__list {
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.ra-list {
  min-height: 0;
  flex: 1;
  overflow: auto;
  padding: 6px 0;
}

.ra-list-item {
  width: calc(100% - 16px);
  margin: 0 8px;
  padding: 10px 12px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: inherit;
}

.ra-list-item + .ra-list-item {
  box-shadow: inset 0 1px 0 var(--ra-border);
}

.ra-list-item.is-active {
  background: var(--ra-accent);
  color: #fff;
  box-shadow: none;
}

.ra-list-item.is-active .ra-muted,
.ra-list-item.is-active .ra-list-item__title {
  color: rgba(255, 255, 255, 0.92);
}

.ra-list-item__top,
.ra-list-item__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ra-list-item__meta {
  justify-content: flex-start;
  margin-top: 6px;
}

.ra-list-item__title {
  margin-top: 4px;
  font-size: 13px;
  font-weight: 600;
}

.ra-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.ra-muted {
  font-size: 11.5px;
  color: var(--ra-text-3);
}

.ra-pager {
  flex-shrink: 0;
  padding: 8px 10px;
  border-top: 1px solid var(--ra-border);
}

.ra-split__detail {
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.ra-detail-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--ra-border);
  flex-shrink: 0;
}

.ra-detail-actions--drawer {
  padding: 10px 12px;
}

.ra-table-wrap {
  min-height: 0;
  flex: 1;
  overflow: hidden;
}

.ra-table-card {
  height: 100%;
  overflow: auto;
  padding: 8px;
}

.ra-empty {
  height: 100%;
  min-height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ra-drawer {
  height: 100%;
  display: flex;
  flex-direction: column;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.ra-drawer__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 14px 14px 8px;
}

.ra-drawer__body {
  min-height: 0;
  flex: 1;
  overflow: auto;
}

.ra-link {
  border: 0;
  background: transparent;
  color: var(--ra-accent);
  font: inherit;
  cursor: pointer;
  padding: 0;
}

.ra-copy-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  background: transparent;
  color: #636366;
  cursor: pointer;
  padding: 0;
  line-height: 1;
}
.ra-copy-btn:hover {
  color: var(--ra-accent);
}
</style>
