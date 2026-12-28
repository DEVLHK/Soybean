<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchAddCommonCode, fetchGetCommonCodeOptions } from '@/service/api/common-code';
import type { CommonCodeItem } from '@/service/api/common-code';
import {
  fetchDeleteDeliverableFile,
  fetchGetReleaseDetail,
  fetchSaveReleaseDeliverables,
  fetchUploadDeliverableFile
} from '@/service/api/release-manage';
import type { ReleaseDict } from '../shared/constants';
import DeliverableCard from './deliverable-card.vue';

defineOptions({ name: 'ReleaseDeliverablesModal' });

const props = defineProps<{ releaseId: number | null; dict: ReleaseDict }>();
const emit = defineEmits<{ (e: 'saved', id: number): void }>();
const visible = defineModel<boolean>('visible', { default: false });

type FileSlotDef = { role: Api.ReleaseManage.DeliverableFileRole; label: string; prefix: string };
type FileMap = Partial<Record<Api.ReleaseManage.DeliverableFileRole, Api.ReleaseManage.DeliverableFileRef>>;
type Row = Api.ReleaseManage.DeliverableInput & {
  key: number;
  id: number | null;
  mine: boolean;
  submitterId: string;
  submitterName: string;
  imageName: string;
  imageTag: string;
  rollbackTag: string;
  appName: string;
  versionName: string;
  versionNumber: string;
  fileMap: FileMap;
  uploadingRole: string;
};

const FILE_SLOTS: Record<string, FileSlotDef[]> = {
  db: [
    { role: 'backup', label: '备份脚本 Backup', prefix: 'Backup' },
    { role: 'update', label: '更新脚本 Update', prefix: 'Update' },
    { role: 'rollback', label: '回滚脚本 Rollback', prefix: 'Rollback' }
  ],
  nacos: [
    { role: 'main', label: '交付配置文件 Config', prefix: 'Config' },
    { role: 'rollback', label: '回滚文件 Rollback', prefix: 'Rollback' }
  ],
  report: [
    { role: 'main', label: '报表模板文件 Template', prefix: 'Template' },
    { role: 'rollback', label: '回滚文件 Rollback', prefix: 'Rollback' }
  ]
};

function fileSlotsOf(type: string): FileSlotDef[] {
  return FILE_SLOTS[type] || [];
}

function isFileDeliverable(type: string): boolean {
  return Boolean(FILE_SLOTS[type]);
}

function buildFileDeliverableId(type: string, fileMap: FileMap): string {
  return fileSlotsOf(type)
    .map(slot => {
      const f = fileMap[slot.role];
      return f ? `${slot.prefix}: ${f.originalName}` : '';
    })
    .filter(Boolean)
    .join('\n');
}

function buildFilesList(type: string, fileMap: FileMap): Api.ReleaseManage.DeliverableFileRef[] {
  const out: Api.ReleaseManage.DeliverableFileRef[] = [];
  fileSlotsOf(type).forEach(slot => {
    const f = fileMap[slot.role];
    if (f) out.push(f);
  });
  return out;
}

function filesToMap(files?: Api.ReleaseManage.DeliverableFileRef[]): FileMap {
  const map: FileMap = {};
  (files || []).forEach(f => {
    if (f && f.fileRole) map[f.fileRole] = f;
  });
  return map;
}

const message = useMessage();
const IMAGE_CODE_TYPE = 'RELESE_IMAGE';
let seq = 0;
const sessionUploadedIds = ref<Set<number>>(new Set());

function cleanupTempFile(fileId?: number | null) {
  if (!fileId || !sessionUploadedIds.value.has(fileId)) return;
  sessionUploadedIds.value.delete(fileId);
  fetchDeleteDeliverableFile(fileId).catch(() => {});
}

function cleanupAllSessionFiles() {
  const ids = Array.from(sessionUploadedIds.value);
  sessionUploadedIds.value.clear();
  ids.forEach(id => {
    fetchDeleteDeliverableFile(id).catch(() => {});
  });
}

function splitDockerId(id: string): [string, string, string] {
  const lines = (id || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (!lines.length) return ['', '', ''];
  const first = lines[0];
  const lastColon = first.lastIndexOf(':');
  const lastSlash = first.lastIndexOf('/');
  const name = lastColon > lastSlash ? first.slice(0, lastColon) : first;
  const tag = lastColon > lastSlash ? first.slice(lastColon + 1) : '';
  let rollback = '';
  for (let i = 1; i < lines.length; i += 1) {
    const m = lines[i].match(/^(?:Rollback(?:\s*Tag)?|回滚(?:\s*Tag)?)\s*[:：]\s*(.+)$/i);
    if (m) {
      const val = m[1].trim();
      rollback = name && val.startsWith(`${name}:`) ? val.slice(name.length + 1) : val;
      break;
    }
  }
  return [name, tag, rollback];
}

function joinDockerId(name: string, tag: string, rollbackTag = '') {
  const n = (name || '').trim();
  const t = (tag || '').trim();
  const rb = (rollbackTag || '').trim();
  const main = n && t ? `${n}:${t}` : n || t;
  if (!rb) return main;
  const rbFull = n && !rb.includes(':') && !rb.includes('/') ? `${n}:${rb}` : rb;
  return main ? `${main}\nRollback: ${rbFull}` : `Rollback: ${rbFull}`;
}

/** Mobile App：deliverableId 固定三行存储（与 deliverable-card.vue 的解析规则一致） */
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

/** Mobile App 下载链接校验：必填，须为有效的 http(s) 链接（不含空白、有主机名、长度 <= 2000）；合法返回空串 */
function mobileUrlError(value: string | undefined, label: string): string {
  const link = (value || '').trim();
  if (!link) return `必须填写有效的 ${label}`;
  if (link.length > 2000) return `${label}不能超过 2000 个字符`;
  if (/\s/.test(link) || !/^https?:\/\//i.test(link)) return `必须填写有效的 ${label}（须以 http:// 或 https:// 开头）`;
  try {
    const u = new URL(link);
    if (!u.hostname) return `必须填写有效的 ${label}（须以 http:// 或 https:// 开头）`;
  } catch {
    return `必须填写有效的 ${label}（须以 http:// 或 https:// 开头）`;
  }
  return '';
}

function joinMobileId(appName: string, versionName: string, versionNumber: string) {
  const a = (appName || '').trim();
  const v = (versionName || '').trim();
  const n = (versionNumber || '').trim();
  if (!a && !v && !n) return '';
  return `App Name: ${a}\nVersion Name: ${v}\nVersion Number: ${n}`;
}

const detail = ref<Api.ReleaseManage.ReleaseDetail | null>(null);
const rows = ref<Row[]>([]);
const loading = ref(false);
const saving = ref(false);
const formErr = ref('');
const imageCodes = ref<CommonCodeItem[]>([]);
const imageModalVisible = ref(false);
const imageSaving = ref(false);
const imageTargetRowKey = ref<number | null>(null);
const imageForm = ref({
  projectId: '',
  code: '',
  cnDescription: '',
  enDescription: ''
});
const APP_CODE_TYPE = 'RELEASE_APP';
const appCodes = ref<CommonCodeItem[]>([]);
const appModalVisible = ref(false);
const appSaving = ref(false);
const appTargetRowKey = ref<number | null>(null);
const appForm = ref({
  projectId: '',
  code: '',
  cnDescription: '',
  enDescription: ''
});

const currentUser = computed(() => props.dict.base.value?.currentUser || null);
const currentUserId = computed(() => (currentUser.value ? String(currentUser.value.id) : ''));
const projectId = computed(() => detail.value?.projectId || '');
const mineCount = computed(() => rows.value.filter(r => r.mine).length);
const othersCount = computed(() => rows.value.filter(r => !r.mine).length);

/** 提交人比对：后端 submitterId 为字符串，dict.base.currentUser.id 为数字，统一转字符串比较 */
function isMineSubmitter(d: Api.ReleaseManage.Deliverable, applicantId: number) {
  const sid = String(d.submitterId || applicantId || '');
  return Boolean(currentUserId.value) && sid === currentUserId.value;
}

function submitterLabel(d: Row) {
  return d.submitterName || (d.mine ? currentUser.value?.name || '' : '') || '—';
}

async function loadImageCodes() {
  const { data, error } = await fetchGetCommonCodeOptions(IMAGE_CODE_TYPE, projectId.value || undefined);
  if (!error) imageCodes.value = data;
}

async function loadAppCodes() {
  const { data, error } = await fetchGetCommonCodeOptions(APP_CODE_TYPE, projectId.value || undefined);
  if (!error) appCodes.value = data;
}

/** App Name 下拉基础选项（当前值不在字典中时由卡片自行补入） */
const appOptions = computed(() =>
  appCodes.value.map(x => ({
    label: x.cnDescription && x.cnDescription !== x.code ? `${x.code}（${x.cnDescription}）` : x.code,
    value: x.code
  }))
);

function openAppModal(rowKey?: number) {
  appTargetRowKey.value = rowKey ?? null;
  appForm.value = {
    projectId: projectId.value || '*',
    code: '',
    cnDescription: '',
    enDescription: ''
  };
  appModalVisible.value = true;
}

async function saveAppCode() {
  const code = appForm.value.code.trim();
  if (!code) {
    message.warning('请填写 App Name');
    return;
  }
  appSaving.value = true;
  const { error } = await fetchAddCommonCode({
    projectId: appForm.value.projectId || '*',
    type: APP_CODE_TYPE,
    code,
    cnDescription: appForm.value.cnDescription.trim() || code,
    enDescription: appForm.value.enDescription.trim() || code,
    sort: 0,
    status: 1
  });
  appSaving.value = false;
  if (error) return;
  message.success(`已添加 App ${code}`);
  appModalVisible.value = false;
  await loadAppCodes();
  if (appTargetRowKey.value !== null) {
    const target = rows.value.find(d => d.key === appTargetRowKey.value);
    if (target && target.mine && target.deliverableType === 'mobile') {
      target.appName = code;
      onMobilePartChange(target);
    }
  }
}

function onMobilePartChange(row: Row) {
  row.deliverableId = joinMobileId(row.appName, row.versionName, row.versionNumber);
}

/** 镜像名下拉基础选项（当前值不在字典中时由卡片自行补入） */
const imageOptions = computed(() =>
  imageCodes.value.map(x => ({
    label: x.cnDescription && x.cnDescription !== x.code ? `${x.code}（${x.cnDescription}）` : x.code,
    value: x.code
  }))
);

function openImageModal(rowKey?: number) {
  imageTargetRowKey.value = rowKey ?? null;
  imageForm.value = {
    projectId: projectId.value || '*',
    code: '',
    cnDescription: '',
    enDescription: ''
  };
  imageModalVisible.value = true;
}

async function saveImageCode() {
  const code = imageForm.value.code.trim();
  if (!code) {
    message.warning('请填写镜像名');
    return;
  }
  imageSaving.value = true;
  const { error } = await fetchAddCommonCode({
    projectId: imageForm.value.projectId || '*',
    type: IMAGE_CODE_TYPE,
    code,
    cnDescription: imageForm.value.cnDescription.trim() || code,
    enDescription: imageForm.value.enDescription.trim() || code,
    sort: 0,
    status: 1
  });
  imageSaving.value = false;
  if (error) return;
  message.success(`已添加镜像 ${code}`);
  imageModalVisible.value = false;
  await loadImageCodes();
  if (imageTargetRowKey.value !== null) {
    const target = rows.value.find(d => d.key === imageTargetRowKey.value);
    if (target && target.mine && target.deliverableType === 'docker') {
      target.imageName = code;
      onDockerPartChange(target);
    }
  }
}

function onDockerPartChange(row: Row) {
  row.deliverableId = joinDockerId(row.imageName, row.imageTag, row.rollbackTag);
}

async function onPickFile(row: Row, role: Api.ReleaseManage.DeliverableFileRole, ev: Event) {
  const input = ev.target as HTMLInputElement | null;
  const file = input?.files?.[0];
  if (input) input.value = '';
  if (!file || !row.mine) return;
  row.uploadingRole = role;
  const { data, error } = await fetchUploadDeliverableFile({
    projectId: projectId.value,
    deliverableType: row.deliverableType,
    fileRole: role,
    file
  });
  row.uploadingRole = '';
  if (error || !data) return;
  const prevId = row.fileMap[role]?.fileId;
  if (prevId && prevId !== data.fileId) cleanupTempFile(prevId);
  sessionUploadedIds.value.add(data.fileId);
  row.fileMap[role] = {
    fileId: data.fileId,
    fileRole: data.fileRole,
    originalName: data.originalName,
    fileSize: data.fileSize
  };
  row.files = buildFilesList(row.deliverableType, row.fileMap);
  row.deliverableId = buildFileDeliverableId(row.deliverableType, row.fileMap);
  message.success(`已上传：${data.originalName}`);
}

function removeUploadedFile(row: Row, role: Api.ReleaseManage.DeliverableFileRole) {
  if (!row.mine) return;
  const prevId = row.fileMap[role]?.fileId;
  Reflect.deleteProperty(row.fileMap, role);
  row.files = buildFilesList(row.deliverableType, row.fileMap);
  row.deliverableId = buildFileDeliverableId(row.deliverableType, row.fileMap);
  cleanupTempFile(prevId);
}

function toRow(d: Api.ReleaseManage.Deliverable, applicantId: number): Row {
  const [imageName, imageTag, rollbackTag] =
    d.deliverableType === 'docker' ? splitDockerId(d.deliverableId) : ['', '', ''];
  const [appName, versionName, versionNumber] =
    d.deliverableType === 'mobile' ? splitMobileId(d.deliverableId) : ['', '', ''];
  const fileMap = isFileDeliverable(d.deliverableType) ? filesToMap(d.files) : {};
  const mine = isMineSubmitter(d, applicantId);
  return {
    key: ++seq,
    id: d.id,
    mine,
    submitterId: String(d.submitterId || applicantId || ''),
    submitterName: d.submitterName || '',
    deliverableType: d.deliverableType,
    deliverableId: d.deliverableId,
    files: d.files || [],
    imageName,
    imageTag,
    rollbackTag,
    appName,
    versionName,
    versionNumber,
    iosDownloadUrl: d.deliverableType === 'mobile' ? d.iosDownloadUrl || '' : '',
    androidDownloadUrl: d.deliverableType === 'mobile' ? d.androidDownloadUrl || '' : '',
    fileMap,
    uploadingRole: '',
    changeDesc: d.changeDesc,
    sopChapter: d.sopChapter,
    bankExecutor: d.bankExecutor,
    plannedTime: d.plannedTime,
    remark: d.remark,
    relatedBugIds: [...(d.relatedBugIds || [])],
    relatedReqIds: [...(d.relatedReqIds || [])]
  };
}

watch(visible, async show => {
  if (!show) {
    cleanupAllSessionFiles();
    return;
  }
  sessionUploadedIds.value.clear();
  formErr.value = '';
  detail.value = null;
  rows.value = [];
  if (!props.releaseId) {
    visible.value = false;
    return;
  }
  loading.value = true;
  if (!props.dict.base.value) await props.dict.load();
  const { data, error } = await fetchGetReleaseDetail(props.releaseId);
  loading.value = false;
  if (error || !data) {
    visible.value = false;
    return;
  }
  if (data.status !== 'draft' && data.status !== 'rejected') {
    message.warning('只有草稿或已驳回的发版申请可以编辑交付物');
    visible.value = false;
    return;
  }
  detail.value = data;
  rows.value = data.deliverables.map(d => toRow(d, data.applicantId));
  await Promise.all([loadImageCodes(), loadAppCodes()]);
});

/** 发版单的计划日期 + 发版窗口开始时间（YYYY-MM-DD HH:mm）；窗口为空时按 00:00；无计划日期时为空 */
const releaseMinPlannedTime = computed(() => {
  const d = detail.value;
  if (!d || !d.releaseDate) return '';
  const start = (d.releaseWindow || '').match(/\d{2}:\d{2}/)?.[0] || '00:00';
  return `${d.releaseDate.slice(0, 10)} ${start}`;
});

function plannedTimeError(value: string): string {
  const t = (value || '').trim().replace('T', ' ');
  const m = t.match(/^(\d{4}-\d{2}-\d{2})(?: (\d{2}):(\d{2})(?::\d{2})?)?$/);
  if (!m) return '计划时间格式不正确';
  if (m[2] !== undefined && m[3] !== '00' && m[3] !== '30') return '计划时间的分钟只能选择 00 或 30';
  const min = releaseMinPlannedTime.value;
  if (min && `${m[1]} ${m[2] || '00'}:${m[3] || '00'}` < min) {
    return `计划时间不能早于发版单的计划日期/窗口（${min}）`;
  }
  return '';
}

function defaultPlannedTime() {
  const d = detail.value;
  if (!d) return '';
  const start = (d.releaseWindow || '').match(/\d{2}:\d{2}/)?.[0];
  return d.releaseDate && start ? `${d.releaseDate} ${start}` : '';
}

function addRow() {
  rows.value.unshift({
    key: ++seq,
    id: null,
    mine: true,
    submitterId: currentUserId.value,
    submitterName: currentUser.value?.name || '',
    deliverableType: '',
    deliverableId: '',
    files: [],
    imageName: '',
    imageTag: '',
    rollbackTag: '',
    appName: '',
    versionName: '',
    versionNumber: '',
    iosDownloadUrl: '',
    androidDownloadUrl: '',
    fileMap: {},
    uploadingRole: '',
    changeDesc: '',
    sopChapter: '',
    bankExecutor: '',
    plannedTime: defaultPlannedTime(),
    remark: '',
    relatedBugIds: [],
    relatedReqIds: []
  });
}

function changeRowType(row: Row, t: string) {
  if (!row.mine) return;
  if (row.deliverableType !== t) {
    Object.values(row.fileMap).forEach(f => cleanupTempFile(f?.fileId));
  }
  const prev = row.deliverableType;
  row.deliverableType = t;
  row.sopChapter = t ? props.dict.chapterOf(t) : '';
  if (prev === t) return;
  // 切换类型时清空与原类型相关的标识与拆分字段，避免脏数据串到其他类型
  Object.values(row.fileMap).forEach(f => cleanupTempFile(f?.fileId));
  row.fileMap = {};
  row.files = [];
  row.deliverableId = '';
  row.imageName = '';
  row.imageTag = '';
  row.rollbackTag = '';
  row.appName = '';
  row.versionName = '';
  row.versionNumber = '';
  row.iosDownloadUrl = '';
  row.androidDownloadUrl = '';
}

function removeRow(key: number) {
  const target = rows.value.find(d => d.key === key);
  if (!target || !target.mine) return;
  Object.values(target.fileMap).forEach(f => cleanupTempFile(f?.fileId));
  rows.value = rows.value.filter(d => d.key !== key);
}

function updateRowIds(row: Row, field: 'relatedBugIds' | 'relatedReqIds', value: string[]) {
  if (!row.mine) return;
  row[field] = [...value];
}

function updateRowField(
  row: Row,
  field:
    | 'deliverableId'
    | 'changeDesc'
    | 'plannedTime'
    | 'imageName'
    | 'imageTag'
    | 'rollbackTag'
    | 'appName'
    | 'versionName'
    | 'versionNumber'
    | 'iosDownloadUrl'
    | 'androidDownloadUrl',
  value: string
) {
  if (!row.mine) return;
  row[field] = value;
}

function toPayload(d: Row): Api.ReleaseManage.DeliverableSaveItem {
  const base: Api.ReleaseManage.DeliverableSaveItem = {
    id: d.id,
    deliverableType: d.deliverableType,
    deliverableId: d.deliverableId,
    files: [],
    changeDesc: d.changeDesc,
    sopChapter: d.sopChapter,
    bankExecutor: d.bankExecutor,
    plannedTime: d.plannedTime,
    remark: d.remark,
    relatedBugIds: [...(d.relatedBugIds || [])],
    relatedReqIds: [...(d.relatedReqIds || [])],
    iosDownloadUrl: d.deliverableType === 'mobile' ? (d.iosDownloadUrl || '').trim() : '',
    androidDownloadUrl: d.deliverableType === 'mobile' ? (d.androidDownloadUrl || '').trim() : ''
  };
  if (d.deliverableType === 'docker') {
    base.deliverableId = joinDockerId(d.imageName, d.imageTag, d.rollbackTag);
  } else if (d.deliverableType === 'mobile') {
    base.deliverableId = joinMobileId(d.appName, d.versionName, d.versionNumber);
  } else if (isFileDeliverable(d.deliverableType)) {
    base.files = buildFilesList(d.deliverableType, d.fileMap);
    base.deliverableId = buildFileDeliverableId(d.deliverableType, d.fileMap);
  }
  return base;
}

async function save() {
  if (!detail.value) return;
  formErr.value = '';
  const mine = rows.value.filter(d => d.mine);
  for (let idx = 0; idx < rows.value.length; idx += 1) {
    const d = rows.value[idx];
    if (!d.mine) continue;
    const prefix = `第 ${idx + 1} 条交付物`;
    if (!d.deliverableType) {
      formErr.value = `${prefix}请选择交付物类型`;
      break;
    }
    const missingFields: string[] = [];
    if (d.deliverableType === 'docker') {
      if (!d.imageName?.trim()) missingFields.push('镜像名');
      if (!d.imageTag?.trim()) missingFields.push('发版 Tag');
      if (!d.rollbackTag?.trim()) missingFields.push('回滚 Tag');
    } else if (d.deliverableType === 'mobile') {
      if (!d.appName?.trim()) missingFields.push('App Name');
      if (!d.versionName?.trim()) missingFields.push('Version Name');
      if (!d.versionNumber?.trim()) missingFields.push('Version Number');
    } else if (isFileDeliverable(d.deliverableType)) {
      if (d.uploadingRole) {
        formErr.value = `${prefix}仍有文件正在上传，请稍候`;
        break;
      }
      fileSlotsOf(d.deliverableType)
        .filter(slot => !d.fileMap[slot.role])
        .forEach(slot => missingFields.push(slot.label));
    } else if (!d.deliverableId?.trim()) {
      missingFields.push('交付物标识');
    }
    if (!d.plannedTime?.trim()) missingFields.push('计划时间');
    if (!d.changeDesc?.trim()) missingFields.push('变更说明');
    if (missingFields.length > 0) {
      formErr.value = `${prefix}缺少必填项：${missingFields.join('、')}`;
      break;
    }
    if (!(d.relatedBugIds || []).length && !(d.relatedReqIds || []).length) {
      formErr.value = `${prefix}的关联缺陷号和关联需求编号至少填写一个`;
      break;
    }
    if (d.deliverableType === 'mobile') {
      const urlErr =
        mobileUrlError(d.iosDownloadUrl, 'iOS 包下载链接') ||
        mobileUrlError(d.androidDownloadUrl, 'Android 包下载链接');
      if (urlErr) {
        formErr.value = `${prefix}（Mobile App）${urlErr}`;
        break;
      }
    }
    const timeErr = plannedTimeError(d.plannedTime);
    if (timeErr) {
      formErr.value = `${prefix}${timeErr}`;
      break;
    }
  }
  if (formErr.value) {
    message.warning(formErr.value);
    return;
  }
  saving.value = true;
  const { data, error } = await fetchSaveReleaseDeliverables({
    id: detail.value.id,
    deliverables: mine.map(toPayload)
  });
  saving.value = false;
  if (error || !data) return;
  sessionUploadedIds.value.clear();
  message.success(`${detail.value.reqNo} 的交付物已保存`);
  const id = detail.value.id;
  visible.value = false;
  emit('saved', id);
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    class="release-deliverables-modal"
    style="width: min(1000px, 94vw); max-height: 90vh; display: flex; flex-direction: column"
    :segmented="{ content: true, footer: 'soft' }"
    content-style="flex: 1; min-height: 0; overflow-y: auto; padding: 14px 18px;"
    footer-style="padding: 12px 18px;"
  >
    <template #header>
      <div class="flex-y-center gap-8px">
        <span>编辑交付物</span>
        <NTag v-if="detail" size="small" :bordered="false">{{ detail.reqNo }}</NTag>
        <NTag v-if="detail" size="small" :type="detail.status === 'rejected' ? 'error' : 'default'">
          {{ dict.label('RELEASE_STATUS', detail.status) }}
        </NTag>
        <span class="ml-auto mr-8px text-12px font-400 text-#94a3b8">
          <span class="text-#d03050">*</span>
          为必填项
        </span>
      </div>
    </template>

    <NSpin :show="loading">
      <NAlert type="info" :show-icon="false" class="mb-12px">
        多人协作：你可以新增交付物，并编辑或删除自己提交的交付物；其他人提交的交付物只能查看。保存时只更新你本人提交的交付物。
      </NAlert>
      <div class="mb-10px flex-y-center gap-10px">
        <NButton size="small" dashed type="primary" :disabled="loading || !detail" @click="addRow()">
          + 新增交付物
        </NButton>
        <span class="text-12px text-#94a3b8">
          共 {{ rows.length }} 条 · 本人 {{ mineCount }} 条 · 他人 {{ othersCount }} 条
        </span>
      </div>

      <div v-if="rows.length" class="d-list">
        <template v-for="(d, i) in rows" :key="d.key">
          <!-- 本人提交：可编辑 -->
          <DeliverableCard
            v-if="d.mine"
            :item="d"
            :index="i"
            :dict="dict"
            :submitter-text="`提交人：${submitterLabel(d)}（本人）`"
            :image-options="imageOptions"
            :app-options="appOptions"
            :min-planned-time="releaseMinPlannedTime"
            @remove="removeRow(d.key)"
            @change-type="(v: string) => changeRowType(d, v)"
            @quick-add-image="openImageModal(d.key)"
            @docker-change="onDockerPartChange(d)"
            @quick-add-app="openAppModal(d.key)"
            @mobile-change="onMobilePartChange(d)"
            @pick-file="(role, e) => onPickFile(d, role, e)"
            @remove-file="role => removeUploadedFile(d, role)"
            @update-field="(field, v) => updateRowField(d, field, v)"
            @update-ids="(field, v) => updateRowIds(d, field, v)"
          />
          <!-- 他人提交：只读，结构与新增/编辑卡片完全一致 -->
          <DeliverableCard
            v-else
            :item="d"
            :index="i"
            :dict="dict"
            readonly
            :submitter-text="`提交人：${submitterLabel(d)}`"
            readonly-label="他人提交 · 只读"
            :image-options="imageOptions"
            :app-options="appOptions"
            :min-planned-time="releaseMinPlannedTime"
          />
        </template>
      </div>
      <div v-else-if="!loading" class="text-13px text-#94a3b8">还没有交付物明细，点击上方「+ 新增交付物」添加</div>

      <NAlert v-if="formErr" type="error" :show-icon="false" class="mt-12px">{{ formErr }}</NAlert>
    </NSpin>

    <template #footer>
      <div class="flex-y-center gap-8px">
        <span class="text-12px text-#64748b">保存后将按全单交付物自动汇总交付类型与 SOP 章节</span>
        <div class="flex-1" />
        <NButton @click="visible = false">取消</NButton>
        <NButton type="primary" :loading="saving" :disabled="loading || !detail" @click="save">保存交付物</NButton>
      </div>
    </template>
  </NModal>

  <NModal
    v-model:show="imageModalVisible"
    preset="card"
    title="快捷添加镜像下拉项"
    style="width: min(460px, 92vw)"
    :segmented="{ content: true, footer: 'soft' }"
  >
    <NForm label-placement="top" size="small" :show-feedback="false" class="flex-col gap-12px">
      <div class="grid-2">
        <NFormItem label="字典类型 Type">
          <NInput :value="IMAGE_CODE_TYPE" disabled />
        </NFormItem>
        <NFormItem label="归属范围">
          <NSelect
            v-model:value="imageForm.projectId"
            :options="[
              ...(projectId ? [{ label: `当前项目（${projectId}）`, value: projectId }] : []),
              { label: '全局共享（*）', value: '*' }
            ]"
          />
        </NFormItem>
      </div>
      <NFormItem label="镜像名 Code" required>
        <NInput
          v-model:value="imageForm.code"
          maxlength="128"
          placeholder="如 hsg-core-bank"
          @keyup.enter="saveImageCode"
        />
      </NFormItem>
      <NFormItem label="中文说明（可选）">
        <NInput v-model:value="imageForm.cnDescription" maxlength="255" placeholder="留空则默认同镜像名" />
      </NFormItem>
      <NFormItem label="英文说明（可选）">
        <NInput v-model:value="imageForm.enDescription" maxlength="255" placeholder="留空则默认同镜像名" />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="flex justify-end gap-8px">
        <NButton size="small" @click="imageModalVisible = false">取消</NButton>
        <NButton size="small" type="primary" :loading="imageSaving" @click="saveImageCode">保存并刷新下拉</NButton>
      </div>
    </template>
  </NModal>

  <NModal
    v-model:show="appModalVisible"
    preset="card"
    title="快捷添加 App 下拉项"
    style="width: min(460px, 92vw)"
    :segmented="{ content: true, footer: 'soft' }"
  >
    <NForm label-placement="top" size="small" :show-feedback="false" class="flex-col gap-12px">
      <div class="grid-2">
        <NFormItem label="字典类型 Type">
          <NInput :value="APP_CODE_TYPE" disabled />
        </NFormItem>
        <NFormItem label="归属范围">
          <NSelect
            v-model:value="appForm.projectId"
            :options="[
              ...(projectId ? [{ label: `当前项目（${projectId}）`, value: projectId }] : []),
              { label: '全局共享（*）', value: '*' }
            ]"
          />
        </NFormItem>
      </div>
      <NFormItem label="App Name Code" required>
        <NInput
          v-model:value="appForm.code"
          maxlength="128"
          placeholder="如 hsg-mobile-bank"
          @keyup.enter="saveAppCode"
        />
      </NFormItem>
      <NFormItem label="中文说明（可选）">
        <NInput v-model:value="appForm.cnDescription" maxlength="255" placeholder="留空则默认同 App Name" />
      </NFormItem>
      <NFormItem label="英文说明（可选）">
        <NInput v-model:value="appForm.enDescription" maxlength="255" placeholder="留空则默认同 App Name" />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="flex justify-end gap-8px">
        <NButton size="small" @click="appModalVisible = false">取消</NButton>
        <NButton size="small" type="primary" :loading="appSaving" @click="saveAppCode">保存并刷新下拉</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.grid-2,
.grid-3,
.grid-4 {
  display: grid;
  gap: 12px 16px;
}
.grid-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.grid-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.grid-4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.pick-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 6px;
  cursor: pointer;
  user-select: none;
}
.pick-card--on {
  border-color: #646cff;
  background: rgba(100, 108, 255, 0.08);
}
.auto-type-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 8px 12px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.05);
}
.switch-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 6px;
}
.d-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.d-card {
  padding: 10px 12px 12px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  border-radius: 8px;
  background: rgba(148, 163, 184, 0.04);
  transition: border-color 0.15s ease;
}
.d-card:hover {
  border-color: rgba(100, 108, 255, 0.45);
}
.d-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px dashed rgba(148, 163, 184, 0.25);
}
.d-idx {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 22px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #646cff;
  background: rgba(100, 108, 255, 0.12);
}
.d-sop {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  color: #64748b;
  background: rgba(148, 163, 184, 0.14);
}
.d-card-meta {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}
.d-card-docker-row {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}
.d-card-meta--file {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.d-card-files {
  display: grid;
  gap: 10px;
}
.d-card-files--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.d-card-files--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.d-file-drop {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 32px;
  padding: 0 10px;
  border: 1px dashed #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  font-size: 12px;
  color: #475569;
  cursor: pointer;
  transition:
    border-color 0.15s,
    color 0.15s,
    background-color 0.15s;
}
.d-file-drop:hover {
  border-color: #2080f0;
  color: #2080f0;
  background: #f0f7ff;
}
.d-file-drop.is-loading {
  opacity: 0.65;
  cursor: wait;
}
.d-file-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 32px;
  padding: 4px 8px;
  border: 1px solid #d9e6ff;
  border-radius: 6px;
  background: #f5f9ff;
}
.d-file-info {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}
.d-file-name {
  font-size: 12px;
  color: #1e293b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.d-file-size {
  font-size: 11px;
  color: #64748b;
  flex-shrink: 0;
}
.d-file-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.d-file-reupload {
  font-size: 12px;
  color: #2080f0;
  cursor: pointer;
}
.d-file-reupload:hover {
  text-decoration: underline;
}
.d-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.d-label {
  font-size: 12px;
  line-height: 1.2;
  color: #64748b;
}
@media (max-width: 760px) {
  .grid-2,
  .grid-3,
  .grid-4,
  .d-card-meta,
  .d-card-docker-row,
  .d-card-files--2,
  .d-card-files--3 {
    grid-template-columns: minmax(0, 1fr);
  }
}

.d-card--readonly {
  border-style: dashed;
  background: rgba(148, 163, 184, 0.09);
}
.d-card--readonly:hover {
  border-color: rgba(148, 163, 184, 0.5);
}
.d-idx--muted {
  color: #64748b;
  background: rgba(148, 163, 184, 0.18);
}
.d-submitter {
  font-size: 12px;
  color: #64748b;
}
.ro-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}
.ro-span {
  grid-column: 1 / -1;
}
.ro-value {
  font-size: 13px;
  color: #1e293b;
  line-height: 1.5;
}
@media (max-width: 760px) {
  .ro-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
