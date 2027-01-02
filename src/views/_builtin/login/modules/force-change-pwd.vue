<script setup lang="ts">
import { computed, reactive } from 'vue';
import { localStg } from '@/utils/storage';
import { fetchForceChangePassword } from '@/service/api';
import { $t } from '@/locales';
import { useAuthStore } from '@/store/modules/auth';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import { useRouterPush } from '@/hooks/common/router';

defineOptions({
  name: 'ForceChangePwd'
});

const authStore = useAuthStore();
const { toggleLoginModule } = useRouterPush();
const { formRef, validate } = useNaiveForm();

interface FormModel {
  password: string;
  confirmPassword: string;
}

const model: FormModel = reactive({
  password: '',
  confirmPassword: ''
});

const loading = reactive({ submit: false });

const rules = computed(() => {
  const { formRules, createConfirmPwdRule } = useFormRules();
  return {
    password: formRules.pwd,
    confirmPassword: createConfirmPwdRule(() => model.password)
  };
});

async function handleSubmit() {
  await validate();
  loading.submit = true;
  try {
    const { error } = await fetchForceChangePassword({
      password: model.password,
      confirmPassword: model.confirmPassword
    });
    if (!error) {
      localStg.remove('mustChangePassword');
      window.$message?.success($t('page.login.forceChangePwd.success'));
      await authStore.afterForceChangePassword();
    }
  } finally {
    loading.submit = false;
  }
}

async function handleLogout() {
  await authStore.resetStore();
  await toggleLoginModule('pwd-login');
}
</script>

<template>
  <NForm ref="formRef" :model="model" :rules="rules" size="large" :show-label="false" @keyup.enter="handleSubmit">
    <NAlert type="warning" :bordered="false" class="mb-16px">
      {{ $t('page.login.forceChangePwd.hint') }}
    </NAlert>
    <NFormItem path="password">
      <NInput
        v-model:value="model.password"
        type="password"
        show-password-on="click"
        :placeholder="$t('page.login.forceChangePwd.passwordPlaceholder')"
      />
    </NFormItem>
    <NFormItem path="confirmPassword">
      <NInput
        v-model:value="model.confirmPassword"
        type="password"
        show-password-on="click"
        :placeholder="$t('page.login.common.confirmPasswordPlaceholder')"
      />
    </NFormItem>
    <NSpace vertical :size="16">
      <NButton type="primary" size="large" round block :loading="loading.submit" @click="handleSubmit">
        {{ $t('page.login.forceChangePwd.submit') }}
      </NButton>
      <NButton size="large" round block quaternary @click="handleLogout">
        {{ $t('page.login.forceChangePwd.logout') }}
      </NButton>
    </NSpace>
  </NForm>
</template>

<style scoped></style>
