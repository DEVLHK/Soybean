<script setup lang="ts">
import { ref, watch } from 'vue';
import { fetchAssignBugs } from '@/service/api';
import { useNaiveForm } from '@/hooks/common/form';

defineOptions({
  name: 'BugAssignOperateModal'
});

interface Props {
  /** 待指派的缺陷号（来自列表勾选或失败明细重指派） */
  bugIds: number[];
  /** 失败明细重指派时预填的计划指派人（勾选行的 plannedAssignee 全一致时才有值） */
  prefillAssignee?: string | null;
  members: Api.ProjectManage.FilterOption[];
}

const props = withDefaults(defineProps<Props>(), {
  prefillAssignee: null
});

interface Emits {
  (e: 'submitted', result: Api.ProjectManage.BugAssignResult): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const { formRef, validate, restoreValidation } = useNaiveForm();

const model = ref<{ assignee: string | null; remark: string }>({ assignee: null, remark: '' });
const submitting = ref(false);

const rules: Record<'assignee', App.Global.FormRule[]> = {
  assignee: [{ required: true, message: '请选择指派对象', trigger: ['blur', 'change'] }]
};

watch(visible, val => {
  if (val) {
    model.value = { assignee: props.prefillAssignee ?? null, remark: '' };
    restoreValidation();
  }
});

function closeModal() {
  visible.value = false;
}

async function handleSubmit() {
  await validate();

  submitting.value = true;
  const { data, error } = await fetchAssignBugs({
    bugIds: props.bugIds,
    assignee: model.value.assignee!,
    remark: model.value.remark.trim() || undefined
  });
  submitting.value = false;

  if (error || !data) return;

  emit('submitted', data);
  visible.value = false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    title="指派缺陷"
    class="w-520px"
    :mask-closable="false"
    :close-on-esc="false"
  >
    <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" label-width="80">
      <NFormItem label="备注">
        <NInput v-model:value="model.remark" type="textarea" :rows="3" placeholder="选填" />
      </NFormItem>
      <NFormItem label="指派给" path="assignee">
        <NSelect v-model:value="model.assignee" filterable :options="members" placeholder="请选择指派对象" />
      </NFormItem>
    </NForm>
    <div class="mt-4px text-12px text-gray-400">本次将指派 {{ bugIds.length }} 条缺陷</div>
    <template #footer>
      <NSpace justify="end" :size="16">
        <NButton @click="closeModal">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
