<script setup lang="ts">
import { ref, watch } from 'vue';

defineOptions({ name: 'ConfirmPasswordModal' });

interface Props {
  /** 说明文案（按操作类型由父组件传入完整中文说明） */
  body: string;
  /** 主按钮文案 */
  okText?: string;
  /** 后端执行更新时，弹窗内只读展示的命令列表 */
  commands?: string[];
  /** E6002 校验失败时由父组件传入的错误信息，弹窗内展示并清空密码 */
  error?: string | null;
  /** 提交请求进行中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  okText: '',
  commands: () => [],
  error: null,
  loading: false
});

interface Emits {
  (e: 'confirm', password: string): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('show', { default: false });

const password = ref('');

watch(visible, val => {
  if (val) {
    password.value = '';
  }
});

watch(
  () => props.error,
  () => {
    if (props.error) {
      password.value = '';
    }
  }
);

function handleClose() {
  visible.value = false;
}

function handleSubmit() {
  if (!password.value) return;
  // 父组件在完成请求后关闭弹窗；E6002 时通过 error prop 在弹窗内提示并清空密码
  emit('confirm', password.value);
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="$t('page.manage.onlineUpdate.confirm.title')"
    class="w-560px"
    :mask-closable="false"
    :close-on-esc="false"
  >
    <NForm :show-feedback="false">
      <div class="mb-12px text-13px whitespace-pre-wrap">{{ body }}</div>
      <div v-if="commands.length" class="mb-12px rounded-4px bg-gray-100 p-12px dark:bg-dark">
        <div v-for="cmd in commands" :key="cmd" class="font-mono text-13px">{{ cmd }}</div>
      </div>
      <NFormItem :label="$t('page.manage.onlineUpdate.confirm.password')">
        <NInput
          v-model:value="password"
          type="password"
          show-password-on="click"
          :placeholder="$t('page.manage.onlineUpdate.confirm.password')"
        />
      </NFormItem>
      <NAlert v-if="error" type="error" class="mb-12px">{{ error }}</NAlert>
      <div class="text-12px text-gray-400">{{ $t('page.manage.onlineUpdate.footer.httpsHint') }}</div>
    </NForm>
    <template #footer>
      <NSpace justify="end" :size="16">
        <NButton @click="handleClose">{{ $t('page.manage.onlineUpdate.confirm.cancel') }}</NButton>
        <NButton type="primary" :loading="loading" :disabled="!password" @click="handleSubmit">
          {{ okText || $t('page.manage.onlineUpdate.confirm.title') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
