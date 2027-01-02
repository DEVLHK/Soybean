<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import {
  fetchGetKmsConfig,
  fetchGetKmsNamespaces,
  fetchGetReleaseDetail,
  fetchGetReleaseManuals,
  fetchSaveRelease
} from '@/service/api/release-manage';
import { useProjectContextStore } from '@/store/modules/project-context';
import { RELEASE_ROUTES } from '../shared/constants';
import type { ReleaseDict } from '../shared/constants';
import {
  dbFormatError,
  releaseScriptNameError,
  rollbackScriptNameError,
  dbMissing,
  nacosGroupError
} from '../shared/db-info';
import { k8sReleaseUrlError } from '../shared/k8s-info';
import { KMS_TYPE, buildKmsInfo, kmsMissing } from '../shared/kms';
import DeliverableCard from './deliverable-card.vue';
import FormSection from './form-section.vue';

defineOptions({ name: 'ReleaseFormModal' });

/** KMS Secret：映射与本项目 Namespace 列表（只读预览用） */
const kmsConfig = ref<Api.ReleaseManage.KmsConfig | null>(null);
const namespaceOptions = ref<{ label: string; value: string }[]>([]);
/**
 * create：新建发版申请，只填基本信息与发版窗口，保存为草稿
 * editBasic：编辑基本信息与发版窗口（其余字段原样回传，不改动交付物）
 * submitReview：提交审批，补充交付类型与变更说明、风险评估与验证、关联操作手册
 */
export type ReleaseFormMode = 'create' | 'editBasic' | 'submitReview';

const props = withDefaults(defineProps<{ editId: number | null; dict: ReleaseDict; mode?: ReleaseFormMode }>(), {
  mode: 'create'
});
const emit = defineEmits<{ (e: 'saved', id: number, submitted: boolean): void }>();
const visible = defineModel<boolean>('visible', { default: false });

type Row = Api.ReleaseManage.Deliverable & { key: number };

type Form = Api.ReleaseManage.ReleaseFields & { deliverables: Row[] };

const message = useMessage();
const router = useRouter();
const projectContext = useProjectContextStore();
const editProjectName = ref('');
const T = 'RELEASE_DELIVERABLE_TYPE';
let seq = 0;

/** 下一个整点，例如 2:14 为 3:00；正好整点时取再下一个整点 */
function nextWholeHour(): string {
  return dayjs().add(1, 'hour').startOf('hour').format('HH:mm');
}

function emptyForm(): Form {
  const pid = projectContext.activeProjectId || '';
  return {
    projectId: pid,
    version: '',
    releaseDate: dayjs().format('YYYY-MM-DD'),
    releaseWindow: props.mode === 'create' ? nextWholeHour() : '',
    targetEnv: props.dict.items('RELEASE_ENV')[0]?.code || '',
    deliverableTypes: [],
    features: '',
    bugs: '',
    refIds: '',
    dbChange: false,
    highRisk: false,
    impact: '',
    smokeChecklist: '',
    // 负责人 Owner 栏位已从新建/编辑表单移除：新建时为空，编辑时沿用原值回传
    ownerName: '',
    remarks: '',
    manualIds: [],
    deliverables: []
  };
}

const form = ref<Form>(emptyForm());
/** 已保存发版单按单号确定分组；编辑中切换环境时预览新选择的环境 */
const savedTargetEnv = ref('');
const reqNo = ref('');
const status = ref('');
const loading = ref(false);
const saving = ref(false);
const formErr = ref('');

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

const manuals = ref<Api.ReleaseManage.ManualSummary[]>([]);
const releaseDate = computed<string | null>({
  get: () => form.value.releaseDate || null,
  set: v => {
    form.value.releaseDate = v || '';
  }
});

const windowStart = computed<string | null>({
  get: () => (form.value.releaseWindow || '').match(/\d{2}:\d{2}/)?.[0] || null,
  set: v => {
    form.value.releaseWindow = v || '';
  }
});

const sop = computed(() => props.dict.sopChapters(form.value.deliverableTypes));

const projectLabel = computed(() => {
  const pid = form.value.projectId;
  if (!pid) return '';
  const name =
    (props.editId && editProjectName.value) ||
    props.dict.base.value?.projects.find(p => p.projectId === pid)?.projectName ||
    projectContext.projects.find(p => p.projectId === pid)?.projectName ||
    '';
  return name && name !== pid ? `${name}（${pid}）` : pid;
});

async function loadManuals() {
  const pid = form.value.projectId;
  if (!pid) {
    manuals.value = [];
    return;
  }
  const { data, error } = await fetchGetReleaseManuals({ projectId: pid, includeGlobal: true });
  if (pid !== form.value.projectId) return;
  manuals.value = error || !data ? [] : data.list;
}

const isReview = computed(() => props.mode === 'submitReview');
const modalTitle = computed(() => {
  if (props.mode === 'submitReview') return '提交审批';
  if (props.mode === 'editBasic')
    return status.value === 'rejected' ? '修改基本信息与发版窗口' : '编辑基本信息与发版窗口';
  return '新建发版申请';
});
const noDeliverables = computed(() => form.value.deliverables.length === 0);

let kmsLoadSeq = 0;
async function loadKms(pid: string) {
  kmsLoadSeq += 1;
  const kmsSeq = kmsLoadSeq;
  const env = form.value.targetEnv || '';
  namespaceOptions.value = [];
  const releaseId = props.editId && env === savedTargetEnv.value ? props.editId : null;
  const [cfg, ns] = await Promise.all([
    fetchGetKmsConfig(),
    pid ? fetchGetKmsNamespaces(pid, env, releaseId) : Promise.resolve(null)
  ]);
  if (!cfg.error && cfg.data) kmsConfig.value = cfg.data;
  if (kmsSeq !== kmsLoadSeq || pid !== form.value.projectId || env !== (form.value.targetEnv || '')) return;
  namespaceOptions.value = ns && !ns.error && ns.data ? (ns.data.list || []).map(v => ({ label: v, value: v })) : [];
}

watch(visible, async show => {
  if (!show) return;
  formErr.value = '';
  reqNo.value = '';
  status.value = '';
  editProjectName.value = '';
  manuals.value = [];
  form.value = emptyForm();
  if (props.editId) {
    loading.value = true;
    const { data, error } = await fetchGetReleaseDetail(props.editId);
    loading.value = false;
    if (error || !data) {
      visible.value = false;
      return;
    }
    reqNo.value = data.reqNo;
    status.value = data.status;
    editProjectName.value = data.projectName;
    const next = emptyForm();
    (Object.keys(next) as (keyof Form)[]).forEach(k => {
      if (k !== 'deliverables') (next as any)[k] = data[k];
    });
    savedTargetEnv.value = data.targetEnv || '';
    next.manualIds = [...data.manualIds];
    next.deliverables = data.deliverables.map(d => ({ ...d, key: ++seq, files: d.files || [] }));
    const derived = Array.from(new Set(next.deliverables.map(d => d.deliverableType).filter(Boolean)));
    next.deliverableTypes = derived.length ? derived : [...data.deliverableTypes];
    if (derived.includes('db')) next.dbChange = true;
    form.value = next;
  }
  if (form.value.deliverables.some(d => d.deliverableType === KMS_TYPE)) {
    await loadKms(form.value.projectId);
  }
  if (isReview.value) {
    await loadManuals();
  }
});

function autoChapters(types: string[]) {
  return props.dict.sopChapters(types).split('/').filter(Boolean);
}

/** 关联操作手册：完全按交付物类型对应的 SOP 章节自动关联已发布手册，不可手动增减 */
const autoManuals = computed(() => {
  const chapters = autoChapters(form.value.deliverableTypes);
  if (!chapters.length) return [];
  // 已分享（shared）的手册同样是已发布可用的手册
  return manuals.value.filter(m => (m.status === 'published' || m.status === 'shared') && chapters.includes(m.chapter));
});

/** 按交付物顺序汇总全部交付物的关联需求编号 / 关联缺陷号，按出现顺序去重 */
function aggregateIds(field: 'relatedReqIds' | 'relatedBugIds') {
  const out: string[] = [];
  form.value.deliverables.forEach(d => {
    (d[field] || [])
      .map(x => String(x).trim())
      .filter(Boolean)
      .forEach(x => {
        if (!out.includes(x)) out.push(x);
      });
  });
  return out;
}
const aggregatedReqIds = computed(() => aggregateIds('relatedReqIds'));
const aggregatedBugIds = computed(() => aggregateIds('relatedBugIds'));

/** 新标签页打开操作手册并定位到该手册，避免丢失当前「提交审批」弹窗中已填写的内容 */
function openManual(id: number) {
  if (!router.hasRoute(RELEASE_ROUTES.MANUAL)) {
    message.warning('当前账号没有该菜单的访问权限');
    return;
  }
  const href = router.resolve({ name: RELEASE_ROUTES.MANUAL, query: { id: String(id) } }).href;
  window.open(href, '_blank', 'noopener');
}

watch(
  () => [form.value.projectId, form.value.targetEnv] as const,
  ([pid]) => {
    if (loading.value) return;
    if (!visible.value) {
      kmsLoadSeq += 1;
      namespaceOptions.value = [];
      return;
    }
    kmsLoadSeq += 1;
    namespaceOptions.value = [];
    if (form.value.deliverables.some(d => d.deliverableType === KMS_TYPE)) loadKms(pid);
  },
  { flush: 'sync' }
);

watch(
  () => projectContext.activeProjectId,
  async pid => {
    if (!visible.value || props.editId) return;
    form.value.projectId = pid || '';
  }
);

async function save(submit: boolean) {
  const f = form.value;
  formErr.value = '';
  if (!f.projectId) formErr.value = '请先在顶部栏选择当前项目';
  else if (!f.targetEnv) formErr.value = '请选择目标环境';
  else if (isReview.value && submit && !f.deliverables.length) {
    formErr.value = '当前发版申请还没有交付物明细，请先在操作列点击「编辑交付物」添加后再提交审批';
  } else if (isReview.value && submit) {
    const missingRel = f.deliverables
      .map((d, i) => (!(d.relatedBugIds || []).length && !(d.relatedReqIds || []).length ? i + 1 : 0))
      .filter(Boolean);
    if (missingRel.length) {
      formErr.value = `第 ${missingRel.join('、')} 条交付物的关联缺陷号和关联需求编号至少填写一个，请先在操作列「编辑交付物」中补充`;
    }
    // Mobile App：iOS / Android 包下载链接均必填且须为有效 http(s) 链接
    if (!formErr.value) {
      for (let i = 0; i < f.deliverables.length; i += 1) {
        const d = f.deliverables[i];
        if (d.deliverableType !== 'mobile') continue;
        const urlErr =
          mobileUrlError(d.iosDownloadUrl, 'iOS 包下载链接') ||
          mobileUrlError(d.androidDownloadUrl, 'Android 包下载链接');
        if (urlErr) {
          formErr.value = `第 ${i + 1} 条交付物（Mobile App）${urlErr}，请先在操作列「编辑交付物」中补充`;
          break;
        }
      }
    }
    // DB Script：提交审批前复核数据库信息，历史草稿需补填
    if (!formErr.value) {
      for (let i = 0; i < f.deliverables.length; i += 1) {
        const d = f.deliverables[i];
        if (d.deliverableType !== 'db') continue;
        const miss = dbMissing(d.dbInfo);
        const release = (d.files || []).find(file => file.fileRole === 'update');
        const rollback = (d.files || []).find(file => file.fileRole === 'rollback');
        const dbErr = miss.length
          ? `缺少必填项：${miss.join('、')}`
          : dbFormatError(d.dbInfo) ||
            (release ? releaseScriptNameError(d.dbInfo?.scriptType, release.originalName) : '') ||
            (rollback ? rollbackScriptNameError(rollback.originalName, d.dbInfo?.scriptType) : '');
        if (dbErr) {
          formErr.value = `第 ${i + 1} 条交付物（DB Script）${dbErr}，请先在操作列「编辑交付物」中补充`;
          break;
        }
      }
    }
    // Nacos Config：提交审批前复核 Group，历史草稿需补填
    if (!formErr.value) {
      for (let i = 0; i < f.deliverables.length; i += 1) {
        const d = f.deliverables[i];
        if (d.deliverableType !== 'nacos') continue;
        const groupErr = nacosGroupError(d.nacosGroup);
        if (groupErr) {
          formErr.value = `第 ${i + 1} 条交付物（Nacos Config）${groupErr}，请先在操作列「编辑交付物」中补充`;
          break;
        }
      }
    }
    // K8S Tuning：提交审批前复核 GitLab 仓库发布地址
    if (!formErr.value) {
      for (let i = 0; i < f.deliverables.length; i += 1) {
        const d = f.deliverables[i];
        if (d.deliverableType !== 'k8s') continue;
        const k8sErr = k8sReleaseUrlError(d.deliverableId);
        if (k8sErr) {
          formErr.value = `第 ${i + 1} 条交付物（K8S Tuning）${k8sErr}，请先在操作列「编辑交付物」中修改`;
          break;
        }
        if (!(d.files || []).some(file => file && file.fileId && file.fileRole === 'main')) {
          formErr.value = `第 ${i + 1} 条交付物（K8S Tuning）缺少必填项：K8S 文件，请先在操作列「编辑交付物」中上传 K8S 文件`;
          break;
        }
      }
    }
    // KMS Secret：Namespace 必填、同一发版单内不重复、集群与各路径齐全
    if (!formErr.value) {
      const kms = f.deliverables.map((d, i) => ({ d, i })).filter(x => x.d.deliverableType === KMS_TYPE);
      const seen = new Map<string, number>();
      for (const { d, i } of kms) {
        if (formErr.value) break;
        const ns = (d.k8sNamespace || '').trim();
        const miss = kmsConfig.value
          ? kmsMissing(buildKmsInfo(kmsConfig.value, f.targetEnv, ns, d.kmsInfo, d.deliverableId))
          : [];
        if (ns && miss.length) {
          formErr.value = `第 ${i + 1} 条交付物（KMS Secret）缺少必填项：${miss.join('、')}，请先保存发版申请，再在操作列「编辑交付物」中补充`;
        } else if (!ns) {
          formErr.value = `第 ${i + 1} 条交付物（KMS Secret）缺少 K8s Namespace，请先在操作列「编辑交付物」中补充`;
        } else if (seen.has(ns)) {
          formErr.value = `第 ${i + 1} 条交付物（KMS Secret）的 Namespace「${ns}」与第 ${seen.get(ns)} 条重复`;
        } else {
          seen.set(ns, i + 1);
        }
      }
    }
  }
  if (formErr.value) {
    message.warning(formErr.value);
    return;
  }
  saving.value = true;
  const { deliverables: _deliverables, ...fields } = f;
  if (isReview.value) fields.manualIds = autoManuals.value.map(m => m.id);
  const { data, error } = await fetchSaveRelease({
    ...fields,
    id: props.editId,
    // 交付物由「编辑交付物」独立维护，这里不提交交付物，后端也不会改动已有交付物
    deliverables: [],
    submit: isReview.value ? submit : false
  });
  saving.value = false;
  if (error || !data) return;
  reqNo.value = data.reqNo;
  if (props.mode === 'create')
    message.success(`已创建发版申请草稿 ${data.reqNo}，可在操作列点击「编辑交付物」添加交付物`);
  else message.success(submit ? `发版申请 ${data.reqNo} 已提交审批` : `${data.reqNo} 已保存`);
  visible.value = false;
  emit('saved', data.id, submit && isReview.value);
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    class="release-form-modal"
    :class="{ 'release-form-modal--create': props.mode === 'create' }"
    :mask-closable="false"
    :style="
      props.mode === 'create'
        ? 'width: min(860px, 94vw); max-height: 90vh; display: flex; flex-direction: column'
        : 'width: min(1000px, 94vw); max-height: 90vh; display: flex; flex-direction: column'
    "
    :segmented="{ content: true, footer: 'soft' }"
    content-style="flex: 1; min-height: 0; overflow-y: auto; padding: 14px 18px;"
    footer-style="padding: 12px 18px;"
  >
    <template #header>
      <div class="flex-y-center gap-8px">
        <span>{{ modalTitle }}</span>
        <NTag v-if="reqNo" size="small" :bordered="false">{{ reqNo }}</NTag>
        <span v-if="props.mode !== 'create'" class="ml-auto mr-8px text-12px font-400 text-#94a3b8">
          <span class="text-#d03050">*</span>
          为必填项
        </span>
      </div>
    </template>

    <NSpin :show="loading">
      <NForm :model="form" label-placement="top" size="small" :show-feedback="false" class="flex-col gap-12px">
        <FormSection
          :no="1"
          title="基本信息与发版窗口"
          :desc="props.mode === 'create' ? undefined : '对应 Release Register 的版本、日期、环境'"
        >
          <div class="grid-4">
            <NFormItem label="所属项目" required>
              <NInput :value="projectLabel" :disabled="true" placeholder="请先在顶部栏选择当前项目" />
            </NFormItem>
            <NFormItem label="目标环境 Target Env." required>
              <NSelect v-model:value="form.targetEnv" :options="dict.options('RELEASE_ENV')" />
            </NFormItem>
            <NFormItem label="计划发版日期">
              <NDatePicker
                v-model:formatted-value="releaseDate"
                value-format="yyyy-MM-dd"
                type="date"
                clearable
                class="w-full"
              />
            </NFormItem>
            <NFormItem label="计划发版窗口">
              <NTimePicker
                v-model:formatted-value="windowStart"
                value-format="HH:mm"
                format="HH:mm"
                clearable
                placeholder="选择开始时间"
                :minutes="[0, 30]"
                to="body"
                class="w-full"
              />
            </NFormItem>
          </div>
        </FormSection>

        <template v-if="isReview">
          <FormSection :no="2" title="交付类型与变更说明" desc="交付类型与 SOP 章节根据下方「交付物明细」自动汇总">
            <div class="auto-type-bar mb-12px">
              <div class="flex-y-center flex-wrap gap-6px">
                <span class="text-12px text-#64748b">本次交付类型（自动）</span>
                <template v-if="form.deliverableTypes.length">
                  <NTag v-for="t in form.deliverableTypes" :key="t" size="small" type="info" :bordered="false">
                    {{ dict.label(T, t) }}
                  </NTag>
                </template>
                <span v-else class="text-12px text-#94a3b8">请在下方添加交付物明细</span>
              </div>
              <div class="flex-y-center flex-wrap gap-6px">
                <span class="text-12px text-#64748b">SOP 章节</span>
                <NTag size="small" type="primary" :bordered="false">{{ sop || '—' }}</NTag>
                <span v-if="sop.includes('CH09')" class="text-12px text-#94a3b8">· 多类型组合发版追加 CH09</span>
              </div>
            </div>
            <div class="grid-2">
              <NFormItem label="关联需求编号">
                <div class="ro-ids">
                  <template v-if="aggregatedReqIds.length">
                    <NTag v-for="id in aggregatedReqIds" :key="id" size="small" type="info" :bordered="false">
                      {{ id }}
                    </NTag>
                  </template>
                  <span v-else class="text-12px text-#94a3b8">—</span>
                </div>
              </NFormItem>
              <NFormItem label="关联缺陷号">
                <div class="ro-ids">
                  <template v-if="aggregatedBugIds.length">
                    <NTag v-for="id in aggregatedBugIds" :key="id" size="small" type="error" :bordered="false">
                      {{ id }}
                    </NTag>
                  </template>
                  <span v-else class="text-12px text-#94a3b8">—</span>
                </div>
              </NFormItem>
            </div>
            <div class="mt-4px text-12px text-#94a3b8">
              根据全部交付物的关联需求编号 / 关联缺陷号自动汇总去重，不可修改
            </div>
          </FormSection>

          <FormSection
            :no="3"
            title="交付物明细汇总 Deliverable Items"
            desc="只读预览当前已收集的交付物，如需新增或修改请使用操作列「编辑交付物」"
          >
            <template #extra>
              <span class="text-12px text-#94a3b8">共 {{ form.deliverables.length }} 条</span>
            </template>
            <NAlert v-if="noDeliverables" type="warning" :show-icon="false">
              当前发版申请还没有交付物明细，请先关闭本窗口，在操作列点击「编辑交付物」添加后再提交审批。
            </NAlert>
            <div v-else class="d-list">
              <!-- 只读预览：与「编辑交付物」中新增/编辑卡片同一套结构 -->
              <DeliverableCard
                v-for="(d, i) in form.deliverables"
                :key="d.key"
                :item="d"
                :index="i"
                :dict="dict"
                readonly
                :submitter-text="`提交人：${d.submitterName || '—'}`"
                :target-env="form.targetEnv"
                :kms-config="kmsConfig"
                :namespace-options="namespaceOptions"
              />
            </div>
          </FormSection>

          <FormSection :no="4" title="风险评估与验证" desc="对应手册 CH00 前置条件中的发版申请要素">
            <div class="grid-2 mb-12px">
              <div class="switch-card">
                <NSwitch v-model:value="form.dbChange" />
                <div>
                  <div class="text-13px font-500">
                    是否涉及数据库 DB
                    <span class="text-#94a3b8">{{ form.dbChange ? '是' : '否' }}</span>
                  </div>
                  <div class="text-12px text-#94a3b8">可作为审批流程条件节点的触发条件</div>
                </div>
              </div>
              <div class="switch-card">
                <NSwitch v-model:value="form.highRisk" />
                <div>
                  <div class="text-13px font-500">
                    是否高风险
                    <span class="text-#94a3b8">{{ form.highRisk ? '是' : '否' }}</span>
                  </div>
                  <div class="text-12px text-#94a3b8">高风险时默认流程加入「安全/DBA 加签」</div>
                </div>
              </div>
              <NFormItem label="影响范围">
                <NInput
                  v-model:value="form.impact"
                  type="textarea"
                  :autosize="{ minRows: 3, maxRows: 6 }"
                  placeholder="受影响的服务、用户或停机时间"
                />
              </NFormItem>
              <NFormItem label="冒烟检查清单">
                <NInput
                  v-model:value="form.smokeChecklist"
                  type="textarea"
                  :autosize="{ minRows: 3, maxRows: 6 }"
                  placeholder="发版后需要验证的核心功能"
                />
              </NFormItem>
            </div>
            <NFormItem label="备注 Remarks">
              <NInput v-model:value="form.remarks" maxlength="1000" />
            </NFormItem>
          </FormSection>

          <FormSection :no="5" title="关联操作手册" desc="根据交付物类型自动关联，不可修改">
            <template #extra>
              <span class="text-12px text-#94a3b8">已关联 {{ autoManuals.length }} 篇</span>
            </template>
            <div v-if="autoManuals.length" class="grid-3">
              <div v-for="m in autoManuals" :key="m.id" class="pick-card pick-card--on pick-card--readonly">
                <div class="min-w-0 flex-1">
                  <div class="truncate text-13px font-500">{{ m.title }}</div>
                  <div class="truncate text-12px text-#94a3b8">
                    {{ m.chapter }} · {{ m.currentVersion }} · {{ dict.label('RELEASE_MANUAL_LANG', m.lang) }} ·
                    {{ dict.label('RELEASE_MANUAL_STATUS', m.status) }}
                  </div>
                </div>
                <NButton text type="primary" size="tiny" class="shrink-0" @click="openManual(m.id)">查看手册 ↗</NButton>
              </div>
            </div>
            <div v-else class="text-13px text-#94a3b8">
              {{
                form.deliverableTypes.length
                  ? '当前交付物类型暂无对应的已发布操作手册，可先到「操作手册」菜单维护'
                  : '添加交付物后将根据交付物类型自动关联操作手册'
              }}
            </div>
          </FormSection>
        </template>

        <NAlert v-if="formErr" type="error" :show-icon="false">{{ formErr }}</NAlert>
      </NForm>
    </NSpin>

    <template #footer>
      <div class="flex-y-center gap-8px">
        <span v-if="isReview" class="text-12px text-#64748b">
          交付类型 {{ form.deliverableTypes.length }} 类 · 交付物 {{ form.deliverables.length }} 条 · SOP
          {{ sop || '—' }}
        </span>
        <div class="flex-1" />
        <NButton :round="props.mode === 'create'" @click="visible = false">取消</NButton>
        <template v-if="isReview">
          <NButton :loading="saving" :disabled="loading" @click="save(false)">保存草稿</NButton>
          <NButton type="primary" :loading="saving" :disabled="loading || noDeliverables" @click="save(true)">
            提交审批
          </NButton>
        </template>
        <NButton
          v-else
          type="primary"
          :round="props.mode === 'create'"
          :loading="saving"
          :disabled="loading"
          @click="save(false)"
        >
          {{ props.mode === 'create' ? '保存草稿' : '保存' }}
        </NButton>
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
.pick-card--readonly {
  cursor: default;
}
.ro-ids {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  width: 100%;
  min-height: 28px;
  padding: 3px 8px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.08);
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
  background: rgba(148, 163, 184, 0.07);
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

<style>
.release-form-modal--create.n-card,
.release-form-modal--create {
  border-radius: 16px;
  overflow: hidden;
  background: #f5f5f7;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.18),
    0 0 0 1px rgba(0, 0, 0, 0.08);
}
.release-form-modal--create .n-card-header {
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
}
.release-form-modal--create .n-card-header,
.release-form-modal--create .n-card__content,
.release-form-modal--create .n-card-content,
.release-form-modal--create .n-card__footer,
.release-form-modal--create .n-card-footer {
  background: #f5f5f7;
}
.release-form-modal--create .n-card-header__main {
  font-size: 16px;
  font-weight: 600;
  color: #1d1d1f;
}
.release-form-modal--create .form-section {
  border-radius: 12px;
  background: #fff;
}
.release-form-modal--create .section-no {
  background: rgba(0, 102, 204, 0.1);
  color: #0066cc;
}
.release-form-modal--create .n-button--primary-type {
  --n-color: #0066cc !important;
  --n-color-hover: #0055b3 !important;
  --n-color-pressed: #004499 !important;
}
html.dark .release-form-modal--create.n-card,
html.dark .release-form-modal--create {
  background: #1c1c1e;
}
html.dark .release-form-modal--create .n-card-header,
html.dark .release-form-modal--create .n-card__content,
html.dark .release-form-modal--create .n-card-content,
html.dark .release-form-modal--create .n-card__footer,
html.dark .release-form-modal--create .n-card-footer {
  background: #1c1c1e;
}
html.dark .release-form-modal--create .n-card-header__main {
  color: #f5f5f7;
}
html.dark .release-form-modal--create .form-section {
  background: #242426;
}
html.dark .release-form-modal--create .section-no {
  background: rgba(10, 132, 255, 0.18);
  color: #4da3ff;
}
</style>
