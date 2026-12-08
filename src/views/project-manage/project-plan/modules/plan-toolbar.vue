<script setup lang="ts">
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { $t } from '@/locales';
import { useProjectPlanStore } from '@/store/modules/project-plan';
import { ZOOM_LEVELS } from '../shared/constants';
import { milestoneCode } from '../shared/rules';

defineOptions({ name: 'PlanToolbar' });

interface Emits {
  (e: 'add-milestone'): void;
  (e: 'add-task'): void;
  (e: 'export'): void;
  (e: 'new-plan'): void;
  (e: 'rename-plan'): void;
  (e: 'delete-plan'): void;
  (e: 'save-baseline', name: string): void;
}

const emit = defineEmits<Emits>();

const store = useProjectPlanStore();
const {
  projects,
  projectId,
  plans,
  planId,
  plan,
  ownerOptions,
  viewMode,
  zoom,
  filters,
  me,
  baselines,
  selectedBaselineId
} = storeToRefs(store);

const strictPending = ref(false);
const baselineName = ref('');

const projectOptions = computed(() => projects.value.map(p => ({ label: p.projectName, value: p.projectId })));
const planOptions = computed(() => plans.value.map(p => ({ label: p.name, value: p.planId })));
const milestoneOptions = computed(() => [
  { label: $t('page.projectManage.projectPlan.filter.all'), value: 0 },
  ...store.visibleMilestones.map(m => ({
    label: `${milestoneCode(m.msNo)} ${m.name}`,
    value: m.milestoneId
  }))
]);
const ownerSelectOptions = computed(() => [
  { label: $t('page.projectManage.projectPlan.filter.all'), value: '' },
  ...ownerOptions.value.map(o => ({ label: o.realname || o.account, value: o.account }))
]);
const baselineOptions = computed(() => [
  { label: $t('page.projectManage.projectPlan.baseline.none'), value: 0 },
  ...baselines.value.map(b => ({
    label: `${b.verLabel} ${b.name}（${b.savedByName ?? ''}，${b.savedAt ?? ''}）`,
    value: b.baselineId
  }))
]);

const canAddTask = computed(() => store.milestones.length > 0);
const strictValue = computed({
  get: () => plan.value?.strictDependency ?? true,
  set: async (val: boolean) => {
    strictPending.value = true;
    await store.toggleStrict(val);
    strictPending.value = false;
  }
});

const viewTabs = [
  { value: 'table' as const, label: $t('page.projectManage.projectPlan.view.table') },
  { value: 'gantt' as const, label: $t('page.projectManage.projectPlan.view.gantt') },
  { value: 'kanban' as const, label: $t('page.projectManage.projectPlan.view.kanban') }
];

function onFilterMilestone(val: number | null) {
  filters.value = { ...filters.value, milestoneId: val ? val : null };
}
function onFilterOwner(val: string | null) {
  filters.value = { ...filters.value, ownerAccount: val ? val : null };
}
function onBaselineChange(val: number | null) {
  void store.selectBaseline(val ? val : null);
}
function onSaveBaseline() {
  emit('save-baseline', baselineName.value.trim());
  baselineName.value = '';
}
</script>

<template>
  <div class="flex flex-col gap-8px">
    <!-- 第一行：项目 / 计划 / 新建 / 重命名 / 删除 -->
    <div class="flex flex-wrap items-center gap-12px">
      <span class="text-13px op-60">{{ $t('page.projectManage.projectPlan.filter.project') }}</span>
      <NSelect
        :value="projectId"
        size="small"
        filterable
        clearable
        class="w-200px"
        :options="projectOptions"
        :placeholder="$t('page.projectManage.projectPlan.filter.project')"
        @update:value="v => store.selectProject(v ?? null)"
      />
      <span class="text-13px op-60">{{ $t('page.projectManage.projectPlan.filter.plan') }}</span>
      <NSelect
        :value="planId"
        size="small"
        clearable
        class="w-200px"
        :options="planOptions"
        :disabled="!projectId"
        :placeholder="$t('page.projectManage.projectPlan.filter.plan')"
        @update:value="v => store.selectPlan(v ?? null)"
      />
      <NButton size="small" :disabled="!projectId" @click="emit('new-plan')">
        {{ $t('page.projectManage.projectPlan.action.addPlan') }}
      </NButton>
      <NButton size="small" :disabled="!planId" @click="emit('rename-plan')">
        {{ $t('page.projectManage.projectPlan.action.renamePlan') }}
      </NButton>
      <NButton size="small" type="error" ghost :disabled="!planId" @click="emit('delete-plan')">
        {{ $t('page.projectManage.projectPlan.action.deletePlan') }}
      </NButton>
    </div>

    <!-- 第二行：视图 / 缩放 / 筛选 / 严格依赖 / 基线 / 添加 / 导出 -->
    <div class="flex flex-wrap items-center gap-12px">
      <NRadioGroup v-model:value="viewMode" size="small">
        <NRadioButton v-for="tab in viewTabs" :key="tab.value" :value="tab.value">
          {{ tab.label }}
        </NRadioButton>
      </NRadioGroup>

      <NRadioGroup v-model:value="zoom" size="small">
        <NRadioButton v-for="level in ZOOM_LEVELS" :key="level" :value="level">
          {{ $t(`page.projectManage.projectPlan.zoom.${level}`) }}
        </NRadioButton>
      </NRadioGroup>

      <NSelect
        :value="filters.milestoneId"
        size="small"
        class="w-180px"
        :options="milestoneOptions"
        :placeholder="$t('page.projectManage.projectPlan.filter.milestone')"
        :disabled="!planId"
        @update:value="onFilterMilestone"
      />
      <NSelect
        :value="filters.ownerAccount"
        size="small"
        class="w-140px"
        filterable
        :options="ownerSelectOptions"
        :placeholder="$t('page.projectManage.projectPlan.filter.owner')"
        :disabled="!planId"
        @update:value="onFilterOwner"
      />

      <div class="flex items-center gap-6px">
        <NTooltip :disabled="me.isAdmin">
          <template #trigger>
            <NSwitch
              v-model:value="strictValue"
              size="small"
              :disabled="!planId || !me.isAdmin || strictPending"
              :loading="strictPending"
            />
          </template>
          {{ $t('page.projectManage.projectPlan.toggle.strictAdminOnly') }}
        </NTooltip>
        <span class="text-13px">{{ $t('page.projectManage.projectPlan.toggle.strictDependency') }}</span>
      </div>

      <NSelect
        :value="selectedBaselineId"
        size="small"
        class="w-220px"
        :options="baselineOptions"
        :placeholder="$t('page.projectManage.projectPlan.baseline.select')"
        :disabled="!planId"
        @update:value="onBaselineChange"
      />

      <NInput
        v-model:value="baselineName"
        size="small"
        class="w-160px"
        :placeholder="$t('page.projectManage.projectPlan.baseline.namePlaceholder')"
        :disabled="!planId"
      />
      <NButton size="small" type="primary" ghost :disabled="!planId" @click="onSaveBaseline">
        {{ $t('page.projectManage.projectPlan.baseline.save') }}
      </NButton>

      <NButton size="small" :disabled="!planId" @click="emit('add-milestone')">
        {{ $t('page.projectManage.projectPlan.action.addMilestone') }}
      </NButton>
      <NTooltip :disabled="canAddTask">
        <template #trigger>
          <NButton size="small" type="primary" :disabled="!planId || !canAddTask" @click="emit('add-task')">
            {{ $t('page.projectManage.projectPlan.action.addTask') }}
          </NButton>
        </template>
        {{ $t('page.projectManage.projectPlan.empty.noMilestone') }}
      </NTooltip>

      <NButton size="small" :disabled="!planId" class="ml-auto" @click="emit('export')">
        {{ $t('page.projectManage.projectPlan.action.export') }}
      </NButton>
    </div>
  </div>
</template>
