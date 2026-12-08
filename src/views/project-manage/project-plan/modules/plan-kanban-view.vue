<script setup lang="ts">
import { ref, watch } from 'vue';
import { VueDraggable } from 'vue-draggable-plus';
import { $t } from '@/locales';
import { useProjectPlanStore } from '@/store/modules/project-plan';
import { TASK_STATUS_ORDER, priorityColor } from '../shared/constants';
import { checkMove, isTaskOverdue, taskCode } from '../shared/rules';
import { statusText, useStatusFlow } from '../shared/use-status-flow';

defineOptions({ name: 'PlanKanbanView' });

interface Emits {
  (e: 'open-task', taskId: number): void;
}

defineEmits<Emits>();

const store = useProjectPlanStore();
const flow = useStatusFlow();

type Task = Api.ProjectPlan.Task;
type TaskStatus = Api.ProjectPlan.TaskStatus;

interface Column {
  status: TaskStatus;
  list: Task[];
}

const columns = ref<Column[]>(TASK_STATUS_ORDER.map(s => ({ status: s, list: [] })));

function sortTasks(list: Task[]): Task[] {
  return [...list].sort((a, b) => a.priority - b.priority || a.endDate.localeCompare(b.endDate) || a.taskNo - b.taskNo);
}

function syncLists() {
  columns.value = TASK_STATUS_ORDER.map(status => ({
    status,
    list: sortTasks(store.visibleTasks.filter(t => t.status === status))
  }));
}

watch(() => store.visibleTasks, syncLists, { immediate: true, deep: true });

/** 普通成员：非法目标列禁放；管理员：任意列可放（不合规走越权弹窗） */
function canPutTo(dragEl: HTMLElement, toStatus: TaskStatus): boolean {
  const taskId = Number(dragEl.dataset?.taskId);
  const task = store.taskById(taskId);
  if (!task || task.status === toStatus) return false;
  if (store.me.isAdmin) return true;
  const strict = store.plan?.strictDependency ?? true;
  return checkMove(task, toStatus, store.tasks, strict).ok;
}

function groupOf(toStatus: TaskStatus) {
  return {
    name: 'plan-task-card',
    put: (_to: unknown, _from: unknown, dragEl: HTMLElement) => canPutTo(dragEl, toStatus)
  };
}

/** 拖入目标列：乐观流转（非法被 put 拦截不会触发） */
function onAdd(toStatus: TaskStatus, evt: { item: HTMLElement }) {
  const taskId = Number(evt.item?.dataset?.taskId);
  const task = store.taskById(taskId);
  if (!task) {
    syncLists();
    return;
  }
  if (task.status === toStatus) {
    syncLists();
    return;
  }
  // 不合规（管理员路径）：回原列 → 弹越权；取消由 onRollback 回滚
  syncLists();
  flow.requestStatusChange(task, toStatus, { onRollback: syncLists });
}

const overdueOf = (t: Task) => isTaskOverdue(t, store.today);
</script>

<template>
  <div class="grid grid-cols-6 gap-12px overflow-x-auto lt-md:grid-cols-2">
    <div
      v-for="col in columns"
      :key="col.status"
      class="flex flex-col rd-8px b-1 b-solid b-[rgba(128,128,128,0.2)] bg-gray-50 dark:bg-dark p-8px min-w-0"
    >
      <div class="mb-8px flex items-center gap-8px px-4px">
        <span class="font-600 text-13px">{{ statusText(col.status) }}</span>
        <NTag size="tiny" round :bordered="false">{{ col.list.length }}</NTag>
      </div>
      <VueDraggable
        v-model="col.list"
        class="flex min-h-80px flex-1 flex-col gap-8px"
        :group="groupOf(col.status)"
        :animation="150"
        item-key="taskId"
        @add="onAdd(col.status, $event)"
      >
        <div
          v-for="task in col.list"
          :key="task.taskId"
          :data-task-id="task.taskId"
          class="rd-8px b-1 b-solid b-[rgba(128,128,128,0.2)] bg-white dark:bg-dark cursor-pointer p-10px"
          @click="$emit('open-task', task.taskId)"
        >
          <div class="flex items-start gap-6px">
            <span
              class="inline-block mt-6px h-8px w-8px shrink-0 rd-full"
              :style="{ background: priorityColor(task.priority) }"
            />
            <span class="min-w-0 flex-1 text-13px lh-18px line-clamp-2">
              <span class="op-60">{{ taskCode(task) }}</span>
              {{ task.name }}
            </span>
          </div>
          <div class="mt-6px text-12px op-60">
            {{ task.ownerName || task.ownerAccount }}
          </div>
          <div class="mt-2px text-12px op-60">
            {{ task.startDate }} ~ {{ task.endDate }}
            <span v-if="overdueOf(task)" class="ml-4px text-error">
              {{ $t('page.projectManage.projectPlan.overdue.yes') }}
            </span>
          </div>
          <NProgress
            type="line"
            :percentage="task.progress"
            :height="6"
            :border-radius="3"
            :show-indicator="false"
            class="mt-6px"
          />
        </div>
      </VueDraggable>
    </div>
  </div>
</template>

<style scoped></style>
