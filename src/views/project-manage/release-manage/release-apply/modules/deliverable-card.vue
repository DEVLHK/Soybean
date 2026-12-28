<script setup lang="ts">
import { computed } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchDownloadDeliverableFile } from '@/service/api/release-manage';
import type { ReleaseDict } from '../shared/constants';

defineOptions({ name: 'DeliverableCard' });

/**
 * 交付物卡片：新增 / 编辑与只读共用同一套结构、栅格与控件。
 * readonly=true 时所有输入控件 disabled，隐藏「删除」「+ 快捷添加镜像」「重传」「移除」和上传入口；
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

type FileSlotDef = { role: Api.ReleaseManage.DeliverableFileRole; label: string; prefix: string };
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
    /** 发版单的计划日期 + 发版窗口开始时间（YYYY-MM-DD HH:mm）；交付物计划时间不能早于此，为空表示不限制 */
    minPlannedTime?: string;
  }>(),
  {
    readonly: false,
    submitterText: '',
    readonlyLabel: '只读',
    imageOptions: () => [],
    appOptions: () => [],
    minPlannedTime: ''
  }
);

const emit = defineEmits<{
  (e: 'remove'): void;
  (e: 'changeType', value: string): void;
  (e: 'quickAddImage'): void;
  (e: 'dockerChange'): void;
  (e: 'quickAddApp'): void;
  (e: 'mobileChange'): void;
  (e: 'pickFile', role: Api.ReleaseManage.DeliverableFileRole, ev: Event): void;
  (e: 'removeFile', role: Api.ReleaseManage.DeliverableFileRole): void;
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
const T = 'RELEASE_DELIVERABLE_TYPE';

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

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function ymdOf(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** 发版单下限：日期部分与开始时分 */
const minPlanned = computed(() => {
  const m = (props.minPlannedTime || '').trim().replace('T', ' ');
  const hit = m.match(/^(\d{4}-\d{2}-\d{2})(?: (\d{2}):(\d{2}))?/);
  if (!hit) return null;
  return { date: hit[1], hour: Number(hit[2] || 0), minute: Number(hit[3] || 0) };
});

/** 禁用早于发版计划日期的日期 */
function isPlannedDateDisabled(ts: number) {
  const min = minPlanned.value;
  return Boolean(min && ymdOf(ts) < min.date);
}

/** 发版当天禁用早于发版窗口开始时间的小时与分钟 */
function isPlannedTimeDisabled(ts: number) {
  const min = minPlanned.value;
  if (!min || ymdOf(ts) !== min.date) return {};
  return {
    isHourDisabled: (hour: number) => hour < min.hour,
    isMinuteDisabled: (minute: number, hour: number | null) => (hour ?? 0) === min.hour && minute < min.minute
  };
}

/** 计划时间分钟只能选 00 或 30 */
const PLANNED_TIME_PICKER_PROPS = { minutes: [0, 30] };

function normalizePlannedTime(val: string): string | null {
  const t = (val || '').trim().replace('T', ' ');
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(t)) return t.slice(0, 16);
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return `${t} 00:00`;
  return null;
}

function idPlaceholder(t: string) {
  const map: Record<string, string> = {
    docker: '镜像名:tag',
    db: '脚本文件名',
    nacos: 'namespace / dataId',
    jgp: '调度图名称 / 版本',
    report: '报表模板名称'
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
          placeholder="请选择交付物类型"
          :consistent-menu-width="false"
          :disabled="readonly"
          @update:value="(v: string | null) => emit('changeType', v || '')"
        />
        <span v-if="item.sopChapter" class="d-sop">SOP {{ item.sopChapter }}</span>
        <NButton
          v-if="!readonly && item.deliverableType === 'docker'"
          size="tiny"
          secondary
          type="primary"
          @click="emit('quickAddImage')"
        >
          + 快捷添加镜像
        </NButton>
        <NButton
          v-if="!readonly && item.deliverableType === 'mobile'"
          size="tiny"
          secondary
          type="primary"
          @click="emit('quickAddApp')"
        >
          + 快捷添加 App
        </NButton>
        <span v-if="submitterText" class="d-submitter">{{ submitterText }}</span>
      </div>
      <NButton v-if="!readonly" text type="error" size="small" @click="emit('remove')">删除</NButton>
      <NTag v-else size="small" :bordered="false">{{ readonlyLabel }}</NTag>
    </div>
    <div v-if="item.deliverableType === 'docker'" class="d-card-docker-row mb-8px">
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          镜像名
        </span>
        <NSelect
          :value="dockerPart(item, 0)"
          :options="imageSelectOptions"
          size="small"
          filterable
          clearable
          placeholder="选择镜像名"
          :consistent-menu-width="false"
          :disabled="readonly"
          @update:value="
            (v: string | null) => {
              setDockerPart(item, 0, v);
              emit('dockerChange');
            }
          "
        />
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
    <div
      class="d-card-meta"
      :class="{
        'd-card-meta--file':
          !item.deliverableType ||
          item.deliverableType === 'docker' ||
          item.deliverableType === 'mobile' ||
          isFileDeliverable(item.deliverableType)
      }"
    >
      <div
        v-if="
          item.deliverableType &&
          item.deliverableType !== 'docker' &&
          item.deliverableType !== 'mobile' &&
          !isFileDeliverable(item.deliverableType)
        "
        class="d-field"
      >
        <span class="d-label">
          <span class="text-#d03050">*</span>
          交付物标识 Deliverable ID
        </span>
        <NInput
          :value="item.deliverableId"
          @update:value="(v: string) => emit('updateField', 'deliverableId', v)"
          size="small"
          maxlength="255"
          :placeholder="idPlaceholder(item.deliverableType)"
          :disabled="readonly"
        />
      </div>
      <div class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          计划时间
        </span>
        <NDatePicker
          :formatted-value="normalizePlannedTime(item.plannedTime)"
          value-format="yyyy-MM-dd HH:mm"
          format="yyyy-MM-dd HH:mm"
          type="datetime"
          size="small"
          clearable
          placeholder="选择计划时间"
          class="w-full"
          :disabled="readonly"
          :is-date-disabled="isPlannedDateDisabled"
          :is-time-disabled="isPlannedTimeDisabled"
          :time-picker-props="PLANNED_TIME_PICKER_PROPS"
          @update:formatted-value="
            (v: string | null) => {
              if (!readonly) emit('updateField', 'plannedTime', v || '');
            }
          "
        />
      </div>
    </div>
    <div
      v-if="isFileDeliverable(item.deliverableType)"
      class="d-card-files mt-8px"
      :class="fileSlotsOf(item.deliverableType).length === 3 ? 'd-card-files--3' : 'd-card-files--2'"
    >
      <div v-for="slot in fileSlotsOf(item.deliverableType)" :key="slot.role" class="d-field">
        <span class="d-label">
          <span class="text-#d03050">*</span>
          {{ slot.label }}
        </span>
        <div v-if="fileMapOf(item)[slot.role]" class="d-file-chip">
          <div class="d-file-info" :title="fileMapOf(item)[slot.role]!.originalName">
            <span class="d-file-name">{{ fileMapOf(item)[slot.role]!.originalName }}</span>
            <span class="d-file-size">{{ formatFileSize(fileMapOf(item)[slot.role]!.fileSize) }}</span>
          </div>
          <div class="d-file-actions">
            <NButton size="tiny" text type="primary" @click="downloadUploadedFile(fileMapOf(item)[slot.role]!)">
              下载
            </NButton>
            <template v-if="!readonly">
              <label class="d-file-reupload">
                {{ item.uploadingRole === slot.role ? '上传中...' : '重传' }}
                <input
                  type="file"
                  class="hidden"
                  :disabled="item.uploadingRole === slot.role"
                  @change="e => emit('pickFile', slot.role, e)"
                />
              </label>
              <NButton size="tiny" text type="error" @click="emit('removeFile', slot.role)">移除</NButton>
            </template>
          </div>
        </div>
        <div v-else-if="readonly" class="d-file-drop d-file-drop--readonly">
          <span>未上传</span>
        </div>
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
    <div class="d-field mt-8px">
      <span class="d-label">
        <span class="text-#d03050">*</span>
        变更说明
      </span>
      <NInput
        :value="item.changeDesc"
        @update:value="(v: string) => emit('updateField', 'changeDesc', v)"
        type="textarea"
        size="small"
        maxlength="1000"
        :autosize="{ minRows: 2, maxRows: 6 }"
        placeholder="填写本次变更内容（支持多行）"
        :disabled="readonly"
      />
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
          placeholder="输入编号后按回车，可添加多个（与需求编号至少填一项）"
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
          placeholder="输入编号后按回车，可添加多个（与缺陷号至少填一项）"
          :disabled="readonly"
          @update:value="(v: string[]) => setRelatedIds('relatedReqIds', v)"
          @paste="(e: ClipboardEvent) => onRelatedIdsPaste('relatedReqIds', e)"
        />
      </div>
    </div>
  </div>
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
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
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
</style>
