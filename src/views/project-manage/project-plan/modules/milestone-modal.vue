<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { $t } from '@/locales';
import { errCode, useProjectPlanStore } from '@/store/modules/project-plan';
import { MILESTONE_STATUS_ORDER } from '../shared/constants';
import { milestoneCode } from '../shared/rules';
import { msStatusText } from '../shared/use-status-flow';

defineOptions({ name: 'PlanMilestoneModal' });

interface Props {
  /** null = 新增 */
  milestone: Api.ProjectPlan.Milestone | null;
  /** 里程碑下任务数（删除确认文案用） */
  taskCount?: number;
}

const props = withDefaults(defineProps<Props>(), { taskCount: 0 });

const emit = defineEmits<{
  (e: 'saved', ms: Api.ProjectPlan.Milestone): void;
  (e: 'deleted', cascade?: boolean): void;
}>();

const visible = defineModel<boolean>('show', { default: false });

const store = useProjectPlanStore();

const saving = ref(false);
const formAlert = ref('');
const deleteArmed = ref(false);

const form = reactive({
  name: '',
  dueDate: null as string | null,
  status: 'pending' as Api.ProjectPlan.MilestoneStatus
});

const isEdit = computed(() => Boolean(props.milestone));

watch(visible, val => {
  if (!val) return;
  formAlert.value = '';
  deleteArmed.value = false;
  if (props.milestone) {
    form.name = props.milestone.name;
    form.dueDate = props.milestone.dueDate;
    form.status = props.milestone.status;
  } else {
    form.name = '';
    form.dueDate = null;
    form.status = 'pending';
  }
});

const statusOptions = MILESTONE_STATUS_ORDER.map(s => ({ label: msStatusText(s), value: s }));

const canSubmit = computed(() => form.name.trim().length > 0 && Boolean(form.dueDate));

async function submit() {
  saving.value = true;
  try {
    if (isEdit.value && props.milestone) {
      const resp = await store.updateMilestone({
        milestoneId: props.milestone.milestoneId,
        name: form.name.trim(),
        dueDate: form.dueDate!,
        status: form.status,
        version: props.milestone.version
      });
      if (resp.error || !resp.data) {
        formAlert.value =
          errCode(resp.error) === 'E7003'
            ? $t('page.projectManage.projectPlan.err.E7003')
            : $t('page.projectManage.projectPlan.err.generic');
        return;
      }
      emit('saved', resp.data);
      visible.value = false;
      return;
    }
    const resp = await store.addMilestone({ name: form.name.trim(), dueDate: form.dueDate!, status: form.status });
    if (resp.error || !resp.data) {
      formAlert.value = $t('page.projectManage.projectPlan.err.generic');
      return;
    }
    emit('saved', resp.data);
    visible.value = false;
  } finally {
    saving.value = false;
  }
}

function handleDelete() {
  if (!props.milestone) return;
  // 二次确认：级联提示
  window.$dialog?.warning({
    title: $t('page.projectManage.projectPlan.common.delete'),
    content:
      props.taskCount > 0
        ? ($t('page.projectManage.projectPlan.ms.deleteCascade') as string).replace('{count}', String(props.taskCount))
        : $t('page.projectManage.projectPlan.ms.deleteConfirm'),
    positiveText: $t('page.projectManage.projectPlan.common.confirm'),
    negativeText: $t('page.projectManage.projectPlan.common.cancel'),
    onPositiveClick: async () => {
      const resp = await store.deleteMilestone(props.milestone!.milestoneId, true);
      if (resp.error || !resp.data) {
        window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
        return;
      }
      emit('deleted', true);
      visible.value = false;
    }
  });
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    class="w-440px"
    :title="
      isEdit
        ? `${milestoneCode(milestone!.msNo)} ${milestone!.name}`
        : $t('page.projectManage.projectPlan.action.addMilestone')
    "
  >
    <NAlert v-if="formAlert" type="error" class="mb-12px">{{ formAlert }}</NAlert>
    <NForm label-placement="left" :label-width="80" size="small">
      <NFormItem :label="$t('page.projectManage.projectPlan.form.name')" required>
        <NInput
          v-model:value="form.name"
          maxlength="100"
          :placeholder="$t('page.projectManage.projectPlan.form.nameRequired')"
        />
      </NFormItem>
      <NFormItem :label="$t('page.projectManage.projectPlan.ms.dueDate')" required>
        <NDatePicker v-model:formatted-value="form.dueDate" type="date" value-format="yyyy-MM-dd" clearable />
      </NFormItem>
      <NFormItem :label="$t('page.projectManage.projectPlan.form.status')">
        <NSelect v-model:value="form.status" :options="statusOptions" />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="flex w-full items-center gap-12px">
        <NButton v-if="isEdit" type="error" ghost :loading="deleteArmed" @click="handleDelete">
          {{
            deleteArmed
              ? $t('page.projectManage.projectPlan.common.confirmDelete')
              : $t('page.projectManage.projectPlan.common.delete')
          }}
        </NButton>
        <div class="flex-1" />
        <NButton @click="visible = false">{{ $t('page.projectManage.projectPlan.common.cancel') }}</NButton>
        <NButton type="primary" :loading="saving" :disabled="!canSubmit" @click="submit">
          {{ $t('page.projectManage.projectPlan.common.save') }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped></style>
