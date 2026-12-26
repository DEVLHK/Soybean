<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { SelectOption } from 'naive-ui';
import { fetchDeptProjectAdd, fetchDeptProjectList, fetchDeptProjectUpdate } from '@/service/api';
import { fetchGetProjectOptions } from '@/service/api/project-list';
import type { ProjectOptionItem } from '@/service/api/project-list';
import { $t } from '@/locales';
import { useNaiveForm, useFormRules } from '@/hooks/common/form';

defineOptions({
  name: 'ProjectOperateModal'
});

export type OperateType = 'add' | 'edit';

interface Props {
  operateType: OperateType;
  /** edit 时为项目行 */
  rowData?: Api.DeptProjectDist.DeptProjectItem | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'submitted'): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const { formRef, validate, restoreValidation } = useNaiveForm();
const { defaultRequiredRule } = useFormRules();

const submitting = ref(false);
/** 名称重复（E7411）在弹窗内提示 */
const formError = ref<string | null>(null);

const title = computed(() => (props.operateType === 'add' ? $t('page.deptProject.add') : $t('common.edit')));

/** 「待分配」归类项目：类型不可改 */
const isUnassigned = computed(() => props.rowData?.isUnassigned === true);

type Model = Pick<Api.DeptProjectDist.DeptProjectAddParams, 'projectName' | 'projectType' | 'remark'>;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    projectName: '',
    projectType: 1,
    remark: ''
  };
}

const rules: Record<keyof Model, App.Global.FormRule[]> = {
  projectName: [defaultRequiredRule],
  projectType: [defaultRequiredRule],
  remark: []
};

const projectTypeOptions = computed(() => [
  { label: $t('page.deptProject.typeNormal'), value: 1 },
  { label: $t('page.deptProject.typeCategory'), value: 2 }
]);

// ---------- 新增 + 普通项目：项目名称从「项目清单」下拉选择 ----------

/** 部门项目名称沿用项目清单的项目编号（如 CBL、UCB），与已有部门项目保持一致 */
const NORMAL_TYPE = 1;

const useProjectListSelect = computed(() => props.operateType === 'add' && model.value.projectType === NORMAL_TYPE);

const projectOptionsLoading = ref(false);
const projectListOptions = ref<ProjectOptionItem[]>([]);
/** 已有部门项目名称（小写），用于标记已添加的项目 */
const existingNames = ref<Set<string>>(new Set());
/** 下拉选中的项目编号 */
const selectedProjectId = ref<string | null>(null);
/** 手工输入的名称（归类项目），切换类型时分别保留 */
const manualName = ref('');

function normalizeName(name: string | null | undefined) {
  return (name ?? '').trim().toLowerCase();
}

function isAlreadyAdded(item: ProjectOptionItem) {
  const id = normalizeName(item.projectId);
  const name = normalizeName(item.projectName);
  return existingNames.value.has(id) || (name !== '' && existingNames.value.has(name));
}

const projectSelectOptions = computed<SelectOption[]>(() =>
  projectListOptions.value.map(item => {
    const added = isAlreadyAdded(item);
    const base =
      item.projectName && item.projectName !== item.projectId
        ? `${item.projectId}（${item.projectName}）`
        : item.projectId;
    return {
      label: added ? `${base} · ${$t('page.deptProject.form.alreadyAdded')}` : base,
      value: item.projectId,
      disabled: added
    };
  })
);

async function loadProjectListOptions() {
  projectOptionsLoading.value = true;
  const [optionsRes, deptRes] = await Promise.all([
    fetchGetProjectOptions(false),
    fetchDeptProjectList({ status: null, keyword: null })
  ]);
  projectOptionsLoading.value = false;
  if (!visible.value) return;
  projectListOptions.value = optionsRes.error ? [] : optionsRes.data;
  existingNames.value = new Set(deptRes.error ? [] : deptRes.data.map(item => normalizeName(item.projectName)));
}

function handleProjectSelect(value: string | null) {
  selectedProjectId.value = value;
  model.value.projectName = value ?? '';
  formError.value = null;
}

function handleManualName(value: string) {
  manualName.value = value;
  model.value.projectName = value;
}

watch(
  () => model.value.projectType,
  (next, prev) => {
    if (props.operateType !== 'add' || next === prev) return;
    if (next === NORMAL_TYPE) {
      manualName.value = model.value.projectName;
      model.value.projectName = selectedProjectId.value ?? '';
    } else if (prev === NORMAL_TYPE) {
      model.value.projectName = manualName.value;
    }
    formError.value = null;
    restoreValidation();
  }
);

function syncModel() {
  if (!visible.value) return;
  formError.value = null;
  selectedProjectId.value = null;
  manualName.value = '';
  if (props.operateType === 'edit' && props.rowData) {
    model.value = {
      projectName: props.rowData.projectName,
      projectType: props.rowData.projectType,
      remark: props.rowData.remark || ''
    };
  } else {
    model.value = createDefaultModel();
    loadProjectListOptions();
  }
}

watch(visible, syncModel);

async function handleSubmit() {
  await validate();
  submitting.value = true;
  formError.value = null;

  const { error } =
    props.operateType === 'add'
      ? await fetchDeptProjectAdd({ ...model.value })
      : await fetchDeptProjectUpdate({ id: props.rowData?.id ?? 0, ...model.value });

  submitting.value = false;

  if (error) {
    // E7411：名称重复，弹窗内提示；其余错误拦截器已统一 toast
    const code = (error as unknown as { response?: { data?: { code?: string } } }).response?.data?.code;
    if (code === 'E7411') {
      formError.value = $t('page.deptProject.nameDuplicated');
      return;
    }
    return;
  }

  window.$message?.success($t('common.updateSuccess'));
  visible.value = false;
  emit('submitted');
}
</script>

<template>
  <NModal v-model:show="visible" preset="card" :title="title" class="w-460px">
    <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" label-width="90">
      <NFormItem :label="$t('page.deptProject.form.type')" path="projectType">
        <NRadioGroup v-model:value="model.projectType" :disabled="isUnassigned">
          <NRadio v-for="item in projectTypeOptions" :key="item.value" :value="item.value" :label="item.label" />
        </NRadioGroup>
      </NFormItem>
      <NFormItem :label="$t('page.deptProject.form.name')" path="projectName">
        <NSelect
          v-if="useProjectListSelect"
          :value="selectedProjectId"
          :options="projectSelectOptions"
          :loading="projectOptionsLoading"
          filterable
          clearable
          :placeholder="$t('page.deptProject.form.nameSelectPlaceholder')"
          @update:value="handleProjectSelect"
        />
        <NInput
          v-else-if="operateType === 'add'"
          :value="model.projectName"
          :maxlength="100"
          :placeholder="$t('page.deptProject.form.namePlaceholder')"
          @update:value="handleManualName"
        />
        <NInput
          v-else
          v-model:value="model.projectName"
          :maxlength="100"
          :placeholder="$t('page.deptProject.form.namePlaceholder')"
        />
      </NFormItem>
      <NFormItem :label="$t('page.deptProject.form.remark')" path="remark">
        <NInput
          v-model:value="model.remark"
          type="textarea"
          :rows="2"
          maxlength="200"
          :placeholder="$t('page.deptProject.form.remarkPlaceholder')"
        />
      </NFormItem>
      <div v-if="isUnassigned" class="text-12px op-60">
        {{ $t('page.deptProject.unassignedTypeFixed') }}
      </div>
      <NAlert v-if="formError" type="error" class="mt-8px" :show-icon="false">
        {{ formError }}
      </NAlert>
    </NForm>
    <template #footer>
      <NSpace justify="end" :size="16">
        <NButton @click="visible = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
