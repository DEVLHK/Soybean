<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { gantt } from 'dhtmlx-gantt';
import type { GanttConfigOptions } from 'dhtmlx-gantt';
import 'dhtmlx-gantt/codebase/dhtmlxgantt.css';
import { $t } from '@/locales';
import { useProjectPlanStore } from '@/store/modules/project-plan';
import { applyZoom, buildGanttData, fromGanttEnd, zoomLevels } from '../shared/gantt-adapter';

defineOptions({ name: 'PlanGanttView' });

interface Emits {
  (e: 'open-task', taskId: number): void;
  (e: 'editMilestone', milestoneId: number): void;
}

const emit = defineEmits<Emits>();

const store = useProjectPlanStore();
const { visibleTasks, visibleMilestones, zoom } = storeToRefs(store);

const ganttRef = shallowRef<HTMLElement>();
const ready = ref(false);

/**
 * 社区版只提供全局单例（getGanttInstance 产出的独立实例在 init 前缺少 addTaskLayer/ext.zoom 等模块，不可用）。
 * 单例跨挂载复用：config/plugins/layer 每次重设（幂等）；attachEvent 只挂一次，
 * 事件里需要的当前 emit 经 activeEmit 刷新，避免闭包捕获旧组件实例。
 */
let activeEmit: ((e: 'open-task' | 'editMilestone', id: number) => void) | null = null;
let eventsBound = false;

function initGantt() {
  if (!ganttRef.value) return;

  const config: Partial<GanttConfigOptions> = {
    grid_width: 320,
    add_column: false,
    autofit: false,
    row_height: 40,
    bar_height: 22,
    // 关闭自动排程：改前置不自动挪后继（计划由人决定）
    auto_scheduling: false,
    auto_types: false,
    xml_date: '%Y-%m-%d',
    fit_tasks: true,
    details_on_dblclick: false,
    details_on_create: false,
    columns: [
      { name: 'text', label: $t('page.projectManage.projectPlan.form.name'), tree: true, width: '*' },
      { name: 'start_date', label: $t('page.projectManage.projectPlan.table.start'), align: 'center', width: 92 },
      { name: 'end_date', label: $t('page.projectManage.projectPlan.table.end'), align: 'center', width: 92 }
    ]
  };
  Object.assign(gantt.config, config);
  gantt.i18n.setLocale('cn');
  // 拖连线（端点拖到另一条形建立前置）
  (gantt.config as Record<string, unknown>).drag_links = true;
  // 今日线：v10 社区版的 marker 插件（addMarker）是 PRO-only，改用今天列整列淡色竖带（GPL 模板 API）
  gantt.templates.timeline_cell_class = (_item, date) => {
    const todayStart = new Date(`${store.today}T00:00:00`);
    const dayEnd = new Date(todayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    return date >= todayStart && date < dayEnd ? 'plan-gantt-today-cell' : '';
  };

  // init 必须先行：v10 的 ext.zoom 等模块由 init 装配，init 前不存在（实测）
  gantt.init(ganttRef.value);

  gantt.ext.zoom.init({ levels: zoomLevels(gantt) });
  applyZoom(gantt, zoom.value);

  // 注：基线叠加（任务条下灰色细条）与今日线 marker（addMarker）在 v10 社区版均为 PRO-only，
  // 基线对比请使用「基线对比表」卡片；如需叠加需升级 PRO 版或换库。

  // ---------- 拖拽回写 ----------
  if (!eventsBound) {
    gantt.attachEvent('onAfterTaskDrag', async (id: string | number) => {
      const gt = gantt.getTask(id);
      const fmt = gantt.date.date_to_str('%Y-%m-%d');
      const startDate = fmt(gt.start_date);
      const endDate = gt.end_date ? fromGanttEnd(gt.end_date) : '';

      if (gt.kind === 'task') {
        const task = store.taskById(gt.bizId!);
        if (!task) return true;
        if (task.startDate === startDate && task.endDate === endDate) return true;
        const original = { ...task };
        // 乐观更新，失败回滚
        store.applyTask({ ...task, startDate, endDate });
        const resp = await store.updateTaskSchedule({ taskId: task.taskId, startDate, endDate, version: task.version });
        if (resp.error || !resp.data) {
          store.applyTask(original);
          window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
        }
        return true;
      }

      if (gt.kind === 'milestone') {
        const ms = store.visibleMilestones.find(m => m.milestoneId === gt.bizId);
        if (!ms) return true;
        if (ms.dueDate === startDate) return true;
        const original = { ...ms };
        store.applyMilestone({ ...ms, dueDate: startDate });
        const resp = await store.updateMilestone({
          milestoneId: ms.milestoneId,
          name: ms.name,
          dueDate: startDate,
          status: ms.status,
          version: ms.version
        });
        if (resp.error || !resp.data) {
          store.applyMilestone(original);
          window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
        }
        return true;
      }
      return true;
    });
  }

  // ---------- 依赖连线增删 ----------
  if (!eventsBound) {
    gantt.attachEvent('onAfterLinkAdd', (_id: string | number, link: { target: string | number }) => {
      void applyLinks(Number(link.target));
      return true;
    });
    gantt.attachEvent('onAfterLinkDelete', (_id: string | number, link: { target: string | number }) => {
      void applyLinks(Number(link.target));
      return true;
    });
    eventsBound = true;
  }

  async function applyLinks(taskId: number) {
    const task = store.taskById(taskId);
    if (!task) return;
    const preds = (gantt.getLinks()?.filter(l => l.target === taskId) ?? []).map(l => Number(l.source));
    const original = [...task.predecessorIds];
    store.applyTask({ ...task, predecessorIds: preds });
    const resp = await store.setTaskDependencies({ taskId, predecessorIds: preds, version: task.version });
    if (resp.error || !resp.data) {
      store.applyTask({ ...task, predecessorIds: original });
      window.$message?.error(
        resp.error &&
          String((resp.error as { response?: { data?: { code?: string } } }).response?.data?.code) === 'E7104'
          ? $t('page.projectManage.projectPlan.err.E7104')
          : $t('page.projectManage.projectPlan.err.generic')
      );
    }
  }

  // ---------- 点击开抽屉（事件只挂一次，emit 经 activeEmit 刷新到当前实例） ----------
  gantt.attachEvent('onTaskClick', (id: string | number) => {
    const gt = gantt.getTask(id);
    if (gt.kind === 'task') {
      activeEmit?.('open-task', gt.bizId!);
    } else if (gt.kind === 'milestone') {
      activeEmit?.('editMilestone', gt.bizId!);
    }
    return true;
  });

  ready.value = true;
  render();
}

function render() {
  if (!ready.value) return;
  const { data, links } = buildGanttData(
    visibleMilestones.value,
    visibleTasks.value,
    t => store.isTaskOverdue(t),
    gantt
  );
  gantt.clearAll();
  // 今日线由 timeline_cell_class 模板按列着色，clearAll 不影响
  gantt.parse({ data, links });
  gantt.render();
}

watch([visibleTasks, visibleMilestones], render, { deep: true });
watch(zoom, level => applyZoom(gantt, level));

onMounted(() => {
  activeEmit = (e, id) => (e === 'open-task' ? emit('open-task', id) : emit('editMilestone', id));
  initGantt();
});

onBeforeUnmount(() => {
  // 单例跨挂载复用：只清数据与当日 marker，不 destructor（社区版单例销毁后不可复用）
  activeEmit = null;
  ready.value = false;
  gantt.clearAll();
});
</script>

<template>
  <div class="flex flex-col gap-4px">
    <div class="text-12px op-40">{{ $t('page.projectManage.projectPlan.gantt.hint') }}</div>
    <div ref="ganttRef" class="size-full min-h-420px min-w-800px overflow-auto" style="height: 560px" />
  </div>
</template>

<style>
/* 甘特图样式为全局注入（dhtmlx 渲染在组件外层 DOM），不加 scoped */
.plan-gantt-today-cell {
  background: rgba(207, 19, 34, 0.08);
}
</style>
