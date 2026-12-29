declare namespace Api {
  namespace OnlineUpdate {
    /** 任务阶段（与 updater status.json 的 phase 一致） */
    type Phase =
      | 'IDLE'
      | 'QUEUED'
      | 'RUNNING'
      | 'RESTARTING'
      | 'PROBING'
      | 'SUCCESS'
      | 'ROLLING_BACK'
      | 'ROLLED_BACK'
      | 'ROLLBACK_FAILED'
      | 'FAILED'
      | 'STALLED';

    /** 前端 dist_releases 中的一个可回滚版本（含原始链接目标） */
    interface FrontendRelease {
      id: string;
      time?: string | null;
      path: string;
      isCurrent?: boolean;
      isOriginal?: boolean;
    }

    /** updater 运行副本 / 仓库脚本的版本信息 */
    interface UpdaterVersionInfo {
      version: string;
      protocol?: number | string;
      sha256?: string;
      path?: string;
      mtime?: string;
    }

    /** 需要人工（root）完成的 systemd / sudoers 变更 */
    interface RequiresManualItem {
      kind: 'systemd' | 'sudoers';
      detail: string;
    }

    /** updater 状态组 */
    interface UpdaterInfo {
      active: boolean;
      /** systemd 单元是否已配置（systemctl cat 成功）；未部署对应后端版本时为 undefined */
      unitConfigured?: boolean;
      parentWritable: boolean;
      inSync?: boolean;
      minRequiredVersion?: string | null;
      deployed: UpdaterVersionInfo | null;
      repo: UpdaterVersionInfo | null;
      requiresManual: RequiresManualItem[] | null;
    }

    /** 总览-后端信息 */
    interface BackendInfo {
      repoPath: string;
      headSha: string;
      headSubject?: string;
      branch?: string;
      dirtyFiles?: string[];
      serviceActive: boolean;
      port?: number;
    }

    /** 总览-前端信息 */
    interface FrontendInfo {
      distPath: string;
      isSymlink: boolean;
      realPath?: string;
      indexMtime?: string;
      parentWritable: boolean;
      releases: FrontendRelease[];
    }

    /** 互斥占用信息 */
    interface BusyInfo {
      taskId: string;
      type: 'frontend' | 'backend' | 'rollback_frontend' | 'rollback_backend';
      operator: string;
      startedAt: string;
    }

    /** 状态总览（getOverview） */
    interface Overview {
      layoutOk: boolean;
      layoutError?: { code: string; msg: string } | null;
      frontend: FrontendInfo;
      backend: BackendInfo;
      updater: UpdaterInfo;
      busy: BusyInfo | null;
    }

    /** 上传初始化参数 */
    interface UploadInitParams {
      fileName: string;
      size: number;
      sha256: string;
      chunkSize: number;
      totalChunks: number;
      source: 'zip' | 'folder';
      rawSize?: number;
      fileCount?: number;
    }

    /** 上传初始化结果（相同 sha256+size 的未完成上传可续传） */
    interface UploadInitResult {
      uploadId: string;
      chunkSize: number;
      received: number[];
    }

    /** 分片上传结果 */
    interface UploadChunkResult {
      uploadId: string;
      index: number;
      received: number;
    }

    /** 后端预检项 */
    interface PrecheckItem {
      key: string;
      name: string;
      status: 'pass' | 'warn' | 'fail';
      detail?: string;
      suggested?: string;
    }

    /** 上传完成后的预检结果 */
    interface UploadCompleteResult {
      sha256Match: boolean;
      size: number;
      checks: PrecheckItem[];
      entryCount: number;
      rawSize: number;
      hasIndexHtml: boolean;
      canPublish: boolean;
    }

    /** 后端预检步骤计划项（固定/建议命令只读展示） */
    interface PlanStep {
      key: string;
      /** 命令/动作文本 */
      name: string;
      /** 是否建议步骤（区别于固定五条） */
      suggested?: boolean;
    }

    /** 后端预检结果 */
    interface BackendPrecheckResult {
      checks: PrecheckItem[];
      /** 固定步骤名与命令文本（由后端下发，前端只读展示） */
      plan?: PlanStep[] | null;
      canRun: boolean;
    }

    /** 任务步骤（status.json.steps）：后端实际字段为 key/name/suggested/state */
    interface TaskStep {
      kind?: 'fixed' | 'suggested' | 'rollback' | string;
      title?: string;
      detail?: string;
      status?: 'wait' | 'process' | 'run' | 'finish' | 'ok' | 'error' | 'fail' | 'skip' | string;
      key?: string;
      name?: string;
      suggested?: boolean;
      /** pending / running / success / failed */
      state?: string;
      startedAt?: string | null;
      endedAt?: string | null;
    }

    /** 任务详情（getTask 返回 status.json 内容，后端可自由扩展） */
    interface TaskDetail {
      taskId?: string;
      taskType?: 'frontend' | 'backend' | 'rollback_frontend' | 'rollback_backend' | string;
      /** 后端 getTask 原样返回 status.json，阶段字段名为 state */
      state?: Phase | string;
      phase?: Phase | string;
      step?: string;
      errorCode?: string | null;
      errorMsg?: string | null;
      emergencyCmds?: string[] | string | null;
      rolledBack?: boolean;
      steps?: TaskStep[];
      oldSha?: string | null;
      newSha?: string | null;
      startedAt?: string | null;
      endedAt?: string | null;
      operator?: string;
      note?: string;
      /** 失败/回滚失败时返回的手工应急命令文本 */
      manualCommands?: string | null;
      error?: { code?: string; msg?: string } | string | null;
      [key: string]: unknown;
    }

    /** 任务历史行（sys_online_update_task） */
    interface TaskListRecord {
      taskId: string;
      taskType: 'frontend' | 'backend' | 'rollback_frontend' | 'rollback_backend' | string;
      state: string;
      oldSha?: string | null;
      newSha?: string | null;
      operatorName?: string;
      clientIp?: string;
      createdAt?: string;
      startedAt?: string | null;
      endedAt?: string | null;
      errorCode?: string | null;
      errorMsg?: string | null;
      rolledBack?: boolean;
      note?: string;
    }

    /** 任务日志窗口（与 getSchedulerJobRunLogContent 同结构） */
    interface TaskLogContent {
      fileExists: boolean;
      running: boolean;
      totalLines: number;
      startLine: number;
      endLine: number;
      lines: string[];
      hasMoreBefore: boolean;
      hasMoreAfter: boolean;
    }

    /** 任务历史查询参数 */
    interface TaskListParams {
      current: number;
      pageSize: number;
      /** 不传 = 全部；frontend / backend / rollback_frontend / rollback_backend */
      type?: string | null;
    }

    /** 任务日志查询参数（窗口式增量拉取） */
    interface TaskLogParams {
      taskId: string;
      limit?: number;
      before?: number;
      after?: number;
    }

    /** 前端发布参数 */
    interface FrontendPublishParams {
      uploadId: string;
      note?: string;
      confirmPassword: string;
    }

    /** 后端执行更新参数 */
    interface BackendRunParams {
      fetchFirst: boolean;
      keepLocalConfig: boolean;
      autoRollback: boolean;
      note?: string;
      confirmPassword: string;
    }

    /** 回滚参数 */
    interface RollbackParams {
      kind: 'frontend' | 'backend';
      /** kind=backend 时必填（回滚到该任务的更新前 commit） */
      taskId?: string;
      /** kind=frontend 时可带目标 release id */
      releaseId?: string;
      note?: string;
      confirmPassword: string;
    }
  }
}
