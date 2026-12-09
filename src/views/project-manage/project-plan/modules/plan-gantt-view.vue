<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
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
/** 悬停浮标节点（initGantt 创建挂 body，卸载时移除） */
const hoverTip = shallowRef<HTMLElement | null>(null);

/**
 * 社区版只提供全局单例（getGanttInstance 产出的独立实例在 init 前缺少 addTaskLayer/ext.zoom 等模块，不可用）。
 * 单例跨挂载复用：config/plugins/layer 每次重设（幂等）；attachEvent 只挂一次，
 * 事件里需要的当前 emit 经 activeEmit 刷新，避免闭包捕获旧组件实例。
 */
let activeEmit: ((e: 'open-task' | 'editMilestone', id: number) => void) | null = null;
let eventsBound = false;
let sizeObserver: ResizeObserver | null = null;

/** tooltip 走 innerHTML，任务名转义防注入 */
function escapeGanttHtml(text: string) {
  return text.replace(/[&<>"']/g, ch => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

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
      // resize 列间拖拽调宽：GPL 构建实现存在（类型标 PRO 与实际不符）；末列无把手，宽度经网格右边界调整
      {
        name: 'text',
        label: $t('page.projectManage.projectPlan.form.name'),
        tree: true,
        width: '*',
        min_width: 120,
        resize: true
      },
      {
        name: 'start_date',
        label: $t('page.projectManage.projectPlan.table.start'),
        align: 'center',
        width: 92,
        min_width: 70,
        resize: true
      },
      {
        name: 'end_date',
        label: $t('page.projectManage.projectPlan.table.end'),
        align: 'center',
        width: 92,
        min_width: 70
      }
    ]
  };
  Object.assign(gantt.config, config);
  gantt.i18n.setLocale('cn');
  // 任务网格支持拖拽右边界手动调宽（GPL 运行时支持；类型声明缺失，同 drag_links 走 cast）
  (gantt.config as Record<string, unknown>).grid_resize = true;
  // 拖连线（端点拖到另一条形建立前置）
  (gantt.config as Record<string, unknown>).drag_links = true;
  // 今日线：v10 社区版的 marker 插件（addMarker）是 PRO-only，改用今天列整列淡色竖带（GPL 模板 API）
  gantt.templates.timeline_cell_class = (_item, date) => {
    const todayStart = new Date(`${store.today}T00:00:00`);
    const dayEnd = new Date(todayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    return date >= todayStart && date < dayEnd ? 'plan-gantt-today-cell' : '';
  };
  // 悬停浮标：v10 社区版的 tooltip 模块是死代码（yn 无调用点），用原生 mousemove + 浮层自行实现
  const fmtTip = gantt.date.date_to_str('%Y-%m-%d');
  const tip = document.createElement('div');
  tip.className = 'plan-gantt-hover-tip';
  tip.style.display = 'none';
  document.body.append(tip);
  hoverTip.value = tip;

  const showTip = (ev: MouseEvent) => {
    const id = gantt.locate(ev);
    if (!id || !gantt.isTaskExists(id)) {
      tip.style.display = 'none';
      return;
    }
    const task = gantt.getTask(id);
    const start = typeof task.start_date === 'string' ? task.start_date : fmtTip(task.start_date);
    const end = typeof task.end_date === 'string' ? task.end_date : fmtTip(task.end_date);
    tip.innerHTML = `<b>${escapeGanttHtml(task.text)}</b><br/>${start} ~ ${end}`;
    tip.style.display = 'block';
    const x = Math.min(ev.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
    const y = Math.min(ev.clientY + 14, window.innerHeight - tip.offsetHeight - 8);
    tip.style.left = `${Math.max(x, 8)}px`;
    tip.style.top = `${Math.max(y, 8)}px`;
  };
  const hideTip = () => {
    tip.style.display = 'none';
  };

  const box = ganttRef.value;
  box?.addEventListener('mousemove', showTip);
  box?.addEventListener('mouseleave', hideTip);

  // init 必须先行：v10 的 ext.zoom 等模块由 init 装配，init 前不存在（实测）
  gantt.init(ganttRef.value);

  gantt.ext.zoom.init({ levels: zoomLevels(gantt) });
  applyZoom(gantt, zoom.value);

  // 容器尺寸变化（折叠工具卡/全屏/窗口缩放）时通知 dhtmlx 重排
  if (box) {
    sizeObserver = new ResizeObserver(() => {
      if (ready.value) {
        gantt.setSizes();
      }
    });
    sizeObserver.observe(box);
  }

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

function onHostFullscreenChange() {
  // 全屏/退出后容器尺寸变化，通知 dhtmlx 重排布局
  if (!ready.value) return;
  void nextTick().then(() => gantt.setSizes());
}

onMounted(() => {
  activeEmit = (e, id) => (e === 'open-task' ? emit('open-task', id) : emit('editMilestone', id));
  document.addEventListener('fullscreenchange', onHostFullscreenChange);
  initGantt();
});

onBeforeUnmount(() => {
  // 单例跨挂载复用：只清数据与当日 marker，不 destructor（社区版单例销毁后不可复用）
  document.removeEventListener('fullscreenchange', onHostFullscreenChange);
  sizeObserver?.disconnect();
  sizeObserver = null;
  hoverTip.value?.remove();
  hoverTip.value = null;
  activeEmit = null;
  ready.value = false;
  gantt.clearAll();
});
</script>

<template>
  <div class="h-full flex flex-col gap-4px">
    <div class="text-12px op-40">{{ $t('page.projectManage.projectPlan.gantt.hint') }}</div>
    <div ref="ganttRef" class="plan-gantt-box size-full min-h-420px min-w-800px overflow-auto" />
  </div>
</template>

<style>
/* 甘特图样式为全局注入（dhtmlx 渲染在组件外层 DOM），不加 scoped */
.plan-gantt-hover-tip {
  position: fixed;
  z-index: 3000;
  pointer-events: none;
  max-width: 480px;
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 12px;
  line-height: 18px;
  color: #fff;
  background: rgba(31, 31, 31, 0.92);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
  word-break: break-all;
}
.plan-gantt-box {
  height: 560px;
}
/* 视图卡片（页面 flex-1 / 全屏）纵向弹性：header 固定，content 占满剩余高度并裁剪，
   甘特盒/表格在 content 内自适应；工具栏/指标条折叠后卡片变高时随之撑满，
   尺寸变化由 ResizeObserver 通知 dhtmlx setSizes 重排 */
.plan-view-card {
  display: flex;
  flex-direction: column;
}
.plan-view-card .n-card__content {
  flex: 1;
  min-height: 0;
  height: auto;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.plan-view-card .plan-gantt-box {
  flex: 1;
  height: auto;
  min-height: 420px;
}
.plan-gantt-today-cell {
  background: rgba(207, 19, 34, 0.08);
}
</style>
