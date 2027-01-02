<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import {
  fetchForgotPasswordResetPassword,
  fetchForgotPasswordSendOtp,
  fetchForgotPasswordVerifyOtp
} from '@/service/api';
import { $t } from '@/locales';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import { useRouterPush } from '@/hooks/common/router';

defineOptions({
  name: 'ResetPwd'
});

type Step = 'account' | 'otp' | 'password' | 'done';

const { toggleLoginModule } = useRouterPush();
const { formRef, validate, restoreValidation } = useNaiveForm();

const step = ref<Step>('account');
const loading = ref(false);
const formError = ref('');
const requestId = ref('');
const maskedEmail = ref('');
const resetToken = ref('');

const accountModel = reactive({
  userName: '',
  email: ''
});

const otpModel = reactive({
  otp: ''
});

const passwordModel = reactive({
  password: '',
  confirmPassword: ''
});

const accountRules = computed(() => {
  const { formRules } = useFormRules();
  return {
    userName: formRules.userName,
    email: formRules.email
  };
});

const otpRules = computed(() => {
  const { formRules } = useFormRules();
  return {
    otp: formRules.code
  };
});

const passwordRules = computed(() => {
  const { formRules, createConfirmPwdRule } = useFormRules();
  return {
    password: formRules.pwd,
    confirmPassword: createConfirmPwdRule(passwordModel.password)
  };
});

const currentRules = computed(() => {
  if (step.value === 'account') return accountRules.value;
  if (step.value === 'otp') return otpRules.value;
  if (step.value === 'password') return passwordRules.value;
  return {};
});

const currentModel = computed(() => {
  if (step.value === 'account') return accountModel;
  if (step.value === 'otp') return otpModel;
  return passwordModel;
});

function clearError() {
  formError.value = '';
}

function backendMsg(error: unknown, fallback: string) {
  const err = error as { message?: string; response?: { data?: { msg?: string } } } | null;
  return err?.response?.data?.msg || err?.message || fallback;
}

async function sendOtpRequest() {
  loading.value = true;
  try {
    const { data, error } = await fetchForgotPasswordSendOtp({
      userName: accountModel.userName.trim(),
      email: accountModel.email.trim()
    });
    if (error) {
      formError.value = backendMsg(error, $t('page.login.resetPwd.sendFailed'));
      return;
    }
    requestId.value = data.requestId;
    maskedEmail.value = data.maskedEmail;
    otpModel.otp = '';
    resetToken.value = '';
    step.value = 'otp';
    await restoreValidation();
  } finally {
    loading.value = false;
  }
}

async function handleSendOtp() {
  clearError();
  await validate();
  await sendOtpRequest();
}

async function handleResendOtp() {
  clearError();
  await sendOtpRequest();
}

async function handleVerifyOtp() {
  clearError();
  await validate();
  loading.value = true;
  try {
    const { data, error } = await fetchForgotPasswordVerifyOtp({
      requestId: requestId.value,
      otp: otpModel.otp.trim()
    });
    if (error) {
      formError.value = backendMsg(error, $t('page.login.resetPwd.otpInvalid'));
      return;
    }
    resetToken.value = data.resetToken;
    passwordModel.password = '';
    passwordModel.confirmPassword = '';
    step.value = 'password';
    await restoreValidation();
  } finally {
    loading.value = false;
  }
}

async function handleResetPassword() {
  clearError();
  await validate();
  loading.value = true;
  try {
    const { error } = await fetchForgotPasswordResetPassword({
      resetToken: resetToken.value,
      password: passwordModel.password,
      confirmPassword: passwordModel.confirmPassword
    });
    if (error) {
      formError.value = backendMsg(error, $t('page.login.resetPwd.resetFailed'));
      return;
    }
    step.value = 'done';
  } finally {
    loading.value = false;
  }
}

async function handleSubmit() {
  if (step.value === 'account') {
    await handleSendOtp();
    return;
  }
  if (step.value === 'otp') {
    await handleVerifyOtp();
    return;
  }
  if (step.value === 'password') {
    await handleResetPassword();
  }
}

function backToAccount() {
  clearError();
  step.value = 'account';
  otpModel.otp = '';
  resetToken.value = '';
}

function backToLogin() {
  toggleLoginModule('pwd-login');
}
</script>

<template>
  <div class="w-full">
    <template v-if="step === 'done'">
      <div class="text-15px text-primary font-600">{{ $t('page.login.resetPwd.successTitle') }}</div>
      <div class="mb-18px mt-8px text-13px text-#767c82 leading-relaxed">
        {{ $t('page.login.resetPwd.successDesc') }}
      </div>
      <NButton type="primary" size="large" round block @click="backToLogin">
        {{ $t('page.login.resetPwd.backToLogin') }}
      </NButton>
    </template>

    <NForm
      v-else
      ref="formRef"
      :model="currentModel"
      :rules="currentRules"
      size="large"
      :show-label="false"
      @keyup.enter="handleSubmit"
    >
      <template v-if="step === 'account'">
        <NFormItem path="userName">
          <NInput v-model:value="accountModel.userName" :placeholder="$t('page.login.common.userNamePlaceholder')" />
        </NFormItem>
        <NFormItem path="email">
          <NInput v-model:value="accountModel.email" :placeholder="$t('page.login.resetPwd.emailPlaceholder')" />
        </NFormItem>
      </template>

      <template v-else-if="step === 'otp'">
        <div class="mb-16px text-13px text-#767c82 leading-relaxed">
          {{ $t('page.login.resetPwd.otpSent', { email: maskedEmail }) }}
        </div>
        <NFormItem path="otp">
          <NInput v-model:value="otpModel.otp" :placeholder="$t('page.login.resetPwd.otpPlaceholder')" />
        </NFormItem>
      </template>

      <template v-else>
        <NFormItem path="password">
          <NInput
            v-model:value="passwordModel.password"
            type="password"
            show-password-on="click"
            :placeholder="$t('page.login.common.passwordPlaceholder')"
          />
        </NFormItem>
        <NFormItem path="confirmPassword">
          <NInput
            v-model:value="passwordModel.confirmPassword"
            type="password"
            show-password-on="click"
            :placeholder="$t('page.login.common.confirmPasswordPlaceholder')"
          />
        </NFormItem>
      </template>

      <div v-if="formError" class="mb-12px text-13px text-error">{{ formError }}</div>

      <NSpace vertical :size="12" class="w-full">
        <NButton type="primary" size="large" round block :loading="loading" @click="handleSubmit">
          <template v-if="step === 'account'">{{ $t('page.login.resetPwd.sendOtp') }}</template>
          <template v-else-if="step === 'otp'">{{ $t('page.login.resetPwd.verify') }}</template>
          <template v-else>{{ $t('common.confirm') }}</template>
        </NButton>

        <NButton v-if="step === 'otp'" size="large" round block :disabled="loading" @click="handleResendOtp">
          {{ $t('page.login.resetPwd.resend') }}
        </NButton>

        <NButton size="large" round block :disabled="loading" @click="step === 'otp' ? backToAccount() : backToLogin()">
          {{ $t('page.login.common.back') }}
        </NButton>
      </NSpace>
    </NForm>
  </div>
</template>

<style scoped></style>
