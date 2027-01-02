<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { userGenderOptions } from '@/constants/business';
import { REG_EMAIL, REG_PHONE } from '@/constants/reg';
import { validateAvatarFile } from '@/utils/avatar';
import type { AvatarValidateFail } from '@/utils/avatar';
import { fetchDeleteMyAvatar, fetchUpdateProfile, fetchUploadMyAvatar } from '@/service/api';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import { useNaiveForm } from '@/hooks/common/form';
import EmployeeAvatarCropper from '@/components/custom/employee-avatar-cropper.vue';
import EmployeeAvatar from '@/components/custom/employee-avatar.vue';

defineOptions({ name: 'UserCenterProfileEditModal' });

interface Props {
  profile: Api.Auth.UserProfile | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'submitted'): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', { default: false });

const { formRef, validate, restoreValidation } = useNaiveForm();
const { hasAuth } = useAuth();

type Model = {
  nickName: string;
  userGender: Api.SystemManage.UserGender | null;
  userPhone: string;
  userEmail: string;
};

const model = ref<Model>(createDefaultModel());
const submitting = ref(false);
const pendingBlob = ref<Blob | null>(null);
const pendingBlobUrl = ref('');
const pendingRemoved = ref(false);
const avatarError = ref<string | null>(null);
const cropShow = ref(false);
const cropSrc = ref('');
const fileInputRef = ref<HTMLInputElement | null>(null);

const originalAvatar = computed(() => props.profile?.avatarUrl ?? null);
const displayAvatar = computed(() => (pendingRemoved.value ? null : pendingBlobUrl.value || originalAvatar.value));
const canRemove = computed(() => Boolean(displayAvatar.value));
const avatarSeedName = computed(() => (model.value.nickName || props.profile?.userName || '').trim() || 'U');
const avatarSeedNo = computed(() => (props.profile?.userName || 'user').trim() || 'user');
const roleText = computed(() => (props.profile?.roleNames || []).filter(Boolean).join('、') || '—');

function createDefaultModel(): Model {
  return {
    nickName: '',
    userGender: null,
    userPhone: '',
    userEmail: ''
  };
}

function syncFromProfile() {
  const p = props.profile;
  model.value = {
    nickName: p?.nickName || '',
    userGender: (p?.userGender as Api.SystemManage.UserGender | null) || null,
    userPhone: p?.userPhone || '',
    userEmail: p?.userEmail || ''
  };
}

function discardAvatarPending() {
  if (pendingBlobUrl.value) URL.revokeObjectURL(pendingBlobUrl.value);
  pendingBlob.value = null;
  pendingBlobUrl.value = '';
  pendingRemoved.value = false;
  avatarError.value = null;
  cropShow.value = false;
  cropSrc.value = '';
  if (fileInputRef.value) fileInputRef.value.value = '';
}

function avatarFailMessage(fail: AvatarValidateFail) {
  switch (fail.reason) {
    case 'type':
      return $t('page.userCenter.avatar.errType', { type: fail.type });
    case 'size':
      return $t('page.userCenter.avatar.errOversize', { size: fail.mb });
    case 'small':
      return $t('page.userCenter.avatar.errTooSmall', { width: fail.width, height: fail.height });
    default:
      return $t('page.userCenter.avatar.errUnreadable');
  }
}

async function onPickFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  const result = await validateAvatarFile(file);
  if (!result.ok) {
    avatarError.value = avatarFailMessage(result);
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
  avatarError.value = null;
}

function closeModal() {
  visible.value = false;
}

const rules = computed(() => ({
  userPhone: [
    {
      validator: (_: unknown, value: string) => {
        const v = (value || '').trim();
        if (!v) return true;
        return REG_PHONE.test(v) ? true : new Error($t('form.phone.invalid'));
      },
      trigger: ['blur', 'input']
    }
  ],
  userEmail: [
    {
      validator: (_: unknown, value: string) => {
        const v = (value || '').trim();
        if (!v) return true;
        return REG_EMAIL.test(v) ? true : new Error($t('form.email.invalid'));
      },
      trigger: ['blur', 'input']
    }
  ]
}));

async function handleSubmit() {
  await validate();
  submitting.value = true;
  try {
    const { error } = await fetchUpdateProfile({
      nickName: model.value.nickName.trim(),
      userGender: model.value.userGender || '',
      userPhone: model.value.userPhone.trim(),
      userEmail: model.value.userEmail.trim()
    });
    if (error) return;

    if (pendingBlob.value || pendingRemoved.value) {
      const res = pendingBlob.value ? await fetchUploadMyAvatar(pendingBlob.value) : await fetchDeleteMyAvatar();
      if (res.error) {
        const msg = $t('common.error');
        window.$message?.error($t('page.userCenter.avatar.avatarFailed', { msg }));
        emit('submitted');
        closeModal();
        return;
      }
    }

    window.$message?.success($t('page.userCenter.profileSaved'));
    emit('submitted');
    closeModal();
  } finally {
    submitting.value = false;
  }
}

watch(visible, show => {
  if (show) {
    syncFromProfile();
    discardAvatarPending();
    restoreValidation();
  } else {
    discardAvatarPending();
  }
});
</script>

<template>
  <NModal
    v-model:show="visible"
    class="user-center-edit-modal w-648px max-w-92vw"
    preset="card"
    :title="$t('page.userCenter.editProfile')"
    :mask-closable="false"
    :auto-focus="false"
    :closable="false"
  >
    <div class="max-h-[70vh] overflow-y-auto pr-4px">
      <div class="mb-16px flex items-center gap-14px">
        <EmployeeAvatar :name="avatarSeedName" :emp-no="avatarSeedNo" :src="displayAvatar" :size="72" />
        <div class="flex flex-col gap-8px">
          <div class="flex flex-wrap gap-8px">
            <NButton
              v-if="hasAuth('B_USER_CENTER::BTN_UPLOAD_AVATAR')"
              round
              size="small"
              @click="fileInputRef?.click()"
            >
              {{ displayAvatar ? $t('page.userCenter.avatar.change') : $t('page.userCenter.avatar.upload') }}
            </NButton>
            <NButton
              v-if="canRemove && hasAuth('B_USER_CENTER::BTN_REMOVE_AVATAR')"
              round
              size="small"
              @click="confirmRemove"
            >
              {{ $t('page.userCenter.avatar.remove') }}
            </NButton>
          </div>
          <div class="text-12px text-[#636366] dark:text-[#98989D]">
            {{ $t('page.userCenter.avatar.formatHint') }}
          </div>
          <div v-if="avatarError" class="text-12px text-[#C41D1D] dark:text-[#FF7A73]">{{ avatarError }}</div>
        </div>
        <input
          ref="fileInputRef"
          class="hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          @change="onPickFile"
        />
      </div>

      <NForm
        ref="formRef"
        :model="model"
        :rules="rules"
        label-placement="left"
        label-width="108"
        require-mark-placement="right-hanging"
      >
        <NFormItem :label="$t('page.userCenter.userName')">
          <div class="w-full">
            <NInput :value="profile?.userName || ''" disabled />
            <div class="mt-4px text-12px text-[#636366] dark:text-[#98989D]">
              {{ $t('page.userCenter.userNameHint') }}
            </div>
          </div>
        </NFormItem>
        <NFormItem :label="$t('page.userCenter.pmsUserId')">
          <div class="w-full">
            <NInput :value="profile?.pmsUserId || ''" disabled />
            <div class="mt-4px text-12px text-[#636366] dark:text-[#98989D]">
              {{ $t('page.userCenter.pmsUserIdHint') }}
            </div>
          </div>
        </NFormItem>
        <NFormItem :label="$t('page.userCenter.nickName')" path="nickName">
          <NInput v-model:value="model.nickName" :placeholder="$t('page.userCenter.form.nickName')" />
        </NFormItem>
        <NFormItem :label="$t('page.userCenter.userGender')">
          <NRadioGroup v-model:value="model.userGender">
            <NRadio v-for="item in userGenderOptions" :key="item.value" :value="item.value" :label="$t(item.label)" />
          </NRadioGroup>
        </NFormItem>
        <NFormItem :label="$t('page.userCenter.userPhone')" path="userPhone">
          <NInput v-model:value="model.userPhone" :placeholder="$t('page.userCenter.form.userPhone')" />
        </NFormItem>
        <NFormItem :label="$t('page.userCenter.userEmail')" path="userEmail">
          <NInput v-model:value="model.userEmail" :placeholder="$t('page.userCenter.form.userEmail')" />
        </NFormItem>
        <NFormItem :label="$t('page.userCenter.userRole')">
          <div class="w-full">
            <NInput :value="roleText" disabled />
            <div class="mt-4px text-12px text-[#636366] dark:text-[#98989D]">
              {{ $t('page.userCenter.userRoleHint') }}
            </div>
          </div>
        </NFormItem>
      </NForm>
    </div>

    <template #footer>
      <div class="flex justify-end gap-8px">
        <NButton round :disabled="submitting" @click="closeModal">{{ $t('common.cancel') }}</NButton>
        <NButton round type="primary" :loading="submitting" @click="handleSubmit">{{ $t('common.save') }}</NButton>
      </div>
    </template>
  </NModal>

  <EmployeeAvatarCropper v-model:show="cropShow" :src="cropSrc" @confirm="onCropConfirm" />
</template>

<style scoped>
.user-center-edit-modal :deep(.n-card) {
  border-radius: 16px;
}
.user-center-edit-modal :deep(.n-card-header) {
  padding-bottom: 4px;
}
</style>
