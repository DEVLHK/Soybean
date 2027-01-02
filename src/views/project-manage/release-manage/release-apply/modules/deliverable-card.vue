<script setup lang="ts">
import { computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchDownloadDeliverableFile } from '@/service/api/release-manage';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { RELEASE_PERMS } from '../shared/constants';
import type { ReleaseDict } from '../shared/constants';
import { DB_FIELDS, NACOS_GROUP_FIELD, OPTION_FIELDS, nacosGroupDisplay } from '../shared/db-info';
import type { OptionFieldKey } from '../shared/db-info';
import { buildKmsInfo, kmsEnvOf } from '../shared/kms';
import type { KmsForm, KmsState } from '../shared/kms';
import DeliverableFilePreviewModal from './deliverable-file-preview-modal.vue';
import KmsInfoPanel from './kms-info-panel.vue';

defineOptions({ name: 'DeliverableCard' });

/**
 * 交付物卡片：新增 / 编辑与只读共用同一套结构、栅格与控件。
 * readonly=true 时所有输入控件 disabled，隐藏「复制」「删除」「+ 快捷添加镜像」「重传」「移除」和上传入口；
 * 附件保留文件名与下载，未上传的槽位显示「未上传」。
 */
export type DeliverableCardItem = {
  deliverableType: string;
  deliverableId: string;
  files?: Api.ReleaseManage.DeliverableFileRef[];
  changeDesc: string;
  sopChapter: string;
  plannedTime: string;
  imageName?: string;
  imageTag?: string;
  rollbackTag?: string;
  appName?: string;
  versionName?: string;
  versionNumber?: string;
  iosDownloadUrl?: string;
  androidDownloadUrl?: string;
  /** DB Script 专用：数据库信息 */
  dbInfo?: Api.ReleaseManage.DbInfo | null;
  nacosGroup?: string | null;
  /** KMS Secret 专用：K8s Namespace */
  k8sNamespace?: string;
  /** KMS Secret 专用：后端按发版单当前环境生成的信息（详情数据） */
  kmsInfo?: Api.ReleaseManage.KmsInfo | null;
  /** KMS Secret 专用：编辑中的字段；只读预览行没有，按 kmsInfo 展示 */
  kms?: KmsForm;
  /** KMS Secret 专用：是否已打开「手动修改」 */
  kmsEdit?: boolean;
  fileMap?: Partial<Record<Api.ReleaseManage.DeliverableFileRole, Api.ReleaseManage.DeliverableFileRef>>;
  uploadingRole?: string;
  relatedBugIds?: string[];
  relatedReqIds?: string[];
};

type RelatedIdsField = 'relatedBugIds' | 'relatedReqIds';

const ID_SPLIT_RE = /[,，;；、\s]+/;

/** 多值编号清洗：拆分逗号/中文逗号/分号/顿号/空格/换行，去空白、去空串、按顺序去重 */
function normalizeRelatedIds(values: unknown): string[] {
  const raw = Array.isArray(values) ? values : values === null || values === undefined ? [] : [values];
  const out: string[] = [];
  raw.forEach(part => {
    String(part ?? '')
      .split(ID_SPLIT_RE)
      .map(s => s.trim())
      .filter(Boolean)
      .forEach(s => {
        if (!out.includes(s)) out.push(s);
      });
  });
  return out;
}

type FileSlotDef = { role: Api.ReleaseManage.DeliverableFileRole; label: string; prefix: string; optional?: boolean };
type FileMap = Partial<Record<Api.ReleaseManage.DeliverableFileRole, Api.ReleaseManage.DeliverableFileRef>>;

const props = withDefaults(
  defineProps<{
    item: DeliverableCardItem;
    index: number;
    dict: ReleaseDict;
    readonly?: boolean;
    submitterText?: string;
    readonlyLabel?: string;
    imageOptions?: { label: string; value: string }[];
    appOptions?: { label: string; value: string }[];
    /** KMS Secret：发版单的目标环境 */
    targetEnv?: string;
    /** KMS Secret：按环境的 KMS 映射 */
    kmsConfig?: Api.ReleaseManage.KmsConfig | null;
    namespaceOptions?: { label: string; value: string }[];
    canAddNamespace?: boolean;
    canCopy?: boolean;
    copyDisabled?: boolean;
    kmsDuplicated?: boolean;
    dbOptions?: Api.ReleaseManage.DbOptionMap;
    scriptTypeOptions?: Api.ReleaseManage.DbOption[];
    dbAddPermissions?: Record<OptionFieldKey, boolean>;
    /** 删除本人交付物 */
    canDelete?: boolean;
    /** 快捷添加镜像 */
    canAddImage?: boolean;
    /** 快捷添加 App */
    canAddApp?: boolean;
    /** 附件的下载 / 重传 / 移除按钮 */
    filePermissions?: { download: boolean; reupload: boolean; remove: boolean };
  }>(),
  {
    readonly: false,
    submitterText: '',
    readonlyLabel: '只读',
    imageOptions: () => [],
    appOptions: () => [],
    targetEnv: '',
    kmsConfig: null,
    namespaceOptions: () => [],
    canAddNamespace: false,
    canCopy: false,
    copyDisabled: false,
    kmsDuplicated: false,
    dbOptions: () => ({ dbIp: [], dbName: [], schemaName: [], execUser: [], nacosGroup: [] }),
    scriptTypeOptions: () => [],
    dbAddPermissions: () => ({ dbIp: false, dbName: false, schemaName: false, execUser: false, nacosGroup: false }),
    canDelete: true,
    canAddImage: true,
    canAddApp: true,
    filePermissions: () => ({ download: true, reupload: true, remove: true })
  }
);

const emit = defineEmits<{
  (e: 'remove'): void;
  (e: 'copy'): void;
  (e: 'changeType', value: string): void;
  (e: 'quickAddImage'): void;
  (e: 'dockerChange'): void;
  (e: 'quickAddApp'): void;
  (e: 'mobileChange'): void;
  (e: 'quickAddNamespace'): void;
  (e: 'kmsChange', patch: Partial<KmsState>): void;
  (e: 'kmsToggleEdit', value: boolean): void;
  (e: 'pickFile', role: Api.ReleaseManage.DeliverableFileRole, ev: Event): void;
  (e: 'removeFile', role: Api.ReleaseManage.DeliverableFileRole): void;
  (e: 'dbChange', field: OptionFieldKey, value: string): void;
  (e: 'scriptTypeChange', value: string): void;
  (e: 'dbAdd', field: OptionFieldKey): void;
  (
    e: 'updateField',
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
  ): void;
  (e: 'updateIds', field: RelatedIdsField, value: string[]): void;
}>();

const message = useMessage();
const { hasAuth } = useAuth();
const canPreviewFile = computed(() => hasAuth(RELEASE_PERMS.PREVIEW_DELIVERABLE_FILE));
const previewVisible = ref(false);
const previewFile = ref<Api.ReleaseManage.DeliverableFileRef | null>(null);

function openFilePreview(f: Api.ReleaseManage.DeliverableFileRef) {
  if (!canPreviewFile.value) return;
  previewFile.value = f;
  previewVisible.value = true;
}
/** 目标环境没有预设 KMS 信息，需要手动填写 */
const kmsManual = computed(() => Boolean(props.kmsConfig && !kmsEnvOf(props.kmsConfig.envs, props.targetEnv)));
const kmsValue = computed<KmsState>(() => {
  const { item } = props;
  if (item.kms) return { ...item.kms, namespace: item.k8sNamespace || '', fileName: item.deliverableId };
  return buildKmsInfo(props.kmsConfig, props.targetEnv, item.k8sNamespace, item.kmsInfo, item.deliverableId);
});
const kmsEditable = computed(() => {
  const { item } = props;
  if (item.kms) return Boolean(item.kmsEdit);
  const info = buildKmsInfo(props.kmsConfig, props.targetEnv, item.k8sNamespace, item.kmsInfo, item.deliverableId);
  return Boolean(info.customized);
});
const T = 'RELEASE_DELIVERABLE_TYPE';

const FILE_SLOTS: Record<string, FileSlotDef[]> = {
  db: [
    { role: 'update', label: '发版脚本 Release', prefix: 'Release' },
    { role: 'rollback', label: '回滚脚本 Rollback', prefix: 'Rollback' },
    { role: 'backup', label: '备份脚本 Backup', prefix: 'Backup', optional: true }
  ],
  nacos: [
    { role: 'main', label: '交付配置文件 Config', prefix: 'Config' },
    { role: 'rollback', label: '回滚文件 Rollback', prefix: 'Rollback' }
  ],
  report: [
    { role: 'main', label: '报表模板文件 Template', prefix: 'Template' },
    { role: 'rollback', label: '回滚文件 Rollback', prefix: 'Rollback' }
  ],
  k8s: [{ role: 'main', label: 'K8S 文件', prefix: 'K8S File' }]
};

function fileSlotsOf(type: string): FileSlotDef[] {
  const slots = FILE_SLOTS[type] || [];
  if (type !== 'db') return slots;
  const ddl = (props.item.dbInfo?.scriptType || 'DML').trim().toUpperCase() === 'DDL';
  if (!ddl) return slots;
  return slots.map(slot => (slot.role === 'rollback' ? { ...slot, optional: true } : slot));
}

function isFileDeliverable(type: string): boolean {
  return Boolean(FILE_SLOTS[type]);
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function filesToMap(files?: Api.ReleaseManage.DeliverableFileRef[]): FileMap {
  const map: FileMap = {};
  (files || []).forEach(f => {
    if (f && f.fileRole) map[f.fileRole] = f;
  });
  return map;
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

/**
 * Mobile App 交付物：deliverableId 按固定三行存储
 *   App Name: <appName>
 *   Version Name: <versionName>
 *   Version Number: <versionNumber>
 * 历史数据若为无标签的自由文本，整体视为 App Name。
 */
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

const appStore = useAppStore();

const deleteConfirmText = computed(() => {
  const type = props.item.deliverableType
    ? props.dict.label('RELEASE_DELIVERABLE_TYPE', props.item.deliverableType) || props.item.deliverableType
    : '未选择类型';
  return `确认删除第 ${props.index + 1} 条交付物（${type}）？`;
});

function confirmRemove() {
  if (!props.readonly) emit('remove');
}

const scriptTypeSelectOptions = computed(() => {
  const english = appStore.locale === 'en-US';
  const list = (props.scriptTypeOptions || []).map(o => {
    const desc = (english ? o.enDescription || o.cnDescription : o.cnDescription || o.enDescription) || '';
    return { value: o.value, label: desc && desc !== o.value ? `${o.value}（${desc}）` : o.value };
  });
  const current = props.item.dbInfo?.scriptType?.trim() || '';
  if (current && !list.some(o => o.value === current)) {
    list.unshift({ value: current, label: current });
  }
  return list;
});

const scriptTypeSegments = computed(() => {
  const source = scriptTypeSelectOptions.value.length
    ? [...scriptTypeSelectOptions.value]
    : [
        { value: 'DML', label: 'DML' },
        { value: 'DDL', label: 'DDL' }
      ];
  return source.sort((a, b) => {
    if (a.value === 'DML') return -1;
    if (b.value === 'DML') return 1;
    return 0;
  });
});

const optionCardFields = computed<typeof OPTION_FIELDS>(() => {
  if (props.item.deliverableType === 'db') return DB_FIELDS;
  if (props.item.deliverableType === 'nacos') return [NACOS_GROUP_FIELD];
  return [];
});

function optionCurrent(key: OptionFieldKey): string {
  if (key === 'nacosGroup') return props.item.nacosGroup?.trim() || '';
  return props.item.dbInfo?.[key]?.trim() || '';
}

const CHINESE_RE =
  /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65]/;
const changeDescHasChinese = computed(() => CHINESE_RE.test(props.item.changeDesc || ''));
const changeDescChineseWarned = ref(false);
const showChangeDescChineseHint = computed(() => changeDescChineseWarned.value || changeDescHasChinese.value);

function stripChinese(value: string) {
  return value.replace(new RegExp(CHINESE_RE.source, 'g'), '');
}

function onChangeDesc(value: string) {
  const text = value || '';
  changeDescChineseWarned.value = CHINESE_RE.test(text);
  emit('updateField', 'changeDesc', stripChinese(text));
}

function dbSelectOptions(key: OptionFieldKey): { label: string; value: string }[] {
  const english = appStore.locale === 'en-US';
  const list = (props.dbOptions[key] || []).map(o => {
    const desc = (english ? o.enDescription || o.cnDescription : o.cnDescription || o.enDescription) || '';
    return { value: o.value, label: desc ? `${o.value}（${desc}）` : o.value };
  });
  const current = optionCurrent(key);
  if (current && !list.some(o => o.value === current)) {
    list.unshift({ value: current, label: english ? `${current} (saved value)` : `${current}（已保存的值）` });
  }
  return list;
}

function filterDbOption(key: OptionFieldKey, pattern: string, option: { value?: unknown }): boolean {
  const query = pattern.trim().toLowerCase();
  if (
    !query ||
    String(option.value || '')
      .toLowerCase()
      .includes(query)
  )
    return true;
  const o = (props.dbOptions[key] || []).find(x => x.value === option.value);
  return Boolean(o && [o.cnDescription, o.enDescription].some(v => (v || '').toLowerCase().includes(query)));
}

function selectDbPlaceholder(key: OptionFieldKey): string {
  const f = OPTION_FIELDS.find(x => x.key === key)!;
  return `请选择${f.label}，可搜索`;
}

function addDbLabel(key: OptionFieldKey): string {
  const f = OPTION_FIELDS.find(x => x.key === key)!;
  return `添加${f.label}`;
}

function idPlaceholder(t: string) {
  const map: Record<string, string> = {
    docker: '镜像名:tag',
    db: '脚本文件名',
    nacos: 'namespace / dataId',
    jgp: '调度图名称 / 版本',
    report: '报表模板名称',
    k8s: 'https://gitlab.example.com/group/project/-/releases'
  };
  return map[t] || '交付物标识';
}

async function downloadUploadedFile(f: Api.ReleaseManage.DeliverableFileRef) {
  const { data, error } = await fetchDownloadDeliverableFile(f.fileId);
  if (error || !data) return;
  if (data.type && data.type.includes('application/json')) {
    try {
      const parsed = JSON.parse(await data.text());
      message.error(parsed.msg || '下载失败');
    } catch {
      message.error('下载失败');
    }
    return;
  }
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = f.originalName;
  a.click();
  URL.revokeObjectURL(url);
}

/** 编辑行自带 fileMap；只读预览行只有 files，按 fileRole 映射到各槽位 */
function fileMapOf(item: DeliverableCardItem): FileMap {
  return item.fileMap ?? filesToMap(item.files);
}

const DOCKER_KEYS = ['imageName', 'imageTag', 'rollbackTag'] as const;

/** 编辑行直接读写拆分字段；只读预览行没有拆分字段时从 deliverableId 解析 */
function dockerPart(item: DeliverableCardItem, idx: 0 | 1 | 2): string {
  const key = DOCKER_KEYS[idx];
  if (item[key] !== undefined) return item[key] || '';
  return splitDockerId(item.deliverableId)[idx];
}

function setDockerPart(_item: DeliverableCardItem, idx: 0 | 1 | 2, v: string | null) {
  if (props.readonly) return;
  emit('updateField', DOCKER_KEYS[idx], v || '');
}

const MOBILE_KEYS = ['appName', 'versionName', 'versionNumber'] as const;

type MobileUrlField = 'iosDownloadUrl' | 'androidDownloadUrl';

function mobileUrl(field: MobileUrlField): string {
  return (props.item[field] || '').trim();
}

/** 只读态可点击打开的链接：仅 http(s) 开头且不含空白 */
function mobileUrlHref(field: MobileUrlField): string {
  const link = mobileUrl(field);
  return /^https?:\/\/\S+$/i.test(link) ? link : '';
}

function setMobileUrl(field: MobileUrlField, v: string | null) {
  if (props.readonly) return;
  emit('updateField', field, v || '');
}

/** 编辑行直接读写拆分字段；只读预览行没有拆分字段时从 deliverableId 解析 */
function mobilePart(item: DeliverableCardItem, idx: 0 | 1 | 2): string {
  const key = MOBILE_KEYS[idx];
  if (item[key] !== undefined) return item[key] || '';
  return splitMobileId(item.deliverableId)[idx];
}

function setMobilePart(idx: 0 | 1 | 2, v: string | null) {
  if (props.readonly) return;
  emit('updateField', MOBILE_KEYS[idx], v || '');
  emit('mobileChange');
}

function relatedIds(field: RelatedIdsField): string[] {
  return normalizeRelatedIds(props.item[field]);
}

function relatedIdOptions(field: RelatedIdsField) {
  return relatedIds(field).map(v => ({ label: v, value: v }));
}

function setRelatedIds(field: RelatedIdsField, values: Array<string | number> | null) {
  if (props.readonly) return;
  emit('updateIds', field, normalizeRelatedIds(values || []));
}

/** 粘贴「BUG-1, BUG-2 BUG-3」这类分隔文本时，直接拆成多个标签 */
function onRelatedIdsPaste(field: RelatedIdsField, ev: ClipboardEvent) {
  if (props.readonly) return;
  const text = ev.clipboardData?.getData('text') || '';
  if (!ID_SPLIT_RE.test(text.trim())) return;
  ev.preventDefault();
  emit('updateIds', field, normalizeRelatedIds([...relatedIds(field), text]));
}

const imageSelectOptions = computed(() => {
  const opts = [...props.imageOptions];
  const cur = dockerPart(props.item, 0).trim();
  if (cur && !opts.some(o => o.value === cur)) opts.unshift({ label: cur, value: cur });
  return opts;
});

const appSelectOptions = computed(() => {
  const opts = [...props.appOptions];
  const cur = mobilePart(props.item, 0).trim();
  if (cur && !opts.some(o => o.value === cur)) opts.unshift({ label: cur, value: cur });
  return opts;
});
</script>

<template>
  <div class="d-card" :class="{ 'd-card--readonly': readonly }">
    <div class="d-card-head">
      <div class="flex-y-center flex-wrap gap-8px">
        <span class="d-idx">#{{ index + 1 }}</span>
        <span class="text-#d03050">*</span>
        <NSelect
          :value="item.deliverableType || null"
          :options="dict.options(T)"
          size="small"
          class="w-156px"
          placeholder=""
          :consistent-menu-width="false"
          :disabled="readonly"
          @update:value="(v: string | null) => emit('changeType', v || '')"
        />
        <span v-if="item.sopChapter" class="d-sop">SOP {{ item.sopChapter }}</span>
        <NButton
          v-if="!readonly && canAddApp && item.deliverableType === 'mobile'"
          size="tiny"
          secondary
          type="primary"
          @click="emit('quickAddApp')"
        >
          + 快捷添加 App
        </NButton>
        <NButton
          v-if="!readonly && item.deliverableType === 'kms' && canAddNamespace"
          size="tiny"
          secondary
          type="primary"
          @click="emit('quickAddNamespace')"
        >
          + 快捷添加 Namespace
        </NButton>
        <span v-if="submitterText" class="d-submitter">{{ submitterText }}</span>
      </div>
      <div v-if="!readonly" class="flex items-center gap-8px">
        <NButton v-if="canCopy" text type="primary" size="small" :disabled="copyDisabled" @click="emit('copy')">
          复制
        </NButton>
        <NPopconfirm
          v-if="canDelete"
          placement="bottom-end"
          to="body"
          positive-text="删除"
          negative-text="取消"
          @positive-click="confirmRemove"
        >
          <template #trigger>
            <NButton text type="error" size="small">删除</NButton>
          </template>
          {{ deleteConfirmText }}
        </NPopconfirm>
      </div>
      <NTag v-else size="small" :bordered="false">{{ readonlyLabel }}</NTag>
    </div>
    <div v-if="item.deliverableType === 'docker'" class="d-card-docker-row mb-8px">
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          镜像名
        </span>
        <div class="flex items-center gap-6px">
          <NSelect
            :value="dockerPart(item, 0)"
            :options="imageSelectOptions"
            size="small"
            filterable
            clearable
            placeholder="选择镜像名"
            :consistent-menu-width="false"
            :disabled="readonly"
            class="min-w-0 flex-1"
            @update:value="
              (v: string | null) => {
                setDockerPart(item, 0, v);
                emit('dockerChange');
              }
            "
          />
          <NTooltip v-if="!readonly && canAddImage" trigger="hover">
            <template #trigger>
              <NButton size="small" circle class="shrink-0" aria-label="快捷添加镜像" @click="emit('quickAddImage')">
                +
              </NButton>
            </template>
            快捷添加镜像
          </NTooltip>
        </div>
      </div>
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          发版 Tag
        </span>
        <NInput
          :value="dockerPart(item, 1)"
          size="small"
          maxlength="128"
          placeholder="如 20261228-v01"
          :disabled="readonly"
          @update:value="
            (v: string | null) => {
              setDockerPart(item, 1, v);
              emit('dockerChange');
            }
          "
        />
      </div>
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          回滚 Tag
        </span>
        <NInput
          :value="dockerPart(item, 2)"
          size="small"
          maxlength="128"
          placeholder="如 20261220-v01"
          :disabled="readonly"
          @update:value="
            (v: string | null) => {
              setDockerPart(item, 2, v);
              emit('dockerChange');
            }
          "
        />
      </div>
    </div>
    <div v-if="item.deliverableType === 'mobile'" class="d-card-docker-row mb-8px">
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          App Name
        </span>
        <NSelect
          :value="mobilePart(item, 0) || null"
          :options="appSelectOptions"
          size="small"
          filterable
          clearable
          placeholder="选择 App Name"
          :consistent-menu-width="false"
          :disabled="readonly"
          @update:value="(v: string | null) => setMobilePart(0, v)"
        />
      </div>
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          Version Name
        </span>
        <NInput
          :value="mobilePart(item, 1)"
          size="small"
          maxlength="64"
          placeholder="如 1.2.3"
          :disabled="readonly"
          @update:value="(v: string | null) => setMobilePart(1, v)"
        />
      </div>
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          Version Number
        </span>
        <NInput
          :value="mobilePart(item, 2)"
          size="small"
          maxlength="64"
          placeholder="如 10203"
          :disabled="readonly"
          @update:value="(v: string | null) => setMobilePart(2, v)"
        />
      </div>
    </div>
    <div v-if="item.deliverableType === 'mobile'" class="d-card-mobile-links mb-8px">
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          iOS 包下载链接
          <a
            v-if="readonly && mobileUrlHref('iosDownloadUrl')"
            class="d-link-open"
            :href="mobileUrlHref('iosDownloadUrl')"
            target="_blank"
            rel="noopener noreferrer"
          >
            打开链接
          </a>
        </span>
        <NInput
          :value="item.iosDownloadUrl || ''"
          size="small"
          maxlength="2000"
          placeholder="https://..."
          :disabled="readonly"
          @update:value="(v: string | null) => setMobileUrl('iosDownloadUrl', v)"
        />
      </div>
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          Android 包下载链接
          <a
            v-if="readonly && mobileUrlHref('androidDownloadUrl')"
            class="d-link-open"
            :href="mobileUrlHref('androidDownloadUrl')"
            target="_blank"
            rel="noopener noreferrer"
          >
            打开链接
          </a>
        </span>
        <NInput
          :value="item.androidDownloadUrl || ''"
          size="small"
          maxlength="2000"
          placeholder="https://..."
          :disabled="readonly"
          @update:value="(v: string | null) => setMobileUrl('androidDownloadUrl', v)"
        />
      </div>
    </div>
    <KmsInfoPanel
      v-if="item.deliverableType === 'kms'"
      :value="kmsValue"
      :manual="kmsManual"
      :editable="kmsEditable"
      :namespace-options="namespaceOptions"
      :readonly="readonly"
      :duplicated="kmsDuplicated"
      @change="(patch: Partial<KmsState>) => emit('kmsChange', patch)"
      @toggle-edit="(v: boolean) => emit('kmsToggleEdit', v)"
    />
    <div
      v-if="
        item.deliverableType &&
        item.deliverableType !== 'docker' &&
        item.deliverableType !== 'mobile' &&
        item.deliverableType !== 'kms' &&
        (!isFileDeliverable(item.deliverableType) || item.deliverableType === 'k8s')
      "
      class="d-card-meta"
    >
      <div
        v-if="
          item.deliverableType &&
          item.deliverableType !== 'docker' &&
          item.deliverableType !== 'mobile' &&
          item.deliverableType !== 'kms' &&
          (!isFileDeliverable(item.deliverableType) || item.deliverableType === 'k8s')
        "
        class="d-field"
      >
        <span class="d-label">
          <span class="text-#d03050">*</span>
          {{ item.deliverableType === 'k8s' ? 'GitLab仓库发布地址' : '交付物标识 Deliverable ID' }}
        </span>
        <NInput
          :value="item.deliverableId"
          @update:value="(v: string) => emit('updateField', 'deliverableId', v)"
          size="small"
          maxlength="255"
          :placeholder="idPlaceholder(item.deliverableType)"
          :disabled="readonly"
        />
        <span v-if="item.deliverableType === 'k8s' && !readonly" class="text-12px text-#94a3b8">
          请填写以 http:// 或 https:// 开头的 GitLab 仓库发布地址，不能包含账号信息
        </span>
      </div>
    </div>
    <div v-if="item.deliverableType === 'db'" class="d-card-meta mt-8px">
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          脚本类型
        </span>
        <div class="d-script-segment" role="radiogroup" aria-label="脚本类型">
          <button
            v-for="opt in scriptTypeSegments"
            :key="opt.value"
            type="button"
            class="d-script-segment__item"
            :class="{ 'is-active': (item.dbInfo?.scriptType || 'DML') === opt.value }"
            role="radio"
            :aria-checked="(item.dbInfo?.scriptType || 'DML') === opt.value"
            :disabled="readonly"
            @click="!readonly && emit('scriptTypeChange', opt.value)"
          >
            {{ opt.value }}
          </button>
        </div>
      </div>
    </div>
    <div
      v-if="optionCardFields.length"
      class="mt-8px"
      :class="item.deliverableType === 'db' ? 'grid-2' : 'd-card-meta'"
    >
      <div v-for="f in optionCardFields" :key="f.key" class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          {{ f.label }}
        </span>
        <NInput v-if="readonly" :value="nacosGroupDisplay(optionCurrent(f.key))" size="small" disabled />
        <div v-else class="flex items-center gap-6px">
          <NSelect
            :value="optionCurrent(f.key) || null"
            :options="dbSelectOptions(f.key)"
            :filter="(pattern: string, option: { value?: unknown }) => filterDbOption(f.key, pattern, option)"
            filterable
            size="small"
            class="min-w-0 flex-1"
            :placeholder="selectDbPlaceholder(f.key)"
            :input-props="{ 'aria-label': f.label }"
            @update:value="(v: string | null) => emit('dbChange', f.key, v || '')"
          />
          <NTooltip v-if="dbAddPermissions[f.key]" trigger="hover">
            <template #trigger>
              <NButton
                size="small"
                circle
                class="shrink-0"
                :aria-label="addDbLabel(f.key)"
                @click="emit('dbAdd', f.key)"
              >
                +
              </NButton>
            </template>
            {{ addDbLabel(f.key) }}
          </NTooltip>
        </div>
      </div>
    </div>
    <div
      v-if="
        isFileDeliverable(item.deliverableType) &&
        !(item.deliverableType === 'k8s' && readonly && !fileMapOf(item).main)
      "
      class="d-card-files mt-8px"
      :class="fileSlotsOf(item.deliverableType).length === 3 ? 'd-card-files--3' : 'd-card-files--2'"
    >
      <div v-for="slot in fileSlotsOf(item.deliverableType)" :key="slot.role" class="d-field">
        <span class="d-label">
          <span v-if="!slot.optional" class="text-#d03050">*</span>
          {{ slot.label }}
          <span v-if="slot.optional">（选填）</span>
        </span>
        <div v-if="fileMapOf(item)[slot.role]" class="d-file-chip">
          <div class="d-file-info" :title="fileMapOf(item)[slot.role]!.originalName">
            <span class="d-file-name">{{ fileMapOf(item)[slot.role]!.originalName }}</span>
            <span class="d-file-size">{{ formatFileSize(fileMapOf(item)[slot.role]!.fileSize) }}</span>
            <IconTooltip v-if="fileMapOf(item)[slot.role]!.contentWarning" placement="top">
              <template #trigger>
                <span class="d-file-suspicious" aria-label="文件内容与文件名可能不一致">!</span>
              </template>
              <div class="d-release-help-body d-file-suspicious-tip">
                {{ fileMapOf(item)[slot.role]!.contentWarning }}
              </div>
            </IconTooltip>
          </div>
          <div class="d-file-actions">
            <NButton
              v-if="canPreviewFile"
              class="d-file-download"
              size="tiny"
              text
              type="primary"
              @click="openFilePreview(fileMapOf(item)[slot.role]!)"
            >
              预览
            </NButton>
            <NButton
              v-if="filePermissions.download"
              class="d-file-download"
              size="tiny"
              text
              type="primary"
              @click="downloadUploadedFile(fileMapOf(item)[slot.role]!)"
            >
              下载
            </NButton>
            <template v-if="!readonly">
              <IconTooltip
                v-if="
                  filePermissions.reupload &&
                  item.deliverableType === 'db' &&
                  (slot.role === 'update' || slot.role === 'rollback')
                "
                placement="top"
              >
                <template #trigger>
                  <label class="d-file-reupload">
                    {{ item.uploadingRole === slot.role ? '上传中...' : '重传' }}
                    <input
                      type="file"
                      class="hidden"
                      :disabled="item.uploadingRole === slot.role"
                      @change="e => emit('pickFile', slot.role, e)"
                    />
                  </label>
                </template>
                <div v-if="slot.role === 'update'" class="d-release-help-body">
                  <div>DDL：</div>
                  <div>[tablename]_alter_[yyyyMMdd].sql</div>
                  <div class="mt-4px">DML：</div>
                  <div>[tablename]_delete_[yyyyMMdd].sql</div>
                  <div>[tablename]_update_[yyyyMMdd].sql</div>
                  <div>[tablename]_insert_[yyyyMMdd].sql</div>
                </div>
                <div v-else class="d-release-help-body">
                  <div>
                    {{
                      (item.dbInfo?.scriptType || 'DML').trim().toUpperCase() === 'DDL'
                        ? '[tablename]_alter_rollback_[yyyyMMdd].sql'
                        : '[tablename]_insert_rollback_[yyyyMMdd].sql'
                    }}
                  </div>
                </div>
              </IconTooltip>
              <label v-else-if="filePermissions.reupload" class="d-file-reupload">
                {{ item.uploadingRole === slot.role ? '上传中...' : '重传' }}
                <input
                  type="file"
                  class="hidden"
                  :disabled="item.uploadingRole === slot.role"
                  @change="e => emit('pickFile', slot.role, e)"
                />
              </label>
              <NButton
                v-if="filePermissions.remove"
                size="tiny"
                text
                type="error"
                @click="emit('removeFile', slot.role)"
              >
                移除
              </NButton>
            </template>
          </div>
        </div>
        <div v-else-if="readonly" class="d-file-drop d-file-drop--readonly">
          <span>未上传</span>
        </div>
        <IconTooltip
          v-else-if="item.deliverableType === 'db' && (slot.role === 'update' || slot.role === 'rollback')"
          placement="top"
          class="d-file-drop-help"
        >
          <template #trigger>
            <label class="d-file-drop" :class="{ 'is-loading': item.uploadingRole === slot.role }">
              <span>{{ item.uploadingRole === slot.role ? '正在上传...' : '+ 点击上传文件' }}</span>
              <input
                type="file"
                class="hidden"
                :disabled="item.uploadingRole === slot.role"
                @change="e => emit('pickFile', slot.role, e)"
              />
            </label>
          </template>
          <div v-if="slot.role === 'update'" class="d-release-help-body">
            <div>DDL：</div>
            <div>[tablename]_alter_[yyyyMMdd].sql</div>
            <div class="mt-4px">DML：</div>
            <div>[tablename]_delete_[yyyyMMdd].sql</div>
            <div>[tablename]_update_[yyyyMMdd].sql</div>
            <div>[tablename]_insert_[yyyyMMdd].sql</div>
          </div>
          <div v-else class="d-release-help-body">
            <div>
              {{
                (item.dbInfo?.scriptType || 'DML').trim().toUpperCase() === 'DDL'
                  ? '[tablename]_alter_rollback_[yyyyMMdd].sql'
                  : '[tablename]_insert_rollback_[yyyyMMdd].sql'
              }}
            </div>
          </div>
        </IconTooltip>
        <label v-else class="d-file-drop" :class="{ 'is-loading': item.uploadingRole === slot.role }">
          <span>{{ item.uploadingRole === slot.role ? '正在上传...' : '+ 点击上传文件' }}</span>
          <input
            type="file"
            class="hidden"
            :disabled="item.uploadingRole === slot.role"
            @change="e => emit('pickFile', slot.role, e)"
          />
        </label>
      </div>
    </div>
    <div class="grid-2 mt-8px">
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          关联缺陷号
          <span class="d-label-hint">（与需求编号至少填一项）</span>
        </span>
        <NSelect
          :value="relatedIds('relatedBugIds')"
          :options="relatedIdOptions('relatedBugIds')"
          multiple
          filterable
          tag
          :show="false"
          :show-arrow="false"
          size="small"
          placeholder="可添加多个，用“,”、“，”、“、”间隔后按回车或者逐一输入后按回车"
          :disabled="readonly"
          @update:value="(v: string[]) => setRelatedIds('relatedBugIds', v)"
          @paste="(e: ClipboardEvent) => onRelatedIdsPaste('relatedBugIds', e)"
        />
      </div>
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          关联需求编号
          <span class="d-label-hint">（与缺陷号至少填一项）</span>
        </span>
        <NSelect
          :value="relatedIds('relatedReqIds')"
          :options="relatedIdOptions('relatedReqIds')"
          multiple
          filterable
          tag
          :show="false"
          :show-arrow="false"
          size="small"
          placeholder="可添加多个，用“,”、“，”、“、”间隔后按回车或者逐一输入后按回车"
          :disabled="readonly"
          @update:value="(v: string[]) => setRelatedIds('relatedReqIds', v)"
          @paste="(e: ClipboardEvent) => onRelatedIdsPaste('relatedReqIds', e)"
        />
      </div>
    </div>
    <div class="d-field mt-8px">
      <span class="d-label">
        <span class="text-#d03050">*</span>
        变更说明
      </span>
      <NInput
        :value="item.changeDesc"
        @update:value="onChangeDesc"
        type="textarea"
        size="small"
        maxlength="1000"
        :autosize="{ minRows: 2, maxRows: 6 }"
        placeholder="填写本次变更内容（支持多行，不能输入中文）"
        :disabled="readonly"
      />
      <div v-if="showChangeDescChineseHint" class="mt-4px text-12px text-#d03050">变更说明不能输入中文</div>
    </div>
  </div>
  <DeliverableFilePreviewModal v-model:visible="previewVisible" :file="previewFile" />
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
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}
.d-card-docker-row {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}
.d-card-mobile-links {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.d-link-open {
  margin-left: 6px;
  color: #2563eb;
  text-decoration: underline;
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
.d-file-drop--readonly,
.d-file-drop--readonly:hover {
  border-color: #e2e8f0;
  background: #f8fafc;
  color: #94a3b8;
  cursor: default;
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
.d-label-hint {
  color: #94a3b8;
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
  .d-card-mobile-links,
  .d-card-files--2,
  .d-card-files--3 {
    grid-template-columns: minmax(0, 1fr);
  }
}

.d-card--readonly {
  background: rgba(148, 163, 184, 0.07);
}
.d-submitter {
  font-size: 12px;
  color: #64748b;
}

.d-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.d-script-segment {
  display: inline-flex;
  align-self: flex-start;
  padding: 2px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.055);
}
.d-script-segment__item {
  height: 26px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #515155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.d-script-segment__item.is-active {
  background: #ffffff;
  color: #1d1d1f;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
.d-script-segment__item:disabled {
  cursor: default;
}
.d-release-help-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  border: 1px solid #0066cc;
  border-radius: 50%;
  background: #0066cc;
  color: #fff;
  font-size: 9px;
  line-height: 1;
  cursor: pointer;
}

.d-file-suspicious {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  margin-left: 4px;
  border-radius: 50%;
  background: #f59e0b;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  flex: none;
}
.d-release-help-body {
  font-size: 12px;
  line-height: 1.6;
  white-space: nowrap;
}
.d-file-suspicious-tip {
  max-width: 280px;
  white-space: normal;
  word-break: break-word;
}
</style>
