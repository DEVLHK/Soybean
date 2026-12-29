<script setup lang="ts">
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NPopconfirm, NSpace, NTag, NTooltip, useMessage } from 'naive-ui';
import type { ButtonProps, DataTableColumns, PaginationProps } from 'naive-ui';
import {
  fetchCancelRelease,
  fetchDeleteRelease,
  fetchDownloadReleasePackage,
  fetchGetReleaseList,
  fetchRejectRelease,
  fetchStartRelease
} from '@/service/api/release-manage';
import { useProjectContextStore } from '@/store/modules/project-context';
import { useAuth } from '@/hooks/business/auth';
import { RELEASE_PERMS, STATUS_TAG, useReleaseDict } from './shared/constants';
import { lastReleaseRejection } from './shared/rejection';
import ReleaseDeliverablesModal from './modules/release-deliverables-modal.vue';
import ReleaseDetailModal from './modules/release-detail-modal.vue';
import ReleaseFormModal from './modules/release-form-modal.vue';
import type { ReleaseFormMode } from './modules/release-form-modal.vue';

defineOptions({ name: 'ReleaseApplyPage' });

type Row = Api.ReleaseManage.ReleaseRecord;
type DetailTab = 'info' | 'flow' | 'mail';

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

const filters = reactive({
  status: null as string | null,
  targetEnv: null as string | null,
  deliverableType: null as string | null,
  keyword: ''
});
const rows = ref<Row[]>([]);
const summary = ref<Record<string, number>>({});
const loading = ref(false);
const pagination = reactive<PaginationProps>({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: info => `共 ${info.itemCount ?? 0} 条`,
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

const statCards = computed(() => [
  { code: '', label: '全部', count: summary.value.all || 0 },
  ...dict.items('RELEASE_STATUS').map(s => ({ code: s.code, label: s.label, count: summary.value[s.code] || 0 }))
]);

let loadSeq = 0;

async function loadList() {
  const seq = ++loadSeq;
  const projectId = projectContext.activeProjectId;
  if (!projectId) {
    rows.value = [];
    summary.value = {};
    pagination.itemCount = 0;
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
}

function search() {
  pagination.page = 1;
  loadList();
}

function reset() {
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

const formVisible = ref(false);
const formMode = ref<ReleaseFormMode>('create');
const editId = ref<number | null>(null);
const deliverablesVisible = ref(false);
const deliverablesId = ref<number | null>(null);
const detailVisible = ref(false);
const detailId = ref<number | null>(null);
const detailTab = ref<DetailTab>('info');

function openForm(id: number | null = null, mode?: ReleaseFormMode) {
  if (!id && !projectContext.activeProjectId) {
    message.warning('请先在顶部栏选择当前项目');
    return;
  }
  editId.value = id;
  formMode.value = mode || (id ? 'editBasic' : 'create');
  detailVisible.value = false;
  deliverablesVisible.value = false;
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
  detailId.value = id;
  detailTab.value = tab;
  detailVisible.value = true;
}

function onSaved(id: number, submitted: boolean) {
  loadList();
  if (submitted) openDetail(id, 'flow');
}

/** 保存下载的二进制文件；后端业务错误以 JSON 信封返回时解析并提示 */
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

const pkgDownloadingId = ref<number | null>(null);

/** 下载发版资源包：{发版单号}.zip（发版 Excel + Resources/编号.Backup|Release|Rollback） */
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

function loadingLinkBtn(text: string, isLoading: boolean, onClick: () => void) {
  return h(
    NButton,
    { text: true, type: 'primary', size: 'small', loading: isLoading, onClick },
    { default: () => text }
  );
}

/** 开始发版：已通过 -> 发版中 */
async function startRelease(id: number) {
  const { error } = await fetchStartRelease(id);
  if (error) return;
  message.success('已开始发版，发版单状态更新为发版中');
  loadList();
}

/** 发版驳回 / 取消发版原因弹窗 */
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
    message.warning('请填写驳回原因');
    return;
  }
  reasonSubmitting.value = true;
  try {
    const { error } =
      reasonAction.value === 'reject'
        ? await fetchRejectRelease({ id: target.id, reason })
        : await fetchCancelRelease({ id: target.id, reason });
    if (error) return;
    message.success(reasonAction.value === 'reject' ? '已驳回，发版单已退回未提交' : '发版单已取消');
    reasonVisible.value = false;
    loadList();
  } finally {
    reasonSubmitting.value = false;
  }
}

async function deleteRow(id: number) {
  const { error } = await fetchDeleteRelease(id);
  if (error) return;
  message.success('发版申请已删除');
  loadList();
}

/** 交付类型列：单元格内严格单行，只展示第 1 个标签（过长省略）+ 超出数量 +N，悬停浮窗展示全部 */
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
        { size: 'small', bordered: false, type: 'info', class: 'min-w-0 max-w-full overflow-hidden' },
        { default: () => h('span', { class: 'block truncate max-w-110px' }, labels[0]) }
      ),
      rest > 0 ? h(NTag, { size: 'small', bordered: false, class: 'shrink-0' }, { default: () => `+${rest}` }) : null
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
  if (r.status === 'draft') return '未提交';
  if (r.status === 'reviewing' && r.currentNodeName) {
    const who = (r.currentNodeApprovers || []).join('、');
    return who ? `${r.currentNodeName}（${who}）` : r.currentNodeName;
  }
  if (r.status === 'rejected' && r.currentNodeName) return `驳回于 ${r.currentNodeName}`;
  return '—';
}

type BtnType = NonNullable<ButtonProps['type']>;

function linkBtn(text: string, onClick: () => void, type: BtnType = 'primary') {
  return h(NButton, { text: true, type, size: 'small', onClick }, { default: () => text });
}

function confirmBtn(text: string, tip: string, onOk: () => void, type: BtnType = 'primary') {
  return h(
    NPopconfirm,
    { onPositiveClick: onOk },
    { trigger: () => h(NButton, { text: true, type, size: 'small' }, { default: () => text }), default: () => tip }
  );
}

const columns = computed<DataTableColumns<Row>>(() => [
  { title: '发版单号', key: 'reqNo', width: 260, fixed: 'left', render: r => linkBtn(r.reqNo, () => openDetail(r.id)) },
  { title: '项目', key: 'projectId', width: 110, ellipsis: { tooltip: true } },
  {
    title: '计划日期 / 窗口',
    key: 'releaseDate',
    width: 140,
    render: r =>
      h('div', [h('div', r.releaseDate || '—'), h('div', { class: 'text-12px text-#94a3b8' }, r.releaseWindow)])
  },
  { title: '目标环境', key: 'targetEnv', width: 120, render: r => dict.label('RELEASE_ENV', r.targetEnv) },
  {
    title: '交付类型',
    key: 'deliverableTypes',
    width: 200,
    render: r => renderDeliverableTypes(r.deliverableTypes)
  },
  { title: 'SOP 章节', key: 'sopChapters', width: 150, ellipsis: { tooltip: true } },
  { title: '关联需求 / 缺陷', key: 'refIds', width: 140, ellipsis: { tooltip: true }, render: r => r.refIds || '—' },
  { title: '申请人', key: 'applicantName', width: 100, ellipsis: { tooltip: true } },
  {
    title: '当前节点',
    key: 'currentNodeName',
    width: 170,
    ellipsis: { tooltip: true },
    render: r => {
      const text = nodeText(r);
      if (r.status !== 'draft') return text;
      let tip = '';
      if (r.currentNodeName) {
        // 草稿仍记录了节点名称时，该节点是最近一轮审批的驳回节点
        tip = ['上次审批驳回于 ', r.currentNodeName].join('');
      } else {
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
            h('div', { style: { maxWidth: 'min(360px, 80vw)', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' } }, tip)
        }
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: r => h(NTag, { size: 'small', type: STATUS_TAG[r.status] }, () => dict.label('RELEASE_STATUS', r.status))
  },
  {
    title: '操作',
    key: 'actions',
    width: 420,
    fixed: 'right',
    render: r => {
      // 审批中的发版单：详情按钮改名为「审批」，仍打开同一个详情/审批弹窗
      const btns = [linkBtn(r.status === 'reviewing' ? '审批' : '详情', () => openDetail(r.id))];
      if (r.status === 'draft' || r.status === 'rejected') {
        if (canEdit.value) {
          btns.push(linkBtn(r.status === 'rejected' ? '修改' : '编辑', () => openForm(r.id, 'editBasic')));
        }
        if (canDeliverable.value) {
          btns.push(linkBtn('编辑交付物', () => openDeliverables(r.id)));
        }
        if (canSubmit.value) {
          btns.push(linkBtn('提交审批', () => openSubmitReview(r.id)));
        }
      }
      if (canDelete.value && (r.status === 'draft' || r.status === 'rejected')) {
        btns.push(confirmBtn('删除', '确认删除该发版申请？删除后不可恢复', () => deleteRow(r.id), 'error'));
      }
      if (r.status === 'approved' && canDownloadPkg.value) {
        btns.push(loadingLinkBtn('下载发版资源包', pkgDownloadingId.value === r.id, () => downloadPackage(r)));
      }
      if (['approved', 'releasing', 'released'].includes(r.status) && canMailTemplate.value) {
        btns.push(linkBtn('邮件模板', () => openDetail(r.id, 'mail')));
      }
      if (r.status === 'approved' && canStartRelease.value) {
        btns.push(confirmBtn('开始发版', '确认开始发版？状态将更新为发版中', () => startRelease(r.id), 'warning'));
      }
      if (r.status === 'approved' || r.status === 'releasing') {
        if (canRejectRelease.value) {
          btns.push(linkBtn('驳回', () => openReason(r, 'reject'), 'error'));
        }
        if (canCancel.value) {
          btns.push(linkBtn('取消', () => openReason(r, 'cancel'), 'error'));
        }
      }
      return h(NSpace, { size: 10, wrap: true }, () => btns);
    }
  }
]);

watch(
  () => projectContext.activeProjectId,
  () => {
    search();
  }
);

onMounted(() => {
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
    openDetail(qid);
    router.replace({ query: {} });
  }
});
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-12px overflow-auto">
    <div class="grid grid-cols-3 gap-12px lg:grid-cols-8">
      <NCard
        v-for="c in statCards"
        :key="c.code"
        :bordered="false"
        size="small"
        class="card-wrapper stat-card"
        :class="{ 'stat-card--active': (filters.status || '') === c.code }"
        @click="pickStatus(c.code)"
      >
        <div class="text-13px text-#64748b">{{ c.label }}</div>
        <div class="mt-4px text-22px font-600">{{ c.count }}</div>
      </NCard>
    </div>

    <NCard :bordered="false" size="small" class="card-wrapper">
      <div class="flex flex-wrap items-end gap-12px">
        <div class="filter-item">
          <span>状态</span>
          <NSelect
            v-model:value="filters.status"
            :options="dict.options('RELEASE_STATUS')"
            clearable
            placeholder="全部状态"
            class="w-120px"
            @update:value="search"
          />
        </div>
        <div class="filter-item">
          <span>目标环境</span>
          <NSelect
            v-model:value="filters.targetEnv"
            :options="dict.options('RELEASE_ENV')"
            clearable
            placeholder="全部环境"
            class="w-150px"
            @update:value="search"
          />
        </div>
        <div class="filter-item">
          <span>交付类型</span>
          <NSelect
            v-model:value="filters.deliverableType"
            :options="dict.options('RELEASE_DELIVERABLE_TYPE')"
            clearable
            placeholder="全部类型"
            class="w-180px"
            @update:value="search"
          />
        </div>
        <div class="filter-item">
          <span>关键字</span>
          <NInput
            v-model:value="filters.keyword"
            clearable
            placeholder="单号 / 需求缺陷编号"
            class="w-220px"
            @keyup.enter="search"
            @clear="search"
          />
        </div>
        <NButton type="primary" ghost @click="search">查询</NButton>
        <NButton @click="reset">重置</NButton>
        <div class="flex-1" />
        <NButton v-if="canCreate" type="primary" @click="openForm()">+ 新建发版申请</NButton>
      </div>
    </NCard>

    <NCard :bordered="false" size="small" class="card-wrapper">
      <NDataTable
        remote
        :columns="columns"
        :data="rows"
        :loading="loading"
        :pagination="pagination"
        :row-key="(r: Row) => r.id"
        :scroll-x="1920"
        size="small"
      />
    </NCard>

    <NModal
      v-model:show="reasonVisible"
      preset="card"
      :title="reasonAction === 'reject' ? '发版驳回' : '取消发版'"
      style="width: min(520px, 92vw)"
      :mask-closable="false"
    >
      <div v-if="reasonTarget" class="mb-8px text-13px text-#64748b">
        发版单号：{{ reasonTarget.reqNo }}
        <template v-if="reasonAction === 'reject'">，驳回后发版单状态变为未提交，可修改并重新提交审批。</template>
        <template v-else>，取消后状态变为已取消。</template>
      </div>
      <NInput
        v-model:value="reasonText"
        type="textarea"
        :rows="3"
        :maxlength="500"
        show-count
        :placeholder="reasonAction === 'reject' ? '请填写驳回原因（必填）' : '请填写取消原因（选填）'"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="reasonVisible = false">关闭</NButton>
          <NButton type="error" :loading="reasonSubmitting" @click="submitReason">
            {{ reasonAction === 'reject' ? '确认驳回' : '确认取消' }}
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
  </div>
</template>

<style scoped>
.stat-card {
  cursor: pointer;
}
.stat-card--active {
  box-shadow: inset 0 0 0 1px #646cff;
  color: #646cff;
}
.filter-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #64748b;
}
</style>
