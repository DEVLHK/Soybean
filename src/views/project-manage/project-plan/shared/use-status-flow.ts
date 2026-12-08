/**
 * 任务状态流转编排：预判 → 直接流转 / 管理员越权弹窗 / 普通成员拦截提示。
 * 供计划表下拉、看板拖拽、任务抽屉共用；越权弹窗实例挂在页面壳（index.vue）。
 */
import { ref } from 'vue';
import { $t } from '@/locales';
import { useProjectPlanStore, errCode } from '@/store/modules/project-plan';
import { checkMove, taskCode } from './rules';

type Task = Api.ProjectPlan.Task;
type TaskStatus = Api.ProjectPlan.TaskStatus;

interface OverrideContext {
  /** 执行带 overrideReason 的请求；返回是否成功 */
  execute: (reason: string) => Promise<boolean>;
  /** 越权取消/失败时的恢复（如看板卡片回原位） */
  onRollback?: () => void;
}

const overrideVisible = ref(false);
const overrideLoading = ref(false);
const overrideBlockReason = ref('');
const overrideActionText = ref('');
let pendingOverride: OverrideContext | null = null;

export function statusText(status: TaskStatus) {
  return $t(`page.projectManage.projectPlan.status.${status}` as App.I18n.I18nKey);
}

export function msStatusText(status: Api.ProjectPlan.MilestoneStatus) {
  return $t(`page.projectManage.projectPlan.msStatus.${status}` as App.I18n.I18nKey);
}

/** 管理员越权成功提示 */
function toastOverrideSuccess() {
  window.$message?.success($t('page.projectManage.projectPlan.override.success'));
}

export function useStatusFlow() {
  const store = useProjectPlanStore();

  function blockText(blockedBy: string[]): string {
    return ($t('page.projectManage.projectPlan.rule.depBlocked') as string).replace('{tasks}', blockedBy.join('、'));
  }

  function badFlowText(task: Task, to: TaskStatus): string {
    const template = $t('page.projectManage.projectPlan.rule.badFlow') as string;
    return template.replace('{from}', statusText(task.status)).replace('{to}', statusText(to));
  }

  function overrideActionTextOf(task: Task, to: TaskStatus): string {
    return ($t('page.projectManage.projectPlan.override.actionText') as string)
      .replace('{code}', taskCode(task))
      .replace('{from}', statusText(task.status))
      .replace('{to}', statusText(to));
  }

  /**
   * 发起状态流转。返回 'ok' | 'blocked' | 'failed'。
   * blocked：已弹越权弹窗（管理员）或已 toast 并回滚（普通成员）。
   */
  function requestStatusChange(
    task: Task,
    to: TaskStatus,
    opts?: { onRollback?: () => void }
  ): 'ok' | 'blocked' | 'failed' {
    const strict = store.plan?.strictDependency ?? true;
    const check = checkMove(task, to, store.tasks, strict);

    if (!check.ok) {
      const msg = check.msgKind === 'depBlocked' ? blockText(check.blockedBy ?? []) : badFlowText(task, to);
      if (store.me.isAdmin) {
        openOverride(msg, overrideActionTextOf(task, to), {
          execute: async reason => {
            const resp = await store.changeTaskStatus({
              taskId: task.taskId,
              toStatus: to,
              version: task.version,
              overrideReason: reason
            });
            return !resp.error && Boolean(resp.data);
          },
          onRollback: opts?.onRollback
        });
        return 'blocked';
      }
      window.$message?.warning(msg);
      opts?.onRollback?.();
      return 'blocked';
    }

    void doChange(task.taskId, to, opts?.onRollback);
    return 'ok';
  }

  async function doChange(taskId: number, to: TaskStatus, onRollback?: () => void) {
    const task = store.taskById(taskId);
    if (!task) {
      onRollback?.();
      return;
    }
    const resp = await store.changeTaskStatus({ taskId, toStatus: to, version: task.version });
    if (resp.error || !resp.data) {
      if (errCode(resp.error) === 'E7003') {
        window.$message?.error($t('page.projectManage.projectPlan.err.E7003'));
      } else {
        window.$message?.error($t('page.projectManage.projectPlan.err.generic'));
      }
      onRollback?.();
    }
  }

  /** 打开越权弹窗（供抽屉等复用） */
  function openOverride(blockReason: string, actionText: string, ctx: OverrideContext) {
    overrideBlockReason.value = blockReason;
    overrideActionText.value = actionText;
    pendingOverride = ctx;
    overrideVisible.value = true;
  }

  async function confirmOverride(reason: string) {
    const ctx = pendingOverride;
    if (!ctx) return;
    overrideLoading.value = true;
    const okFlag = await ctx.execute(reason);
    overrideLoading.value = false;
    if (!okFlag) {
      window.$message?.error($t('page.projectManage.projectPlan.err.E7103'));
      return;
    }
    pendingOverride = null;
    overrideVisible.value = false;
    toastOverrideSuccess();
  }

  function cancelOverride() {
    pendingOverride?.onRollback?.();
    pendingOverride = null;
  }

  return {
    overrideVisible,
    overrideLoading,
    overrideBlockReason,
    overrideActionText,
    requestStatusChange,
    openOverride,
    confirmOverride,
    cancelOverride,
    statusText,
    msStatusText,
    blockText,
    badFlowText,
    overrideActionTextOf
  };
}
