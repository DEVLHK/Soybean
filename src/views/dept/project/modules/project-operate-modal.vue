<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { fetchDeptProjectAdd, fetchDeptProjectUpdate } from '@/service/api';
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

const { formRef, validate } = useNaiveForm();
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

function syncModel() {
  if (!visible.value) return;
  formError.value = null;
  if (props.operateType === 'edit' && props.rowData) {
    model.value = {
      projectName: props.rowData.projectName,
      projectType: props.rowData.projectType,
      remark: props.rowData.remark || ''
    };
  } else {
    model.value = createDefaultModel();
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
      <NFormItem :label="$t('page.deptProject.form.name')" path="projectName">
        <NInput
          v-model:value="model.projectName"
          :maxlength="100"
          :placeholder="$t('page.deptProject.form.namePlaceholder')"
        />
      </NFormItem>
      <NFormItem :label="$t('page.deptProject.form.type')" path="projectType">
        <NRadioGroup v-model:value="model.projectType" :disabled="isUnassigned">
          <NRadio v-for="item in projectTypeOptions" :key="item.value" :value="item.value" :label="item.label" />
        </NRadioGroup>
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
