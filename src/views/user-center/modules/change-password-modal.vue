<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { fetchChangePassword } from '@/service/api';
import { $t } from '@/locales';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';

defineOptions({ name: 'UserCenterChangePasswordModal' });

const visible = defineModel<boolean>('visible', { default: false });

const { formRef, validate, restoreValidation } = useNaiveForm();

type Model = {
  currentPassword: string;
  password: string;
  confirmPassword: string;
};

const model = ref<Model>({
  currentPassword: '',
  password: '',
  confirmPassword: ''
});
const submitting = ref(false);

const rules = computed(() => {
  const { formRules, createRequiredRule, createConfirmPwdRule } = useFormRules();
  return {
    currentPassword: [createRequiredRule($t('page.userCenter.password.currentRequired'))],
    password: formRules.pwd,
    confirmPassword: createConfirmPwdRule(computed(() => model.value.password))
  };
});

function resetModel() {
  model.value = {
    currentPassword: '',
    password: '',
    confirmPassword: ''
  };
}

function closeModal() {
  visible.value = false;
}

async function handleSubmit() {
  await validate();
  submitting.value = true;
  try {
    const { error } = await fetchChangePassword({
      currentPassword: model.value.currentPassword,
      password: model.value.password,
      confirmPassword: model.value.confirmPassword
    });
    if (error) return;
    window.$message?.success($t('page.userCenter.password.success'));
    closeModal();
  } finally {
    submitting.value = false;
  }
}

watch(visible, show => {
  if (show) {
    resetModel();
    restoreValidation();
  }
});
</script>

<template>
  <NModal
    v-model:show="visible"
    class="user-center-pwd-modal w-520px max-w-92vw"
    preset="card"
    :title="$t('page.userCenter.changePassword')"
    :mask-closable="false"
    :auto-focus="false"
    :closable="false"
  >
    <div class="mb-12px text-12px leading-5 text-[#636366] dark:text-[#98989D]">
      {{ $t('page.userCenter.password.hint') }}
    </div>
    <NForm
      ref="formRef"
      :model="model"
      :rules="rules"
      label-placement="left"
      label-width="108"
      require-mark-placement="right-hanging"
    >
      <NFormItem :label="$t('page.userCenter.password.current')" path="currentPassword">
        <NInput
          v-model:value="model.currentPassword"
          type="password"
          show-password-on="click"
          :placeholder="$t('page.userCenter.password.currentPlaceholder')"
        />
      </NFormItem>
      <NFormItem :label="$t('page.userCenter.password.next')" path="password">
        <div class="w-full">
          <NInput
            v-model:value="model.password"
            type="password"
            show-password-on="click"
            :placeholder="$t('page.userCenter.password.nextPlaceholder')"
          />
          <div class="mt-4px text-12px text-[#636366] dark:text-[#98989D]">
            {{ $t('page.userCenter.password.ruleHint') }}
          </div>
        </div>
      </NFormItem>
      <NFormItem :label="$t('page.userCenter.password.confirm')" path="confirmPassword">
        <NInput
          v-model:value="model.confirmPassword"
          type="password"
          show-password-on="click"
          :placeholder="$t('page.userCenter.password.confirmPlaceholder')"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <div class="flex justify-end gap-8px">
        <NButton round :disabled="submitting" @click="closeModal">{{ $t('common.cancel') }}</NButton>
        <NButton round type="primary" :loading="submitting" @click="handleSubmit">
          {{ $t('page.userCenter.password.submit') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.user-center-pwd-modal :deep(.n-card) {
  border-radius: 16px;
}
</style>
