<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { jsonClone } from '@sa/utils';
import { enableStatusOptions, userGenderOptions } from '@/constants/business';
import { validateAvatarFile } from '@/utils/avatar';
import type { AvatarValidateFail } from '@/utils/avatar';
import {
  fetchAddUser,
  fetchDeleteUserAvatar,
  fetchGetAllRoles,
  fetchUpdateUser,
  fetchUploadUserAvatar
} from '@/service/api';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import EmployeeAvatarCropper from '@/components/custom/employee-avatar-cropper.vue';
import EmployeeAvatar from '@/components/custom/employee-avatar.vue';

defineOptions({
  name: 'UserOperateDrawer'
});

interface Props {
  /** the type of operation */
  operateType: NaiveUI.TableOperateType;
  /** the edit row data */
  rowData?: Api.SystemManage.User | null;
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
const { defaultRequiredRule, formRules, createConfirmPwdRule } = useFormRules();
const { hasAuth } = useAuth();

const title = computed(() => {
  const titles: Record<NaiveUI.TableOperateType, string> = {
    add: $t('page.manage.user.addUser'),
    edit: $t('page.manage.user.editUser')
  };
  return titles[props.operateType];
});

type PasswordInitMode = Api.SystemManage.UserPasswordInitMode;

type Model = Pick<
  Api.SystemManage.User,
  'userName' | 'pmsUserId' | 'userGender' | 'nickName' | 'userPhone' | 'userEmail' | 'userRoles' | 'status'
> & {
  passwordInitMode: PasswordInitMode;
  password: string;
  confirmPassword: string;
};

const model = ref(createDefaultModel());
const pmsUserIdEditable = ref(false);
const submitting = ref(false);
const savedUserId = ref<number | null>(null);

const pendingBlob = ref<Blob | null>(null);
const pendingBlobUrl = ref('');
const pendingRemoved = ref(false);
const avatarError = ref<string | null>(null);
const cropShow = ref(false);
const cropSrc = ref('');
const fileInputRef = ref<HTMLInputElement | null>(null);

const isEdit = computed(() => props.operateType === 'edit');
const isManualPassword = computed(() => model.value.passwordInitMode === 'manual');
const isEmailPassword = computed(() => model.value.passwordInitMode === 'email');
const emailMissingForSend = computed(() => isEmailPassword.value && !(model.value.userEmail || '').trim());
const hasUserEmail = computed(() => Boolean((model.value.userEmail || '').trim()));

const originalAvatar = computed(() => props.rowData?.avatarUrl ?? null);
const displayAvatar = computed(() => (pendingRemoved.value ? null : pendingBlobUrl.value || originalAvatar.value));
const avatarPending = computed(() => Boolean(pendingBlob.value) || pendingRemoved.value);
const canRemove = computed(() => Boolean(originalAvatar.value) && !pendingRemoved.value);
const avatarSeedName = computed(() => (model.value.nickName || model.value.userName || '').trim() || 'U');
const avatarSeedNo = computed(() => (model.value.userName || model.value.pmsUserId || 'user').trim() || 'user');

function createDefaultModel(): Model {
  return {
    userName: '',
    pmsUserId: '',
    userGender: null,
    nickName: '',
    userPhone: '',
    userEmail: '',
    userRoles: [],
    status: '1',
    passwordInitMode: 'manual',
    password: '',
    confirmPassword: ''
  };
}

type RuleKey = Extract<keyof Model, 'userName' | 'status' | 'password' | 'confirmPassword' | 'userRoles'>;

const rules = computed<Record<RuleKey, App.Global.FormRule[]>>(() => {
  const base: Record<RuleKey, App.Global.FormRule[]> = {
    userName: formRules.userName,
    status: [defaultRequiredRule],
    userRoles: [
      {
        type: 'array',
        required: true,
        min: 1,
        message: $t('page.manage.user.form.userRole'),
        trigger: ['change', 'blur']
      }
    ],
    password: [],
    confirmPassword: []
  };

  if (!isEdit.value && isManualPassword.value) {
    base.password = formRules.pwd;
    base.confirmPassword = createConfirmPwdRule(() => model.value.password);
  }

  return base;
});

const roleOptions = ref<CommonType.Option<string>[]>([]);

async function getRoleOptions() {
  const { error, data } = await fetchGetAllRoles();

  if (!error) {
    const options = data.map(item => ({
      label: item.roleName,
      value: item.roleCode
    }));

    const userRoleOptions = model.value.userRoles.map(item => ({
      label: item,
      value: item
    }));

    roleOptions.value = [...userRoleOptions, ...options];
  }
}

function discardAvatarPending() {
  if (pendingBlobUrl.value) URL.revokeObjectURL(pendingBlobUrl.value);
  if (cropSrc.value) URL.revokeObjectURL(cropSrc.value);
  pendingBlob.value = null;
  pendingBlobUrl.value = '';
  pendingRemoved.value = false;
  avatarError.value = null;
  cropShow.value = false;
  cropSrc.value = '';
  savedUserId.value = null;
}

function pickFile() {
  fileInputRef.value?.click();
}

function i18nFail(fail: AvatarValidateFail): string {
  switch (fail.reason) {
    case 'type':
      return $t('page.manage.user.avatar.errType', { type: fail.type });
    case 'size':
      return $t('page.manage.user.avatar.errOversize', { size: fail.mb });
    case 'small':
      return $t('page.manage.user.avatar.errTooSmall', { width: fail.width, height: fail.height });
    default:
      return $t('page.manage.user.avatar.errUnreadable');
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

function syncPmsFromUserName() {
  if (!pmsUserIdEditable.value) {
    model.value.pmsUserId = model.value.userName || '';
  }
}

function applyPmsEditState(stored: string | null | undefined, userName: string) {
  const name = (userName || '').trim();
  const value = stored == null ? '' : String(stored).trim();
  if (!value) {
    pmsUserIdEditable.value = true;
    model.value.pmsUserId = '';
    return;
  }
  if (value === name) {
    pmsUserIdEditable.value = false;
    model.value.pmsUserId = name;
    return;
  }
  pmsUserIdEditable.value = true;
  model.value.pmsUserId = value;
}

function handleInitModel() {
  model.value = createDefaultModel();
  pmsUserIdEditable.value = false;
  discardAvatarPending();

  if (props.operateType === 'edit' && props.rowData) {
    Object.assign(model.value, jsonClone(props.rowData));
    model.value.passwordInitMode = 'manual';
    model.value.password = '';
    model.value.confirmPassword = '';
    applyPmsEditState(props.rowData.pmsUserId, props.rowData.userName);
  } else {
    model.value.pmsUserId = '';
    pmsUserIdEditable.value = false;
  }
}

function closeDrawer() {
  visible.value = false;
}

function readErrMsg(error: unknown): string | null {
  return (error as { response?: { data?: { msg?: string } } } | null)?.response?.data?.msg ?? null;
}

function resolvePmsUserIdForSubmit(): string | null {
  if (!pmsUserIdEditable.value) {
    return (model.value.userName || '').trim() || null;
  }
  const value = (model.value.pmsUserId || '').trim();
  return value || null;
}

async function handleSubmit() {
  await validate();

  if (!isEdit.value && isEmailPassword.value && !(model.value.userEmail || '').trim()) {
    window.$message?.error($t('page.manage.user.passwordInit.emailRequired'));
    return;
  }

  submitting.value = true;
  try {
    const { password, confirmPassword, passwordInitMode, ...rest } = model.value;
    const pmsUserId = resolvePmsUserIdForSubmit();
    let userId = savedUserId.value;

    if (!userId) {
      if (isEdit.value) {
        const { error } = await fetchUpdateUser({
          ...rest,
          pmsUserId,
          id: props.rowData!.id
        });
        if (error) return;
        userId = props.rowData!.id;
      } else {
        const { data, error } = await fetchAddUser({
          ...rest,
          pmsUserId,
          passwordInitMode,
          password: passwordInitMode === 'manual' ? password : undefined,
          confirmPassword: passwordInitMode === 'manual' ? confirmPassword : undefined
        });
        if (error || !data) return;
        userId = data.id;
      }
    }

    if (pendingBlob.value || pendingRemoved.value) {
      const res = pendingBlob.value
        ? await fetchUploadUserAvatar({ userId, file: pendingBlob.value })
        : await fetchDeleteUserAvatar(userId);
      if (res.error || !res.data) {
        const msg = readErrMsg(res.error) || $t('common.error');
        window.$message?.error($t('page.manage.user.avatar.avatarFailed', { msg }));
        savedUserId.value = userId;
        return;
      }
      window.$message?.success(
        pendingRemoved.value
          ? $t('page.manage.user.avatar.savedAvatarRemoved')
          : $t('page.manage.user.avatar.savedAvatarUpdated')
      );
    } else {
      window.$message?.success($t(props.operateType === 'add' ? 'common.addSuccess' : 'common.updateSuccess'));
    }

    closeDrawer();
    emit('submitted');
  } finally {
    submitting.value = false;
  }
}

watch(visible, () => {
  if (visible.value) {
    handleInitModel();
    restoreValidation();
    getRoleOptions();
  } else {
    discardAvatarPending();
  }
});

watch(
  () => model.value.userName,
  () => {
    syncPmsFromUserName();
  }
);

watch(pmsUserIdEditable, editable => {
  if (!editable) {
    model.value.pmsUserId = model.value.userName || '';
  }
});

watch(
  () => model.value.userEmail,
  email => {
    if (!(email || '').trim() && model.value.passwordInitMode === 'email') {
      model.value.passwordInitMode = 'manual';
    }
  }
);

watch(
  () => model.value.passwordInitMode,
  mode => {
    if (mode === 'email') {
      model.value.password = '';
      model.value.confirmPassword = '';
    }
  }
);
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="title"
    class="add-user-modal w-648px max-w-92vw"
    :mask-closable="false"
    :bordered="false"
  >
    <NForm ref="formRef" :model="model" :rules="rules">
      <NFormItem :label="$t('page.manage.user.avatar.label')" path="avatar">
        <div class="flex flex-col gap-8px">
          <div class="flex items-center gap-12px">
            <EmployeeAvatar :src="displayAvatar" :name="avatarSeedName" :emp-no="avatarSeedNo" :size="64" previewable />
            <div class="flex flex-col gap-6px">
              <div class="flex items-center gap-8px flex-wrap">
                <NButton v-if="hasAuth('B_USER::BTN_UPLOAD_AVATAR')" size="small" secondary @click="pickFile">
                  {{ displayAvatar ? $t('page.manage.user.avatar.change') : $t('page.manage.user.avatar.upload') }}
                </NButton>
                <NTag v-if="avatarPending" type="warning" size="small">
                  {{ $t('page.manage.user.avatar.pending') }}
                </NTag>
                <NPopconfirm v-if="canRemove && hasAuth('B_USER::BTN_REMOVE_AVATAR')" @positive-click="confirmRemove">
                  <template #trigger>
                    <NButton size="small" quaternary type="error">
                      {{ $t('page.manage.user.avatar.remove') }}
                    </NButton>
                  </template>
                  {{ $t('page.manage.user.avatar.removeConfirm') }}
                </NPopconfirm>
                <span v-else-if="!displayAvatar" class="text-12px op-60">
                  {{ $t('page.manage.user.avatar.defaultHint') }}
                </span>
              </div>
              <div class="text-12px op-60">{{ $t('page.manage.user.avatar.formatHint') }}</div>
            </div>
          </div>
          <NAlert v-if="avatarError" type="error" :show-icon="false" class="!py-4px !px-8px">
            {{ avatarError }}
          </NAlert>
          <input
            ref="fileInputRef"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="hidden"
            @change="onFileChange"
          />
        </div>
      </NFormItem>

      <NFormItem :label="$t('page.manage.user.userName')" path="userName">
        <NInput v-model:value="model.userName" :disabled="isEdit" :placeholder="$t('page.manage.user.form.userName')" />
      </NFormItem>

      <NFormItem :label="$t('page.manage.user.pmsUserId')" path="pmsUserId">
        <div class="flex items-center gap-12px w-full">
          <NInput
            v-model:value="model.pmsUserId"
            class="flex-1"
            :disabled="!pmsUserIdEditable"
            :placeholder="$t('page.manage.user.form.pmsUserId')"
            :maxlength="60"
          />
          <div class="flex items-center gap-8px shrink-0">
            <span class="text-12px op-60 whitespace-nowrap">{{ $t('page.manage.user.pmsUserIdUnlock') }}</span>
            <NSwitch v-model:value="pmsUserIdEditable" size="small" />
          </div>
        </div>
      </NFormItem>

      <NFormItem :label="$t('page.manage.user.nickName')" path="nickName">
        <NInput v-model:value="model.nickName" :placeholder="$t('page.manage.user.form.nickName')" />
      </NFormItem>
      <NFormItem :label="$t('page.manage.user.userGender')">
        <NRadioGroup v-model:value="model.userGender">
          <NRadio v-for="item in userGenderOptions" :key="item.value" :value="item.value" :label="$t(item.label)" />
        </NRadioGroup>
      </NFormItem>
      <NFormItem :label="$t('page.manage.user.userPhone')" path="userPhone">
        <NInput v-model:value="model.userPhone" :placeholder="$t('page.manage.user.form.userPhone')" />
      </NFormItem>
      <NFormItem :label="$t('page.manage.user.userEmail')" path="userEmail">
        <NInput v-model:value="model.userEmail" :placeholder="$t('page.manage.user.form.userEmail')" />
      </NFormItem>
      <NFormItem v-if="!isEdit" :label="$t('page.manage.user.passwordInit.label')">
        <NRadioGroup v-model:value="model.passwordInitMode">
          <NRadio value="manual" :label="$t('page.manage.user.passwordInit.manual')" />
          <NRadio value="email" :disabled="!hasUserEmail" :label="$t('page.manage.user.passwordInit.email')" />
        </NRadioGroup>
      </NFormItem>
      <NFormItem v-if="!isEdit && isManualPassword" :label="$t('page.manage.user.userPassword')" path="password">
        <NInput
          v-model:value="model.password"
          type="password"
          show-password-on="click"
          :placeholder="$t('page.manage.user.form.userPassword')"
        />
      </NFormItem>
      <NFormItem
        v-if="!isEdit && isManualPassword"
        :label="$t('page.manage.user.confirmPassword')"
        path="confirmPassword"
      >
        <NInput
          v-model:value="model.confirmPassword"
          type="password"
          show-password-on="click"
          :placeholder="$t('page.manage.user.form.confirmPassword')"
        />
      </NFormItem>
      <NAlert v-if="!isEdit && emailMissingForSend" type="warning" :show-icon="false" class="mb-12px !py-6px !px-10px">
        {{ $t('page.manage.user.passwordInit.emailRequired') }}
      </NAlert>
      <NFormItem :label="$t('page.manage.user.userStatus')" path="status">
        <NRadioGroup v-model:value="model.status">
          <NRadio v-for="item in enableStatusOptions" :key="item.value" :value="item.value" :label="$t(item.label)" />
        </NRadioGroup>
      </NFormItem>
      <NFormItem :label="$t('page.manage.user.userRole')" path="userRoles">
        <NSelect
          v-model:value="model.userRoles"
          multiple
          :options="roleOptions"
          :placeholder="$t('page.manage.user.form.userRole')"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end" :size="16">
        <NButton :disabled="submitting" @click="closeDrawer">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
      </NSpace>
    </template>

    <EmployeeAvatarCropper v-model:show="cropShow" :src="cropSrc" @confirm="onCropConfirm" />
  </NModal>
</template>

<style scoped>
.add-user-modal {
  max-height: 85vh;
  display: flex;
  flex-direction: column;
}
.add-user-modal :deep(.n-card-content),
.add-user-modal.n-card > .n-card-content {
  overflow: auto;
  min-height: 0;
  flex: 1 1 auto;
}
.add-user-modal :deep(.n-card-header) {
  padding-top: 14px;
  padding-bottom: 10px;
}
.add-user-modal :deep(.n-card-content) {
  padding-top: 8px;
  padding-bottom: 4px;
}
.add-user-modal :deep(.n-card__footer) {
  padding-top: 8px;
  padding-bottom: 12px;
}
.add-user-modal :deep(.n-form-item) {
  --n-feedback-height: 10px;
}
.add-user-modal :deep(.n-form-item-label) {
  padding-bottom: 2px;
}
</style>

<style>
.n-card.add-user-modal {
  height: auto !important;
  max-height: 85vh !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
}
.n-card.add-user-modal > .n-card-content {
  overflow: auto !important;
  min-height: 0 !important;
  flex: 1 1 auto !important;
}
</style>
