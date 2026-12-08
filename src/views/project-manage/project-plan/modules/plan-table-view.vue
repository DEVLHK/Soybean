<script setup lang="tsx">
import { computed } from 'vue';
import { NButton, NDropdown, NProgress, NTag } from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
import { $t } from '@/locales';
import { useProjectPlanStore } from '@/store/modules/project-plan';
import { MILESTONE_STATUS_ORDER, TASK_STATUS_ORDER } from '../shared/constants';
import { canFlow, milestoneCode, summarizeMilestone, taskCode } from '../shared/rules';
import { msStatusText, statusText, useStatusFlow } from '../shared/use-status-flow';

defineOptions({ name: 'PlanTableView' });

interface Emits {
  (e: 'open-task', taskId: number): void;
  (e: 'edit-milestone', milestoneId: number): void;
  (e: 'delete-task', task: Api.ProjectPlan.Task): void;
  (e: 'delete-milestone', ms: Api.ProjectPlan.Milestone): void;
}

const emit = defineEmits<Emits>();

const store = useProjectPlanStore();
const flow = useStatusFlow();

function tagType(status: Api.ProjectPlan.TaskStatus) {
  switch (status) {
    case 'doing':
    case 'done':
      return 'info';
    case 'pause':
      return 'warning';
    case 'closed':
      return 'success';
    default:
      return 'default';
  }
}

function msTagType(status: Api.ProjectPlan.MilestoneStatus) {
  switch (status) {
    case 'active':
      return 'warning';
    case 'achieved':
      return 'success';
    case 'delayed':
      return 'error';
    default:
      return 'default';
  }
}

function rowClass(row: PlanRow) {
  return row.kind === 'task' && row.task && store.isTaskOverdue(row.task) ? 'plan-overdue-row' : '';
}

function refStatusText(ref: ReturnType<typeof summarizeMilestone>['refStatus']) {
  switch (ref) {
    case 'allDone':
      return $t('page.projectManage.projectPlan.refStatus.allDone');
    case 'allCancel':
      return $t('page.projectManage.projectPlan.refStatus.allCancel');
    case 'partial':
      return $t('page.projectManage.projectPlan.refStatus.partial');
    case 'notStarted':
      return $t('page.projectManage.projectPlan.refStatus.notStarted');
    default:
      return '';
  }
}

interface PlanRow {
  kind: 'milestone' | 'task' | 'empty';
  key: string;
  task?: Api.ProjectPlan.Task;
  ms?: Api.ProjectPlan.Milestone;
  summary?: ReturnType<typeof summarizeMilestone>;
}

const rows = computed<PlanRow[]>(() => {
  const result: PlanRow[] = [];
  for (const ms of store.visibleMilestones) {
    const list = store.tasksOfMilestone(ms.milestoneId);
    const summary = summarizeMilestone(list);
    result.push({ kind: 'milestone', key: `m-${ms.milestoneId}`, ms, summary });
    if (!list.length) {
      result.push({ kind: 'empty', key: `m-${ms.milestoneId}-empty` });
    }
    for (const t of list) {
      result.push({ kind: 'task', key: `t-${t.taskId}`, task: t });
    }
  }
  return result;
});

function hoursCell(actual: number, est: number) {
  const variance = actual - est;
  return (
    <span class={variance > 0 ? 'text-error font-600' : ''}>
      {actual.toFixed(1)} / {est.toFixed(1)}（
      <span class={variance > 0 ? 'text-error' : ''}>
        {variance > 0 ? '+' : ''}
        {variance.toFixed(1)}
      </span>
      ）
    </span>
  );
}

function onStatusPick(row: PlanRow, status: string) {
  const task = row.task;
  if (!task || task.status === status) return;
  flow.requestStatusChange(task, status as Api.ProjectPlan.TaskStatus);
}

function taskStatusOptions(task: Api.ProjectPlan.Task): DropdownOption[] {
  // 普通成员：当前状态 + 合法目标；管理员：全部六种
  const list = store.me.isAdmin
    ? TASK_STATUS_ORDER
    : [task.status, ...TASK_STATUS_ORDER.filter(s => s !== task.status && canFlow(task.status, s))];
  return list.map(s => ({ key: s, label: statusText(s), disabled: s === task.status }));
}

const columns = computed<DataTableColumns<PlanRow>>(() => [
  {
    title: $t('page.projectManage.projectPlan.table.item'),
    key: 'name',
    align: 'left',
    minWidth: 220,
    render(row) {
      if (row.kind === 'empty') {
        return <span class="op-40 text-13px">{$t('page.projectManage.projectPlan.empty.noTask')}</span>;
      }
      if (row.kind === 'milestone') {
        const ms = row.ms!;
        return (
          <div class="flex items-center gap-8px">
            <NTag size="small" type="warning">
              {$t('page.projectManage.projectPlan.table.milestone')}
            </NTag>
            <span class="font-600">
              {milestoneCode(ms.msNo)} {ms.name}
            </span>
          </div>
        );
      }
      const t = row.task!;
      return (
        <NButton text type="primary" onClick={() => emit('open-task', t.taskId)}>
          {taskCode(t)} {t.name}
        </NButton>
      );
    }
  },
  {
    title: $t('page.projectManage.projectPlan.table.owner'),
    key: 'owner',
    width: 100,
    render: row => <span>{row.kind === 'task' ? row.task!.ownerName || row.task!.ownerAccount : '—'}</span>
  },
  {
    title: $t('page.projectManage.projectPlan.table.start'),
    key: 'start',
    width: 105,
    render: row => (
      <span>{row.kind === 'milestone' ? msSpan(row) : row.kind === 'task' ? row.task!.startDate : '—'}</span>
    )
  },
  {
    title: $t('page.projectManage.projectPlan.table.end'),
    key: 'end',
    width: 105,
    render: row => (
      <span>{row.kind === 'milestone' ? row.ms!.dueDate : row.kind === 'task' ? row.task!.endDate : '—'}</span>
    )
  },
  {
    title: $t('page.projectManage.projectPlan.table.hours'),
    key: 'hours',
    width: 170,
    render: row => {
      if (row.kind === 'milestone' && row.summary) {
        return hoursCell(row.summary.actualHours, row.summary.estHours);
      }
      if (row.kind === 'task') {
        return hoursCell(row.task!.actualHours, row.task!.estHours);
      }
      return <span />;
    }
  },
  {
    title: $t('page.projectManage.projectPlan.table.progress'),
    key: 'progress',
    width: 130,
    render(row) {
      const pct =
        row.kind === 'milestone' ? (row.summary?.weightedProgress ?? 0) : row.kind === 'task' ? row.task!.progress : 0;
      return <NProgress type="line" percentage={pct} height={8} border-radius={4} show-indicator={false} />;
    }
  },
  {
    title: $t('page.projectManage.projectPlan.table.status'),
    key: 'status',
    width: 150,
    render(row) {
      if (row.kind === 'task') {
        const t = row.task!;
        return (
          <NDropdown
            options={taskStatusOptions(t)}
            trigger="click"
            onSelect={(key: string | number) => onStatusPick(row, String(key))}
          >
            <NTag size="small" type={tagType(t.status)} class="cursor-pointer">
              {statusText(t.status)} ▾
            </NTag>
          </NDropdown>
        );
      }
      if (row.kind === 'milestone' && row.ms && row.summary) {
        const ms = row.ms;
        return (
          <div class="flex flex-col gap-2px">
            <NDropdown
              options={MILESTONE_STATUS_ORDER.map(s => ({ key: s, label: msStatusText(s) }))}
              trigger="click"
              onSelect={(key: string | number) => {
                void store.updateMilestone({
                  milestoneId: ms.milestoneId,
                  name: ms.name,
                  dueDate: ms.dueDate,
                  status: key as Api.ProjectPlan.MilestoneStatus,
                  version: ms.version
                });
              }}
            >
              <NTag size="small" type={msTagType(ms.status)} class="cursor-pointer">
                {msStatusText(ms.status)} ▾
              </NTag>
            </NDropdown>
            <span class="text-12px op-40">{refStatusText(row.summary.refStatus)}</span>
          </div>
        );
      }
      return <span />;
    }
  },
  {
    title: $t('page.projectManage.projectPlan.table.priority'),
    key: 'priority',
    width: 70,
    render: row =>
      row.kind === 'task' ? (
        <span class={row.task!.priority === 1 ? 'text-error font-600' : ''}>P{row.task!.priority}</span>
      ) : (
        <span />
      )
  },
  {
    title: $t('page.projectManage.projectPlan.table.preds'),
    key: 'preds',
    width: 110,
    render: row =>
      row.kind === 'task' && row.task!.predecessorIds.length ? (
        <span>
          {row
            .task!.predecessorIds.map(id => {
              const pred = store.taskById(id);
              return pred ? taskCode(pred) : `#${id}`;
            })
            .join('、')}
        </span>
      ) : (
        <span>—</span>
      )
  },
  {
    title: $t('page.projectManage.projectPlan.table.overdue'),
    key: 'overdue',
    width: 70,
    render: row => {
      const overdue =
        row.kind === 'task'
          ? store.isTaskOverdue(row.task!)
          : row.ms
            ? row.ms.dueDate < store.today && row.ms.status !== 'achieved'
            : false;
      return overdue ? <span class="text-error">{$t('page.projectManage.projectPlan.overdue.yes')}</span> : <span />;
    }
  },
  {
    title: $t('page.projectManage.projectPlan.table.actions'),
    key: 'actions',
    width: 120,
    render(row) {
      if (row.kind === 'task' && row.task) {
        return (
          <div class="flex gap-8px">
            <NButton text type="primary" size="tiny" onClick={() => emit('open-task', row.task!.taskId)}>
              {$t('page.projectManage.projectPlan.common.edit')}
            </NButton>
            <NButton text type="error" size="tiny" onClick={() => emit('delete-task', row.task!)}>
              {$t('page.projectManage.projectPlan.common.delete')}
            </NButton>
          </div>
        );
      }
      if (row.kind === 'milestone' && row.ms) {
        return (
          <div class="flex gap-8px">
            <NButton text type="primary" size="tiny" onClick={() => emit('edit-milestone', row.ms!.milestoneId)}>
              {$t('page.projectManage.projectPlan.common.edit')}
            </NButton>
            <NButton text type="error" size="tiny" onClick={() => emit('delete-milestone', row.ms!)}>
              {$t('page.projectManage.projectPlan.common.delete')}
            </NButton>
          </div>
        );
      }
      return <span />;
    }
  }
]);

function msSpan(row: PlanRow) {
  const list = store.tasksOfMilestone(row.ms!.milestoneId);
  return list.length ? list.map(t => t.startDate).sort()[0] : row.ms!.dueDate;
}
</script>

<template>
  <NDataTable
    size="small"
    :single-line="false"
    :scroll-x="1360"
    :columns="columns"
    :data="rows"
    :row-key="(row: PlanRow) => row.key"
    :row-class-name="rowClass"
  />
</template>

<style scoped>
:deep(.plan-overdue-row td) {
  background: rgba(245, 181, 181, 0.25);
}
</style>
