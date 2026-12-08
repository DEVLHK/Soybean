<script setup lang="ts">
import { ref, watch } from 'vue';
import { $t } from '@/locales';

defineOptions({ name: 'PlanOverrideModal' });

interface Props {
  /** 阻断说明（流转不合规 / 前置未完成） */
  blockReason: string;
  /** 形如「将把 T01 从「未开始」改为「待验收」」 */
  actionText: string;
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false });

interface Emits {
  (e: 'confirm', reason: string): void;
  (e: 'cancel'): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('show', { default: false });
const reason = ref('');

watch(visible, val => {
  if (val) {
    reason.value = '';
  }
});

function handleConfirm() {
  if (!reason.value.trim()) return;
  emit('confirm', reason.value.trim());
  visible.value = false;
}

function handleCancel() {
  visible.value = false;
  emit('cancel');
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    class="w-480px"
    :title="$t('page.projectManage.projectPlan.override.title')"
  >
    <NAlert type="warning" class="mb-12px">{{ blockReason }}</NAlert>
    <div class="mb-12px text-13px">{{ actionText }}</div>
    <NFormItem :label="$t('page.projectManage.projectPlan.override.reason')" :show-feedback="false">
      <NInput
        v-model:value="reason"
        type="textarea"
        :rows="3"
        maxlength="500"
        show-count
        :placeholder="$t('page.projectManage.projectPlan.override.hint')"
      />
    </NFormItem>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('page.projectManage.projectPlan.common.cancel') }}</NButton>
        <NButton type="warning" :disabled="!reason.trim()" :loading="props.loading" @click="handleConfirm">
          {{ $t('page.projectManage.projectPlan.override.confirm') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
