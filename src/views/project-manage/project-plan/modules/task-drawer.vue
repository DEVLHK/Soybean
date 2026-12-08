<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { $t } from '@/locales';
import { errCode, useProjectPlanStore } from '@/store/modules/project-plan';
import { TASK_STATUS_ORDER } from '../shared/constants';
import { canFlow, checkMove, linkedProgress, milestoneCode, taskCode } from '../shared/rules';
import { statusText, useStatusFlow } from '../shared/use-status-flow';
import AuditLogList from './audit-log-list.vue';
import WorklogPanel from './worklog-panel.vue';

defineOptions({ name: 'PlanTaskDrawer' });

interface Props {
  /** null = 新增 */
  task: Api.ProjectPlan.Task | null;
  /** 新增时预选的里程碑 */
  defaultMilestoneId?: number | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{ (e: 'saved', task: Api.ProjectPlan.Task): void; (e: 'deleted'): void }>();

const visible = defineModel<boolean>('show', { default: false });

const store = useProjectPlanStore();
const { me, ownerOptions, milestones, plan } = storeToRefs(store);
const flow = useStatusFlow();

const saving = ref(false);
const formAlert = ref('');
const deleteArmed = ref(false);

const form = reactive({
  name: '',
  milestoneId: null as number | null,
  ownerAccount: null as string | null,
  startDate: null as string | null,
  endDate: null as string | null,
  estHours: 8 as number | null,
  progress: 0 as number | null,
  status: 'wait' as Api.ProjectPlan.TaskStatus,
  priority: 3 as Api.ProjectPlan.Priority,
  predecessorIds: [] as number[]
});

const isEdit = computed(() => Boolean(props.task));

watch(visible, val => {
  if (!val) return;
  formAlert.value = '';
  deleteArmed.value = false;
  if (props.task) {
    form.name = props.task.name;
    form.milestoneId = props.task.milestoneId;
    form.ownerAccount = props.task.ownerAccount;
    form.startDate = props.task.startDate;
    form.endDate = props.task.endDate;
    form.estHours = props.task.estHours;
    form.progress = props.task.progress;
    form.status = props.task.status;
    form.priority = props.task.priority;
    form.predecessorIds = [...props.task.predecessorIds];
  } else {
    form.name = '';
    form.milestoneId = props.defaultMilestoneId ?? milestones.value[0]?.milestoneId ?? null;
    form.ownerAccount = ownerOptions.value[0]?.account ?? null;
    form.startDate = null;
    form.endDate = null;
    form.estHours = 8;
    form.progress = 0;
    form.status = 'wait';
    form.priority = 3;
    form.predecessorIds = [];
  }
});

const milestoneOptions = computed(() =>
  milestones.value.map(m => ({ label: `${milestoneCode(m.msNo)} ${m.name}`, value: m.milestoneId }))
);
const ownerSelectOptions = computed(() =>
  ownerOptions.value.map(o => ({ label: o.realname || o.account, value: o.account }))
);
const predOptions = computed(() =>
  store.tasks
    .filter(t => t.taskId !== props.task?.taskId)
    .map(t => ({ label: `${taskCode(t)} ${t.name}`, value: t.taskId }))
);
const statusOptions = computed(() => {
  if (isEdit.value && me.value.isAdmin) {
    return TASK_STATUS_ORDER.map(s => ({ label: statusText(s), value: s }));
  }
  if (isEdit.value) {
    const current = props.task!.status;
    return [current, ...TASK_STATUS_ORDER.filter(s => s !== current && canFlow(current, s))].map(s => ({
      label: statusText(s),
      value: s
    }));
  }
  // 新增固定未开始
  return [{ label: statusText('wait'), value: 'wait' as Api.ProjectPlan.TaskStatus }];
});

const noMembers = computed(() => ownerOptions.value.length === 0);
const canSubmit = computed(
  () =>
    form.name.trim().length > 0 &&
    form.milestoneId &&
    form.ownerAccount &&
    form.startDate &&
    form.endDate &&
    form.endDate >= form.startDate &&
    (form.estHours ?? 0) >= 0 &&
    (form.progress ?? 0) >= 0 &&
    (form.progress ?? 0) <= 100 &&
    !noMembers.value
);

/** 状态联动预览（仅提示用） */
const progressHint = computed(() => {
  if (!isEdit.value || !props.task) return '';
  if (form.status === props.task.status) return '';
  const target = linkedProgress(props.task.status, form.status, form.progress ?? 0);
  return target !== (form.progress ?? 0) ? `${$t('page.projectManage.projectPlan.rule.linkedProgress')}${target}%` : '';
});

function buildPayload(overrideReason?: string): Api.ProjectPlan.UpdateTaskParams {
  return {
    taskId: props.task!.taskId,
    version: props.task!.version,
    name: form.name.trim(),
    milestoneId: form.milestoneId!,
    ownerAccount: form.ownerAccount!,
    startDate: form.startDate!,
    endDate: form.endDate!,
    estHours: form.estHours ?? 0,
    progress: form.progress ?? 0,
    status: form.status,
    priority: form.priority,
    predecessorIds: form.predecessorIds,
    overrideReason
  };
}

/** 状态联动提示（保存成功后） */
function toastLinked(task: Api.ProjectPlan.Task) {
  if (props.task && task.status !== props.task.status) {
    window.$message?.info(
      ($t('page.projectManage.projectPlan.rule.linkedStatus') as string).replace('{status}', statusText(task.status))
    );
  }
}

async function submit(overrideReason?: string): Promise<boolean> {
  saving.value = true;
  try {
    if (isEdit.value) {
      const resp = await store.updateTask(buildPayload(overrideReason));
      if (resp.error || !resp.data) {
        handleSaveError(resp.error);
        return false;
      }
      toastLinked(resp.data);
      emit('saved', resp.data);
      return true;
    }
    const resp = await store.addTask({
      milestoneId: form.milestoneId!,
      name: form.name.trim(),
      ownerAccount: form.ownerAccount!,
      startDate: form.startDate!,
      endDate: form.endDate!,
      estHours: form.estHours ?? 0,
      progress: form.progress ?? 0,
      priority: form.priority,
      predecessorIds: form.predecessorIds
    });
    if (resp.error || !resp.data) {
      handleSaveError(resp.error);
      return false;
    }
    emit('saved', resp.data);
    return true;
  } finally {
    saving.value = false;
  }
}

function handleSaveError(error: unknown) {
  const code = errCode(error);
  if (code === 'E7003') {
    formAlert.value = $t('page.projectManage.projectPlan.err.E7003');
    void store.reloadDetail();
    return;
  }
  if (code === 'E7002' || code === 'E7106' || code === 'E7201') {
    formAlert.value =
      ($t('page.projectManage.projectPlan.err.E7002') as string) + (error && typeof error === 'object' ? '' : '');
    const msg = (error as { response?: { data?: { msg?: string } } })?.response?.data?.msg;
    formAlert.value = msg ? `${$t('page.projectManage.projectPlan.err.E7002')}：${msg}` : formAlert.value;
    return;
  }
  formAlert.value = $t('page.projectManage.projectPlan.err.generic');
}

async function handleSubmit() {
  formAlert.value = '';
  if (!canSubmit.value) {
    formAlert.value = noMembers.value
      ? $t('page.projectManage.projectPlan.empty.noMembers')
      : $t('page.projectManage.projectPlan.rule.formIncomplete');
    return;
  }

  // 编辑且状态变化：先预判（后端最终裁决）
  if (isEdit.value && props.task && form.status !== props.task.status) {
    const strict = plan.value?.strictDependency ?? true;
    const check = checkMove(props.task, form.status, store.tasks, strict);
    if (!check.ok) {
      const msg =
        check.msgKind === 'depBlocked'
          ? flow.blockText(check.blockedBy ?? [])
          : flow.badFlowText(props.task, form.status);
      if (me.value.isAdmin) {
        flow.openOverride(msg, flow.overrideActionTextOf(props.task, form.status), {
          execute: async reason => {
            const okFlag = await submit(reason);
            return okFlag;
          }
        });
        return;
      }
      formAlert.value = msg;
      return;
    }
  }

  const okFlag = await submit();
  if (okFlag) {
    visible.value = false;
  }
}

async function handleDelete() {
  if (!props.task) return;
  if (!deleteArmed.value) {
    deleteArmed.value = true;
    return;
  }
  const resp = await store.deleteTask(props.task.taskId);
  if (resp.error || !resp.data) {
    window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
    return;
  }
  window.$message?.success($t('page.projectManage.projectPlan.common.done'));
  emit('deleted');
  visible.value = false;
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="560">
    <NDrawerContent
      :title="isEdit ? `${taskCode(task!)} ${task!.name}` : $t('page.projectManage.projectPlan.action.addTask')"
      closable
    >
      <div class="flex flex-col gap-16px">
        <NAlert v-if="formAlert" type="error" :show-icon="true">{{ formAlert }}</NAlert>

        <!-- 基本信息 -->
        <NForm label-placement="left" :label-width="92" size="small">
          <NFormItem :label="$t('page.projectManage.projectPlan.form.name')" required>
            <NInput
              v-model:value="form.name"
              maxlength="100"
              :placeholder="$t('page.projectManage.projectPlan.form.nameRequired')"
            />
          </NFormItem>
          <NFormItem :label="$t('page.projectManage.projectPlan.form.milestone')" required>
            <NSelect v-model:value="form.milestoneId" :options="milestoneOptions" />
          </NFormItem>
          <NFormItem :label="$t('page.projectManage.projectPlan.form.owner')" required>
            <NSelect
              v-model:value="form.ownerAccount"
              filterable
              :options="ownerSelectOptions"
              :placeholder="noMembers ? $t('page.projectManage.projectPlan.empty.noMembers') : ''"
              :disabled="noMembers"
            />
          </NFormItem>
          <NFormItem :label="$t('page.projectManage.projectPlan.form.dates')" required>
            <NDatePicker
              v-model:formatted-value="form.startDate"
              type="date"
              value-format="yyyy-MM-dd"
              class="flex-1"
              clearable
            />
            <span class="mx-4px op-40">~</span>
            <NDatePicker
              v-model:formatted-value="form.endDate"
              type="date"
              value-format="yyyy-MM-dd"
              class="flex-1"
              clearable
            />
          </NFormItem>
          <NFormItem :label="$t('page.projectManage.projectPlan.form.estHours')" required>
            <NInputNumber v-model:value="form.estHours" :min="0" :precision="1" class="w-140px" />
          </NFormItem>
          <NFormItem :label="$t('page.projectManage.projectPlan.form.progress')" required>
            <NInputNumber v-model:value="form.progress" :min="0" :max="100" :precision="0" class="w-140px" />
            <span v-if="progressHint" class="ml-8px text-12px op-60">{{ progressHint }}</span>
          </NFormItem>
          <NFormItem :label="$t('page.projectManage.projectPlan.form.status')">
            <NSelect v-model:value="form.status" :options="statusOptions" :disabled="!isEdit" />
          </NFormItem>
          <NFormItem :label="$t('page.projectManage.projectPlan.form.preds')">
            <NSelect v-model:value="form.predecessorIds" multiple :options="predOptions" filterable />
          </NFormItem>
          <NFormItem :label="$t('page.projectManage.projectPlan.form.priority')">
            <NSelect
              v-model:value="form.priority"
              :options="[1, 2, 3, 4].map(p => ({ label: `P${p}`, value: p }))"
              class="w-120px"
            />
          </NFormItem>
        </NForm>

        <!-- 工时（编辑态） -->
        <template v-if="isEdit && task">
          <div class="text-14px font-600">{{ $t('page.projectManage.projectPlan.worklog.title') }}</div>
          <WorklogPanel :task-id="task.taskId" :est-hours="task.estHours" />

          <div class="text-14px font-600">{{ $t('page.projectManage.projectPlan.log.title') }}</div>
          <AuditLogList :task-id="task.taskId" />
        </template>
      </div>

      <template #footer>
        <div class="flex w-full items-center gap-12px">
          <NButton v-if="isEdit" type="error" ghost :loading="deleteArmed" @click="handleDelete">
            {{
              deleteArmed
                ? $t('page.projectManage.projectPlan.common.confirmDelete')
                : $t('page.projectManage.projectPlan.common.delete')
            }}
          </NButton>
          <span v-if="deleteArmed" class="flex-1 truncate text-12px op-60">
            {{ $t('page.projectManage.projectPlan.rule.deleteTaskHint') }}
          </span>
          <div v-else class="flex-1" />
          <NButton @click="visible = false">
            {{ $t('page.projectManage.projectPlan.common.cancel') }}
          </NButton>
          <NButton type="primary" :loading="saving" :disabled="!canSubmit" @click="handleSubmit">
            {{ $t('page.projectManage.projectPlan.common.save') }}
          </NButton>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped></style>
