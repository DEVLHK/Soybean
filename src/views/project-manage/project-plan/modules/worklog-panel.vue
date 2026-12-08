<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import dayjs from 'dayjs';
import { $t } from '@/locales';
import { errCode, useProjectPlanStore } from '@/store/modules/project-plan';

defineOptions({ name: 'PlanWorklogPanel' });

interface Props {
  taskId: number;
  estHours: number;
}

const props = defineProps<Props>();

const store = useProjectPlanStore();

const logs = computed(() => store.worklogsByTask[props.taskId] ?? []);

const actualHours = computed(() => logs.value.reduce((s, w) => s + (w.hours ?? 0), 0));
const variance = computed(() => actualHours.value - props.estHours);

const editing = ref<Api.ProjectPlan.Worklog | null>(null);
const submitLoading = ref(false);
const form = reactive({
  workDate: dayjs().format('YYYY-MM-DD') as string | null,
  hours: 8 as number | null,
  note: ''
});

watch(
  () => props.taskId,
  () => {
    editing.value = null;
    void store.loadWorklogs(props.taskId);
  },
  { immediate: true }
);

function resetForm() {
  editing.value = null;
  form.workDate = dayjs().format('YYYY-MM-DD');
  form.hours = 8;
  form.note = '';
}

function startEdit(log: Api.ProjectPlan.Worklog) {
  editing.value = log;
  form.workDate = log.workDate;
  form.hours = log.hours;
  form.note = log.note ?? '';
}

async function submit() {
  if (!props.taskId || !form.workDate || !form.hours || form.hours <= 0) {
    window.$message?.warning($t('page.projectManage.projectPlan.err.E7201'));
    return;
  }
  submitLoading.value = true;
  const payload = { workDate: form.workDate, hours: form.hours, note: form.note || undefined };
  const resp = editing.value
    ? await store.updateWorklog({ worklogId: editing.value.worklogId, ...payload })
    : await store.addWorklog({ taskId: props.taskId, ...payload });
  submitLoading.value = false;
  if (resp.error || !resp.data) {
    if (errCode(resp.error) === 'E7201') {
      window.$message?.warning($t('page.projectManage.projectPlan.err.E7201'));
    } else {
      window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
    }
    return;
  }
  window.$message?.success($t('page.projectManage.projectPlan.worklog.saved'));
  resetForm();
}

async function remove(log: Api.ProjectPlan.Worklog) {
  window.$dialog?.warning({
    title: $t('page.projectManage.projectPlan.common.delete'),
    content: $t('page.projectManage.projectPlan.worklog.deleteConfirm'),
    positiveText: $t('page.projectManage.projectPlan.common.confirm'),
    negativeText: $t('page.projectManage.projectPlan.common.cancel'),
    onPositiveClick: async () => {
      const resp = await store.deleteWorklog(log.worklogId, log.taskId);
      if (resp.error || !resp.data) {
        window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
      }
    }
  });
}
</script>

<template>
  <div class="flex flex-col gap-12px">
    <div class="text-13px">
      {{ $t('page.projectManage.projectPlan.metric.est') }} {{ estHours.toFixed(1) }}h ·
      {{ $t('page.projectManage.projectPlan.metric.actual') }}
      <span :class="variance > 0 ? 'text-error font-600' : ''">{{ actualHours.toFixed(1) }}h</span>
      ·
      {{ $t('page.projectManage.projectPlan.metric.variance') }}
      <span :class="variance > 0 ? 'text-error font-600' : ''">
        {{ variance > 0 ? '+' : '' }}{{ variance.toFixed(1) }}h
      </span>
    </div>

    <!-- 登记 / 修改表单 -->
    <div class="flex flex-wrap items-center gap-8px">
      <NDatePicker
        v-model:formatted-value="form.workDate"
        type="date"
        value-format="yyyy-MM-dd"
        class="w-140px"
        clearable
      />
      <NInputNumber v-model:value="form.hours" :min="0.1" :step="0.5" class="w-110px" :precision="1" />
      <NInput
        v-model:value="form.note"
        class="w-160px"
        maxlength="200"
        :placeholder="$t('page.projectManage.projectPlan.worklog.note')"
      />
      <NButton size="small" type="primary" :loading="submitLoading" @click="submit">
        {{
          editing ? $t('page.projectManage.projectPlan.common.save') : $t('page.projectManage.projectPlan.worklog.add')
        }}
      </NButton>
      <NButton v-if="editing" size="small" @click="resetForm">
        {{ $t('page.projectManage.projectPlan.common.cancel') }}
      </NButton>
    </div>

    <!-- 记录列表 -->
    <NEmpty
      v-if="!logs.length"
      size="small"
      :description="$t('page.projectManage.projectPlan.worklog.empty')"
      class="py-8px"
    />
    <div v-else class="flex flex-col divide-y divide-[rgba(128,128,128,0.12)]">
      <div v-for="log in logs" :key="log.worklogId" class="flex items-center gap-12px py-6px text-13px">
        <span class="w-90px shrink-0">{{ log.workDate }}</span>
        <span class="w-60px shrink-0 font-600">{{ log.hours.toFixed(1) }}h</span>
        <span class="min-w-0 flex-1 truncate op-70">{{ log.note || '—' }}</span>
        <span class="shrink-0 op-60">{{ log.userName }}</span>
        <NButton text type="primary" size="tiny" @click="startEdit(log)">
          {{ $t('page.projectManage.projectPlan.common.edit') }}
        </NButton>
        <NButton text type="error" size="tiny" @click="remove(log)">
          {{ $t('page.projectManage.projectPlan.common.delete') }}
        </NButton>
      </div>
    </div>
  </div>
</template>

<style scoped></style>
