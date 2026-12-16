<script setup lang="ts">
/** 新增 / 编辑岗位弹窗：名称 1–50 字；编制人数必填 1–999（前端先拦 E7428） */
import { computed, ref, watch } from 'vue';
import { fetchProjectMemberAddPost, fetchProjectMemberUpdatePost } from '@/service/api';
import { $t } from '@/locales';
import { useNaiveForm } from '@/hooks/common/form';

defineOptions({ name: 'PostOperateModal' });

export type OperateType = 'add' | 'edit';

interface Props {
  operateType: OperateType;
  /** add 时为分组；edit 时为分组与岗位 id */
  groupId: number;
  groupName: string;
  postId?: number;
  postName?: string;
  headcount?: number;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'submitted'): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', { default: false });

const { formRef, validate, restoreValidation } = useNaiveForm();

const submitting = ref(false);
const formError = ref<string | null>(null);

const title = computed(() =>
  props.operateType === 'add'
    ? $t('page.projectManage.projectMember.modal.postAddTitle', { group: props.groupName })
    : $t('page.projectManage.projectMember.modal.postEditTitle')
);

const model = ref({ postName: '', headcount: null as number | null });

const rules = {
  postName: [
    {
      required: true,
      validator: (_rule: unknown, value: string) => {
        const text = (value ?? '').trim();
        if (text.length < 1 || text.length > 50) {
          return new Error($t('page.projectManage.projectMember.modal.postName'));
        }
        return true;
      }
    }
  ],
  headcount: [
    {
      required: true,
      validator: (_rule: unknown, value: number | null) => {
        const v = value ?? 0;
        if (!Number.isInteger(v) || v < 1 || v > 999) {
          return new Error($t('page.projectManage.projectMember.errors.E7428'));
        }
        return true;
      }
    }
  ]
};

function readErrorMessage(error: unknown): string | null {
  const code = (error as { response?: { data?: { code?: string } } }).response?.data?.code;
  const map: Record<string, string> = {
    E7422: $t('page.projectManage.projectMember.errors.E7422'),
    E7426: $t('page.projectManage.projectMember.errors.E7426'),
    E7427: $t('page.projectManage.projectMember.errors.E7427'),
    E7428: $t('page.projectManage.projectMember.errors.E7428'),
    E7002: $t('page.projectManage.projectMember.errors.E7002'),
    E3008: $t('page.projectManage.projectMember.errors.E3008')
  };
  return code ? (map[code] ?? null) : null;
}

async function handleSubmit() {
  await validate();
  submitting.value = true;
  formError.value = null;
  const { error } =
    props.operateType === 'add'
      ? await fetchProjectMemberAddPost({
          groupId: props.groupId,
          postName: model.value.postName.trim(),
          headcount: model.value.headcount ?? 0
        })
      : await fetchProjectMemberUpdatePost({
          id: props.postId ?? 0,
          postName: model.value.postName.trim(),
          headcount: model.value.headcount ?? 0
        });
  submitting.value = false;
  if (error) {
    formError.value = readErrorMessage(error) ?? $t('page.projectManage.projectMember.errors.E7002');
    return;
  }
  visible.value = false;
  emit('submitted');
}

watch(visible, () => {
  if (visible.value) {
    formError.value = null;
    restoreValidation();
    model.value.postName = props.operateType === 'edit' ? (props.postName ?? '') : '';
    model.value.headcount = props.operateType === 'edit' ? (props.headcount ?? null) : null;
  }
});
</script>

<template>
  <NModal v-model:show="visible" preset="card" :title="title" class="w-460px">
    <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
      <NFormItem :label="$t('page.projectManage.projectMember.modal.postName')" path="postName">
        <NInput
          v-model:value="model.postName"
          :maxlength="50"
          :placeholder="$t('page.projectManage.projectMember.modal.postNamePlaceholder')"
        />
      </NFormItem>
      <NFormItem :label="$t('page.projectManage.projectMember.modal.headcount')" path="headcount">
        <NInputNumber
          v-model:value="model.headcount"
          class="w-full"
          :min="1"
          :max="999"
          :precision="0"
          :placeholder="$t('page.projectManage.projectMember.modal.headcountPlaceholder')"
        />
      </NFormItem>
      <NAlert v-if="formError" type="error" :show-icon="false">{{ formError }}</NAlert>
    </NForm>
    <template #footer>
      <NSpace justify="end" :size="8">
        <NButton @click="visible = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
