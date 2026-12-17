<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { skillStatusOptions } from '@/constants/business';
import { validateAvatarFile } from '@/utils/avatar';
import type { AvatarValidateFail } from '@/utils/avatar';
import {
  fetchAddSkillEmployee,
  fetchUpdateSkillEmployee,
  fetchDeleteSkillEmployee,
  fetchUploadEmployeeAvatar,
  fetchDeleteEmployeeAvatar
} from '@/service/api';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import { useNaiveForm, useFormRules } from '@/hooks/common/form';
import EmployeeAvatarCropper from '@/components/custom/employee-avatar-cropper.vue';
import EmployeeAvatar from '@/components/custom/employee-avatar.vue';
import DeptTreeSelect from '../../components/dept-tree-select.vue';

defineOptions({
  name: 'EmployeeOperateDrawer'
});

interface Props {
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.DeptSkill.EmployeeRecord | null;
  /** 部门树选项 */
  departments: Api.DeptSkill.DeptTreeOption[];
}

const props = defineProps<Props>();

interface Emits {
  (e: 'submitted'): void;
  (e: 'deleted', id: number): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const { formRef, validate, restoreValidation } = useNaiveForm();
const { defaultRequiredRule } = useFormRules();
const { hasAuth } = useAuth();

const title = computed(() => {
  const titles: Record<NaiveUI.TableOperateType, string> = {
    add: $t('page.deptSkill.maintain.addEmployee'),
    edit: $t('page.deptSkill.maintain.editEmployee')
  };
  return titles[props.operateType];
});

const isEdit = computed(() => props.operateType === 'edit');

type Model = Omit<Api.DeptSkill.EmployeeOperateParams, 'id'>;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    empNo: '',
    empName: '',
    deptId: null,
    position: '',
    hireDate: null,
    email: '',
    phone: '',
    status: '1',
    remark: ''
  };
}

const rules: Record<keyof Model, App.Global.FormRule[]> = {
  empNo: [defaultRequiredRule],
  empName: [defaultRequiredRule],
  deptId: [defaultRequiredRule],
  position: [],
  hireDate: [],
  email: [],
  phone: [],
  status: [defaultRequiredRule],
  remark: []
};

/** 部门树选择为单选，把组件的多选模型收敛为单值 */
const deptIdModel = computed<number | number[] | null>({
  get: () => model.value.deptId,
  set: val => {
    model.value.deptId = Array.isArray(val) ? (val[0] ?? null) : val;
  }
});

// ---------- 头像（待保存状态；点确认才调上传 / 移除接口） ----------

const pendingBlob = ref<Blob | null>(null);
/** 本地裁剪结果的 blob URL（预览用） */
const pendingBlobUrl = ref('');
/** 待移除（确认后变首字头像 +「待保存」，不立即调接口） */
const pendingRemoved = ref(false);
const avatarError = ref<string | null>(null);
const cropShow = ref(false);
const cropSrc = ref('');
const fileInputRef = ref<HTMLInputElement | null>(null);
/** 资料已保存的员工 id：头像失败重试时只重传头像，不再走资料保存 */
const savedEmployeeId = ref<number | null>(null);
const submitting = ref(false);

const originalAvatar = computed(() => props.rowData?.avatarUrl ?? null);
/** 当前显示：待保存裁剪图 > 原头像 > 首字（待移除） */
const displayAvatar = computed(() => (pendingRemoved.value ? null : pendingBlobUrl.value || originalAvatar.value));
const avatarPending = computed(() => Boolean(pendingBlob.value) || pendingRemoved.value);
/** 原头像存在且未处于待移除：显示「移除头像，恢复默认」 */
const canRemove = computed(() => Boolean(originalAvatar.value) && !pendingRemoved.value);

function discardAvatarPending() {
  if (pendingBlobUrl.value) URL.revokeObjectURL(pendingBlobUrl.value);
  if (cropSrc.value) URL.revokeObjectURL(cropSrc.value);
  pendingBlob.value = null;
  pendingBlobUrl.value = '';
  pendingRemoved.value = false;
  avatarError.value = null;
  cropShow.value = false;
  cropSrc.value = '';
  savedEmployeeId.value = null;
}

function pickFile() {
  fileInputRef.value?.click();
}

function i18nFail(fail: AvatarValidateFail): string {
  switch (fail.reason) {
    case 'type':
      return $t('page.deptSkill.maintain.avatar.errType', { type: fail.type });
    case 'size':
      return $t('page.deptSkill.maintain.avatar.errOversize', { size: fail.mb });
    case 'small':
      return $t('page.deptSkill.maintain.avatar.errTooSmall', { width: fail.width, height: fail.height });
    default:
      return $t('page.deptSkill.maintain.avatar.errUnreadable');
  }
}

async function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  const result = await validateAvatarFile(file);
  if (!result.ok) {
    avatarError.value = i18nFail(result);
    return;
  }
  avatarError.value = null;
  if (cropSrc.value) URL.revokeObjectURL(cropSrc.value);
  cropSrc.value = URL.createObjectURL(file);
  cropShow.value = true;
}

function onCropConfirm(blob: Blob) {
  if (pendingBlobUrl.value) URL.revokeObjectURL(pendingBlobUrl.value);
  pendingBlob.value = blob;
  pendingBlobUrl.value = URL.createObjectURL(blob);
  pendingRemoved.value = false;
  avatarError.value = null;
}

function confirmRemove() {
  if (pendingBlobUrl.value) URL.revokeObjectURL(pendingBlobUrl.value);
  pendingBlob.value = null;
  pendingBlobUrl.value = '';
  pendingRemoved.value = true;
}

// ---------- 基础 ----------

function handleInitModel() {
  model.value = createDefaultModel();

  if (props.operateType === 'edit' && props.rowData) {
    Object.assign(model.value, {
      empNo: props.rowData.empNo,
      empName: props.rowData.empName,
      deptId: props.rowData.deptId,
      position: props.rowData.position,
      // 出参为 "YYYY-MM-DD"，转毫秒时间戳回显
      hireDate: props.rowData.hireDate ? new Date(props.rowData.hireDate).getTime() : null,
      email: props.rowData.email,
      phone: props.rowData.phone,
      status: props.rowData.status,
      remark: props.rowData.remark
    });
  }
}

function closeDrawer() {
  visible.value = false;
}

function readErrMsg(error: unknown): string | null {
  return (error as { response?: { data?: { msg?: string } } } | null)?.response?.data?.msg ?? null;
}

async function handleSubmit() {
  await validate();
  submitting.value = true;

  try {
    // 1. 资料（编辑：update；新增：add 拿 id；头像失败重试时已保存，跳过）
    let employeeId = savedEmployeeId.value;
    if (!employeeId) {
      if (isEdit.value && props.rowData) {
        const { error } = await fetchUpdateSkillEmployee({ id: props.rowData.id, ...model.value });
        if (error) return;
        employeeId = props.rowData.id;
      } else {
        const { data, error } = await fetchAddSkillEmployee(model.value);
        if (error || !data) return;
        employeeId = data.id;
      }
    }

    // 2. 头像（有待保存改动才调接口）
    if (pendingBlob.value || pendingRemoved.value) {
      const res = pendingBlob.value
        ? await fetchUploadEmployeeAvatar({ employeeId, file: pendingBlob.value })
        : await fetchDeleteEmployeeAvatar(employeeId);
      if (res.error || !res.data) {
        // 资料不回滚；抽屉保持打开，头像仍是「待保存」，可只重传头像
        const msg = readErrMsg(res.error) || $t('common.error');
        window.$message?.error($t('page.deptSkill.maintain.avatar.avatarFailed', { msg }));
        savedEmployeeId.value = employeeId;
        return;
      }
      window.$message?.success(
        pendingRemoved.value
          ? $t('page.deptSkill.maintain.avatar.savedAvatarRemoved')
          : $t('page.deptSkill.maintain.avatar.savedAvatarUpdated')
      );
    } else {
      window.$message?.success($t('page.deptSkill.maintain.avatar.savedProfile'));
    }

    closeDrawer();
    emit('submitted');
  } finally {
    submitting.value = false;
  }
}

/** 删除员工（同时删除其全部技能评估） */
const deleting = ref(false);

async function handleDelete() {
  if (!props.rowData) return;

  deleting.value = true;
  const { error } = await fetchDeleteSkillEmployee(props.rowData.id);
  deleting.value = false;

  if (!error) {
    window.$message?.success($t('common.deleteSuccess'));
    closeDrawer();
    emit('deleted', props.rowData.id);
  }
}

watch(visible, () => {
  if (visible.value) {
    handleInitModel();
    restoreValidation();
    discardAvatarPending();
  } else {
    // 取消或关闭：丢弃待保存的头像，不调接口
    discardAvatarPending();
  }
});
</script>

<template>
  <NDrawer v-model:show="visible" display-directive="show" :width="400">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" :label-width="80">
        <NFormItem :label="$t('page.deptSkill.common.avatar')" path="avatar">
          <div class="flex flex-col gap-8px">
            <div class="flex items-center gap-14px">
              <EmployeeAvatar
                :src="displayAvatar"
                :name="model.empName || props.rowData?.empName || ''"
                :emp-no="model.empNo || props.rowData?.empNo || ''"
                :size="80"
              />
              <div class="flex flex-col gap-6px">
                <div class="flex items-center gap-6px">
                  <NButton size="small" ghost @click="pickFile">
                    {{
                      displayAvatar
                        ? $t('page.deptSkill.maintain.avatar.change')
                        : $t('page.deptSkill.maintain.avatar.upload')
                    }}
                  </NButton>
                  <NTag v-if="avatarPending" type="warning" size="small">
                    {{ $t('page.deptSkill.maintain.avatar.pending') }}
                  </NTag>
                </div>
                <NPopconfirm v-if="canRemove" @positive-click="confirmRemove">
                  <template #trigger>
                    <NButton text type="error" size="small">
                      {{ $t('page.deptSkill.maintain.avatar.remove') }}
                    </NButton>
                  </template>
                  {{ $t('page.deptSkill.maintain.avatar.removeConfirm') }}
                </NPopconfirm>
                <span v-else-if="!displayAvatar" class="text-12px op-60">
                  {{ $t('page.deptSkill.maintain.avatar.defaultHint') }}
                </span>
              </div>
            </div>
            <span class="text-12px op-60 leading-18px">
              {{ $t('page.deptSkill.maintain.avatar.formatHint') }}
            </span>
            <NAlert v-if="avatarError" type="error" :show-icon="false" class="!py-4px !px-8px">
              {{ avatarError }}
            </NAlert>
          </div>
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.empNo')" path="empNo">
          <NInput v-model:value="model.empNo" :maxlength="30" placeholder="DEMO1001" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.empName')" path="empName">
          <NInput v-model:value="model.empName" :maxlength="30" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.dept')" path="deptId">
          <DeptTreeSelect v-model:value="deptIdModel" :options="props.departments" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.position')" path="position">
          <NInput v-model:value="model.position" :maxlength="30" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.hireDate')" path="hireDate">
          <NDatePicker v-model:value="model.hireDate" type="date" class="w-full" clearable />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.email')" path="email">
          <NInput v-model:value="model.email" :maxlength="50" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.phone')" path="phone">
          <NInput v-model:value="model.phone" :maxlength="20" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.status')" path="status">
          <NRadioGroup v-model:value="model.status">
            <NRadio v-for="item in skillStatusOptions" :key="item.value" :value="item.value" :label="$t(item.label)" />
          </NRadioGroup>
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.remark')" path="remark">
          <NInput v-model:value="model.remark" type="textarea" :rows="2" :maxlength="200" />
        </NFormItem>
      </NForm>
      <input
        ref="fileInputRef"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="hidden"
        @change="onFileChange"
      />
      <EmployeeAvatarCropper v-model:show="cropShow" :src="cropSrc" @confirm="onCropConfirm" />
      <template #footer>
        <div class="flex w-full items-center justify-between">
          <NPopconfirm v-if="isEdit && hasAuth('B_SKILL_EMP::BTN_DELETE')" @positive-click="handleDelete">
            <template #trigger>
              <NButton type="error" ghost :loading="deleting">{{ $t('common.delete') }}</NButton>
            </template>
            {{ $t('page.deptSkill.maintain.deleteEmployeeTip') }}
          </NPopconfirm>
          <span v-else />
          <NSpace :size="16">
            <NButton @click="closeDrawer">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" :loading="submitting" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
          </NSpace>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped></style>
