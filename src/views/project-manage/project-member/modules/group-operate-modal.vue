<script setup lang="ts">
/** 新增 / 编辑分组弹窗：名称 1–50 字（E7421 由后端裁决，弹窗内提示） */
import { computed, ref, watch } from 'vue';
import { fetchProjectMemberAddGroup, fetchProjectMemberUpdateGroup } from '@/service/api';
import { $t } from '@/locales';
import { useNaiveForm } from '@/hooks/common/form';

defineOptions({ name: 'GroupOperateModal' });

export type OperateType = 'add' | 'edit';

interface Props {
  operateType: OperateType;
  deptProjectId: number;
  /** add 时项目名（标题用）；edit 时为分组 */
  projectName: string;
  groupName?: string;
  groupId?: number;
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
    ? $t('page.projectManage.projectMember.modal.groupAddTitle', { project: props.projectName })
    : $t('page.projectManage.projectMember.modal.groupEditTitle')
);

const model = ref({ groupName: '' });

const rules = {
  groupName: [
    {
      required: true,
      validator: (_rule: unknown, value: string) => {
        const text = (value ?? '').trim();
        if (text.length < 1 || text.length > 50) {
          return new Error($t('page.projectManage.projectMember.modal.groupName'));
        }
        return true;
      }
    }
  ]
};

function readErrorMessage(error: unknown): string | null {
  const code = (error as { response?: { data?: { code?: string } } }).response?.data?.code;
  if (code === 'E7421') return $t('page.projectManage.projectMember.errors.E7421');
  if (code === 'E7426') return $t('page.projectManage.projectMember.errors.E7426');
  if (code === 'E7427') return $t('page.projectManage.projectMember.errors.E7427');
  if (code === 'E7002') return $t('page.projectManage.projectMember.errors.E7002');
  if (code === 'E3008') return $t('page.projectManage.projectMember.errors.E3008');
  return null;
}

async function handleSubmit() {
  await validate();
  submitting.value = true;
  formError.value = null;
  const { error } =
    props.operateType === 'add'
      ? await fetchProjectMemberAddGroup({
          deptProjectId: props.deptProjectId,
          groupName: model.value.groupName.trim()
        })
      : await fetchProjectMemberUpdateGroup({ id: props.groupId ?? 0, groupName: model.value.groupName.trim() });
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
    model.value.groupName = props.operateType === 'edit' ? (props.groupName ?? '') : '';
  }
});
</script>

<template>
  <NModal v-model:show="visible" preset="card" :title="title" class="w-460px">
    <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
      <NFormItem :label="$t('page.projectManage.projectMember.modal.groupName')" path="groupName">
        <NInput
          v-model:value="model.groupName"
          :maxlength="50"
          :placeholder="$t('page.projectManage.projectMember.modal.groupNamePlaceholder')"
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
