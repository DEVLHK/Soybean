<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { $t } from '@/locales';
import { errCode, useProjectPlanStore } from '@/store/modules/project-plan';
import { exportPlanXlsx } from './shared/export-xlsx';
import { milestoneCode, taskCode } from './shared/rules';
import { useStatusFlow } from './shared/use-status-flow';
import BaselineCompareTable from './modules/baseline-compare-table.vue';
import MilestoneModal from './modules/milestone-modal.vue';
import OverrideModal from './modules/override-modal.vue';
import PlanGanttView from './modules/plan-gantt-view.vue';
import PlanKanbanView from './modules/plan-kanban-view.vue';
import PlanMetrics from './modules/plan-metrics.vue';
import PlanTableView from './modules/plan-table-view.vue';
import PlanToolbar from './modules/plan-toolbar.vue';
import TaskDrawer from './modules/task-drawer.vue';

defineOptions({ name: 'ProjectManageProjectPlan' });

const store = useProjectPlanStore();
const flow = useStatusFlow();

// ---------- 初始化 ----------
const initFailed = ref(false);

async function init() {
  initFailed.value = false;
  const { error } = await store.loadProjects();
  if (error) {
    initFailed.value = true;
    return;
  }
  let target: string | null = store.projects[0]?.projectId ?? null;
  const saved = ((): { projectId?: string; planId?: number } => {
    try {
      return JSON.parse(localStorage.getItem('project-plan-selection') ?? '{}');
    } catch {
      return {};
    }
  })();
  if (saved.projectId && store.projects.some(p => p.projectId === saved.projectId)) {
    target = saved.projectId;
  }
  await store.selectProject(target);
  // selectProject 只有单计划才自动选中；恢复上次选中的计划
  if (!store.planId && saved.planId && store.plans.some(p => p.planId === saved.planId)) {
    await store.selectPlan(saved.planId);
  }
}

onMounted(() => {
  // 废弃旧本地数据键（仅这一处清理）
  try {
    localStorage.removeItem('project-plan-data');
  } catch {
    // ignore
  }
  document.addEventListener('fullscreenchange', onFullscreenChange);
  void init();
});

// ---------- 工具栏与指标条共用折叠 ----------
const filterCollapsed = ref(false);

// ---------- 视图卡片全屏（浏览器 Fullscreen API：仅当前视图卡片进入全屏，其余内容天然屏外） ----------
const viewCardRef = ref<{ $el: HTMLElement } | null>(null);
const isFullscreen = ref(false);

function onFullscreenChange() {
  isFullscreen.value = Boolean(document.fullscreenElement);
}

async function toggleViewFullscreen() {
  const el = viewCardRef.value?.$el;
  if (!el) return;
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await el.requestFullscreen();
    }
  } catch {
    // 用户拒绝或环境不支持时静默
  }
}

function retryInit() {
  void init();
}

const hasPlan = computed(() => Boolean(store.planId));
const hasMilestone = computed(() => store.milestones.length > 0);

// ---------- 弹窗 / 抽屉状态 ----------
const showTaskDrawer = ref(false);
const drawerTask = ref<Api.ProjectPlan.Task | null>(null);
const drawerDefaultMs = ref<number | null>(null);

const showMilestoneModal = ref(false);
const editingMilestone = ref<Api.ProjectPlan.Milestone | null>(null);
const msTaskCount = ref(0);

const showNewPlanModal = ref(false);
const newPlanName = ref('');
const newPlanSaving = ref(false);

const showRenameModal = ref(false);
const renameName = ref('');
const renameSaving = ref(false);

const deletingPlan = ref(false);

const exporting = ref(false);

function openTask(taskId: number) {
  drawerTask.value = store.taskById(taskId);
  drawerDefaultMs.value = null;
  showTaskDrawer.value = true;
}

function openAddTask(milestoneId?: number) {
  drawerTask.value = null;
  drawerDefaultMs.value = milestoneId ?? store.filters.milestoneId ?? store.milestones[0]?.milestoneId ?? null;
  showTaskDrawer.value = true;
}

function openMilestone(msId: number) {
  editingMilestone.value = store.milestones.find(m => m.milestoneId === msId) ?? null;
  msTaskCount.value = store.tasks.filter(t => t.milestoneId === msId).length;
  showMilestoneModal.value = true;
}

function openAddMilestone() {
  editingMilestone.value = null;
  msTaskCount.value = 0;
  showMilestoneModal.value = true;
}

function onTaskSaved(_task: Api.ProjectPlan.Task) {
  window.$message?.success($t('page.projectManage.projectPlan.common.done'));
}

function onMsSaved(_ms: Api.ProjectPlan.Milestone) {
  window.$message?.success($t('page.projectManage.projectPlan.common.done'));
}

function confirmDeleteTask(task: Api.ProjectPlan.Task) {
  window.$dialog?.warning({
    title: $t('page.projectManage.projectPlan.common.delete'),
    content: `${taskCode(task)} ${task.name}`,
    positiveText: $t('page.projectManage.projectPlan.common.confirm'),
    negativeText: $t('page.projectManage.projectPlan.common.cancel'),
    onPositiveClick: async () => {
      const resp = await store.deleteTask(task.taskId);
      if (resp.error || !resp.data) {
        window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
        return;
      }
      window.$message?.success($t('page.projectManage.projectPlan.common.done'));
    }
  });
}

function confirmDeleteMilestone(ms: Api.ProjectPlan.Milestone) {
  const count = store.tasks.filter(t => t.milestoneId === ms.milestoneId).length;
  window.$dialog?.warning({
    title: $t('page.projectManage.projectPlan.common.delete'),
    content:
      count > 0
        ? ($t('page.projectManage.projectPlan.ms.deleteCascade') as string).replace('{count}', String(count))
        : $t('page.projectManage.projectPlan.ms.deleteConfirm'),
    positiveText: $t('page.projectManage.projectPlan.common.confirm'),
    negativeText: $t('page.projectManage.projectPlan.common.cancel'),
    onPositiveClick: async () => {
      const resp = await store.deleteMilestone(ms.milestoneId, true);
      if (resp.error || !resp.data) {
        window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
        return;
      }
      window.$message?.success($t('page.projectManage.projectPlan.common.done'));
    }
  });
}

// ---------- 计划管理 ----------
async function submitNewPlan() {
  const name = newPlanName.value.trim();
  if (!name) return;
  newPlanSaving.value = true;
  const resp = await store.addPlan(name);
  newPlanSaving.value = false;
  if (resp.error || !resp.data) {
    const msg = (resp.error as { response?: { data?: { msg?: string } } })?.response?.data?.msg;
    window.$message?.error(msg ?? $t('page.projectManage.projectPlan.err.generic'));
    return;
  }
  showNewPlanModal.value = false;
  newPlanName.value = '';
  window.$message?.success($t('page.projectManage.projectPlan.common.done'));
}

function openRenamePlan() {
  renameName.value = store.plan?.name ?? '';
  showRenameModal.value = true;
}

async function submitRename() {
  const name = renameName.value.trim();
  if (!name || !store.planId) return;
  renameSaving.value = true;
  const resp = await store.renamePlan(name);
  renameSaving.value = false;
  if (resp.error || !resp.data) {
    window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
    return;
  }
  showRenameModal.value = false;
  window.$message?.success($t('page.projectManage.projectPlan.common.done'));
}

function confirmDeletePlan() {
  window.$dialog?.warning({
    title: $t('page.projectManage.projectPlan.action.deletePlan'),
    content: $t('page.projectManage.projectPlan.plan.deleteConfirm'),
    positiveText: $t('page.projectManage.projectPlan.common.confirm'),
    negativeText: $t('page.projectManage.projectPlan.common.cancel'),
    onPositiveClick: async () => {
      deletingPlan.value = true;
      const resp = await store.deletePlan();
      deletingPlan.value = false;
      if (resp.error || !resp.data) {
        window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
        return;
      }
      window.$message?.success($t('page.projectManage.projectPlan.common.done'));
    }
  });
}

// ---------- 基线 ----------
async function handleSaveBaseline(name: string) {
  if (!hasPlan.value) return;
  const resp = await store.saveBaseline(name || undefined);
  if (resp.error || !resp.data) {
    window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
    return;
  }
  window.$message?.success(
    ($t('page.projectManage.projectPlan.baseline.saved') as string)
      .replace('{label}', resp.data.verLabel)
      .replace('{name}', resp.data.name)
  );
}

// ---------- 导出 ----------
async function handleExport() {
  if (!hasPlan.value) return;
  if (!store.visibleMilestones.length && !store.visibleTasks.length) {
    window.$message?.warning($t('page.projectManage.projectPlan.export.noData'));
    return;
  }
  exporting.value = true;
  try {
    const summaryOf = (milestoneId: number) => {
      const list = store.visibleTasks.filter(t => t.milestoneId === milestoneId);
      const est = list.reduce((s, t) => s + (t.estHours ?? 0), 0);
      const actual = list.reduce((s, t) => s + (t.actualHours ?? 0), 0);
      const weighted = est > 0 ? list.reduce((s, t) => s + ((t.estHours ?? 0) * t.progress) / 100 / est, 0) * 100 : 0;
      return {
        estHours: est,
        actualHours: actual,
        variance: actual - est,
        weightedProgress: Math.round(weighted)
      };
    };
    const msFilter = store.filters.milestoneId
      ? `${milestoneCode(store.milestones.find(m => m.milestoneId === store.filters.milestoneId)?.msNo ?? 0)}`
      : $t('page.projectManage.projectPlan.filter.all');
    const ownerFilter = store.filters.ownerAccount
      ? (store.ownerOptions.find(o => o.account === store.filters.ownerAccount)?.realname ?? store.filters.ownerAccount)
      : $t('page.projectManage.projectPlan.filter.all');
    const result = await exportPlanXlsx({
      projectName: store.projects.find(p => p.projectId === store.projectId)?.projectName ?? store.projectId ?? '',
      planName: store.plan?.name ?? '',
      zoom: store.zoom,
      filterText: `${msFilter} / ${ownerFilter}`,
      milestones: store.visibleMilestones,
      tasks: store.visibleTasks,
      summaryOf,
      compare: store.compare,
      today: store.today,
      statusText: s => flow.statusText(s),
      msStatusText: s => flow.msStatusText(s),
      msOverdue: m => m.dueDate < store.today && m.status !== 'achieved',
      taskOverdue: t => store.isTaskOverdue(t)
    });
    if (result.ganttColumns > 366) {
      window.$message?.warning($t('page.projectManage.projectPlan.export.tooManyColumns'));
    }
    window.$message?.success($t('page.projectManage.projectPlan.export.success'));
  } catch (error) {
    console.error('[project-plan] export failed', error);
    window.$message?.error($t('page.projectManage.projectPlan.export.fail'));
  } finally {
    exporting.value = false;
  }
}

function onPlanSelectError(_error: unknown) {
  const code = errCode(_error);
  void code;
}
void onPlanSelectError;

onBeforeUnmount(() => {
  // 甘特实例清理在子组件内完成
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  // 若在全屏中离开页面，主动退出，避免残留全屏状态
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  }
});
</script>

<template>
  <div class="h-full min-h-500px flex-col-stretch gap-16px overflow-y-auto overflow-x-hidden">
    <NResult v-if="initFailed" status="error" :title="$t('page.projectManage.projectPlan.err.loadFail')">
      <template #footer>
        <NButton type="primary" @click="retryInit">{{ $t('page.projectManage.projectPlan.common.retry') }}</NButton>
      </template>
    </NResult>

    <template v-else>
      <!-- 工具栏（含项目/计划选择；与指标条共用一个折叠开关） -->
      <NCard :bordered="false" size="small" class="card-wrapper">
        <template #header>
          <div class="flex items-center justify-between">
            <span class="text-14px font-500">{{ $t('page.projectManage.projectPlan.common.filterBar') }}</span>
            <NButton size="tiny" quaternary @click="filterCollapsed = !filterCollapsed">
              {{
                filterCollapsed
                  ? $t('page.projectManage.projectPlan.common.expand')
                  : $t('page.projectManage.projectPlan.common.collapse')
              }}
            </NButton>
          </div>
        </template>
        <div v-show="!filterCollapsed">
          <PlanToolbar
            @new-plan="showNewPlanModal = true"
            @rename-plan="openRenamePlan"
            @delete-plan="confirmDeletePlan"
            @add-milestone="openAddMilestone"
            @add-task="openAddTask"
            @save-baseline="handleSaveBaseline"
            @export="handleExport"
          />
        </div>
      </NCard>

      <template v-if="hasPlan">
        <!-- 指标条（随工具栏折叠块一并收起/展开） -->
        <NCard v-show="!filterCollapsed" :bordered="false" size="small" class="card-wrapper">
          <PlanMetrics />
        </NCard>

        <!-- 当前视图（可全屏：全屏时仅展示当前视图卡片，工具栏/指标条等天然在屏外） -->
        <NCard
          ref="viewCardRef"
          :bordered="false"
          size="small"
          class="card-wrapper plan-view-card sm:flex-1 min-h-420px [&:fullscreen]:bg-container [&:fullscreen]:overflow-auto [&:fullscreen]:p-16px"
        >
          <template #header>
            {{ $t(`page.projectManage.projectPlan.view.${store.viewMode}` as App.I18n.I18nKey) }}
          </template>
          <template #header-extra>
            <NButton size="small" @click="toggleViewFullscreen">
              {{
                isFullscreen
                  ? $t('page.projectManage.projectPlan.action.exitFullscreen')
                  : $t('page.projectManage.projectPlan.action.fullscreen')
              }}
            </NButton>
          </template>
          <PlanTableView
            v-if="store.viewMode === 'table'"
            @open-task="openTask"
            @edit-milestone="openMilestone"
            @delete-task="confirmDeleteTask"
            @delete-milestone="confirmDeleteMilestone"
            @add-task="openAddTask"
          />
          <PlanGanttView v-else-if="store.viewMode === 'gantt'" @open-task="openTask" @edit-milestone="openMilestone" />
          <PlanKanbanView v-else @open-task="openTask" />
        </NCard>

        <!-- 基线对比 -->
        <NCard
          v-if="store.compare"
          :bordered="false"
          size="small"
          class="card-wrapper"
          :title="$t('page.projectManage.projectPlan.compare.title')"
        >
          <BaselineCompareTable />
        </NCard>

        <NCard v-if="!hasMilestone" :bordered="false" size="small" class="card-wrapper">
          <NEmpty :description="$t('page.projectManage.projectPlan.empty.noMilestone')">
            <template #extra>
              <NButton type="primary" @click="openAddMilestone">
                {{ $t('page.projectManage.projectPlan.action.addMilestone') }}
              </NButton>
            </template>
          </NEmpty>
        </NCard>
      </template>

      <!-- 未选计划空态 -->
      <NCard v-if="!hasPlan" :bordered="false" size="small" class="card-wrapper">
        <NEmpty
          :description="
            !store.projectId
              ? $t('page.projectManage.projectPlan.empty.noProject')
              : store.plans.length
                ? $t('page.projectManage.projectPlan.empty.pickPlan')
                : $t('page.projectManage.projectPlan.empty.noPlan')
          "
          class="py-24px"
        >
          <template v-if="store.projectId && !store.plans.length" #extra>
            <NButton type="primary" @click="showNewPlanModal = true">
              {{ $t('page.projectManage.projectPlan.action.addPlan') }}
            </NButton>
          </template>
        </NEmpty>
      </NCard>

      <!-- 任务抽屉 -->
      <TaskDrawer
        v-model:show="showTaskDrawer"
        :task="drawerTask"
        :default-milestone-id="drawerDefaultMs"
        @saved="onTaskSaved"
      />

      <!-- 里程碑弹窗 -->
      <MilestoneModal
        v-model:show="showMilestoneModal"
        :milestone="editingMilestone"
        :task-count="msTaskCount"
        @saved="onMsSaved"
      />

      <!-- 越权确认 -->
      <OverrideModal
        v-model:show="flow.overrideVisible.value"
        :block-reason="flow.overrideBlockReason.value"
        :action-text="flow.overrideActionText.value"
        :loading="flow.overrideLoading.value"
        @confirm="reason => flow.confirmOverride(reason)"
        @cancel="flow.cancelOverride()"
      />

      <!-- 新建计划 -->
      <NModal
        v-model:show="showNewPlanModal"
        preset="card"
        class="w-400px"
        :title="$t('page.projectManage.projectPlan.action.addPlan')"
      >
        <NInput
          v-model:value="newPlanName"
          maxlength="100"
          :placeholder="$t('page.projectManage.projectPlan.plan.namePlaceholder')"
          @keyup.enter="submitNewPlan"
        />
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showNewPlanModal = false">
              {{ $t('page.projectManage.projectPlan.common.cancel') }}
            </NButton>
            <NButton type="primary" :loading="newPlanSaving" :disabled="!newPlanName.trim()" @click="submitNewPlan">
              {{ $t('page.projectManage.projectPlan.common.confirm') }}
            </NButton>
          </NSpace>
        </template>
      </NModal>

      <!-- 重命名计划 -->
      <NModal
        v-model:show="showRenameModal"
        preset="card"
        class="w-400px"
        :title="$t('page.projectManage.projectPlan.action.renamePlan')"
      >
        <NInput v-model:value="renameName" maxlength="100" @keyup.enter="submitRename" />
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showRenameModal = false">{{ $t('page.projectManage.projectPlan.common.cancel') }}</NButton>
            <NButton type="primary" :loading="renameSaving" :disabled="!renameName.trim()" @click="submitRename">
              {{ $t('page.projectManage.projectPlan.common.save') }}
            </NButton>
          </NSpace>
        </template>
      </NModal>
    </template>

    <!-- 导出中遮罩由按钮 loading 体现；删除计划二次确认走 dialog -->
    <NSpin v-if="deletingPlan" class="hidden" />
  </div>
</template>

<style scoped></style>
