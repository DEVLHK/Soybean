declare namespace Api {
  namespace ReleaseManage {
    type ReleaseStatus = 'draft' | 'reviewing' | 'approved' | 'releasing' | 'rejected' | 'released' | 'cancelled';
    type ApproverType = 'role' | 'post' | 'user';
    type PassMode = 'any' | 'all';
    type NodeStatus = 'pending' | 'waiting' | 'approved' | 'rejected' | 'skipped';
    type TemplateStatus = 'enabled' | 'disabled';

    interface EnumItem {
      code: string;
      cnDescription: string;
      enDescription: string;
      subType: string;
      sort: number;
    }

    interface ProjectOption {
      projectId: string;
      projectName: string;
    }

    interface RoleOption {
      id: number;
      roleCode: string;
      roleName: string;
    }

    interface UserOption {
      id: number;
      userName: string;
      nickName: string;
    }

    interface PostOption {
      postName: string;
      projects: string[];
    }

    interface BaseOptions {
      enums: Record<string, EnumItem[]>;
      projects: ProjectOption[];
      roles: RoleOption[];
      users: UserOption[];
      posts: PostOption[];
      currentUser: { id: number; name: string; isAdmin: boolean };
    }

    interface ConditionExpr {
      always?: boolean;
      any?: string[];
      all?: string[];
    }

    interface WfNode {
      id?: number;
      nodeOrder?: number;
      nodeName: string;
      approverType: ApproverType;
      approverTargets: string[];
      approverLabels?: string[];
      passMode: PassMode;
      conditionExpr: ConditionExpr;
    }

    interface WfTemplate {
      id: number;
      bizType: string;
      name: string;
      projectId: string;
      projectName: string;
      envCode: string;
      version: number;
      status: TemplateStatus;
      description: string;
      createdBy: string;
      updatedBy: string;
      createdAt: string;
      updatedAt: string;
      nodes: WfNode[];
    }

    interface WfSaveBody {
      id?: number | null;
      bizType?: string;
      name: string;
      projectId: string;
      envCode: string;
      status: TemplateStatus;
      description: string;
      nodes: WfNode[];
    }

    interface WfInstance {
      id: number;
      templateId: number;
      templateName: string;
      templateVersion: number;
      roundNo: number;
      currentNodeOrder: number;
      status: string;
      startedBy: string;
      startedAt: string;
      finishedAt: string;
    }

    interface WfAction {
      userId: number;
      userName: string;
      action: string;
      comment: string;
      time: string;
    }

    interface WfInstanceNode extends WfNode {
      id: number;
      nodeOrder: number;
      approverLabels: string[];
      instanceId: number;
      roundNo: number;
      conditionMatched: boolean;
      status: NodeStatus;
      actedBy: number | null;
      actedByName: string;
      comment: string;
      actedAt: string;
      actions: WfAction[];
      candidates: string[];
    }

    interface ManualRef {
      id: number;
      reqNo: string;
      version: string;
      status: ReleaseStatus;
    }

    interface ManualSummary {
      id: number;
      docCode: string;
      projectId: string;
      projectName: string;
      moduleName: string;
      title: string;
      chapter: string;
      lang: string;
      currentVersion: string;
      status: 'draft' | 'published' | 'shared';
      /** 共享链接（发布后通过「分享」填写），未分享过为空字符串 */
      shareLink?: string;
      ownerName: string;
      updatedBy: string;
      createdAt: string;
      updatedAt: string;
      refs?: ManualRef[];
      refCount?: number;
    }

    interface ManualDetail extends ManualSummary {
      contentMd: string;
      refs: ManualRef[];
      refCount: number;
      versionCount: number;
    }

    interface ManualListParams {
      projectId?: string;
      includeGlobal?: boolean;
      moduleName?: string;
      lang?: string;
      status?: string;
      keyword?: string;
    }

    interface ManualSaveBody {
      id?: number | null;
      docCode: string;
      projectId: string;
      moduleName: string;
      title: string;
      chapter: string;
      lang: string;
      contentMd: string;
      /** 维护人由后端默认写入当前登录用户，前端可不传 */
      ownerName?: string;
    }

    interface ManualVersion {
      id: number;
      manualId: number;
      version: string;
      changeLog: string;
      status: string;
      /** 该版本分享时的共享链接 */
      shareLink?: string;
      createdByName: string;
      createdAt: string;
      contentMd?: string;
    }

    type DeliverableFileRole = 'backup' | 'update' | 'main' | 'rollback';

    interface DeliverableFileRef {
      fileId: number;
      fileRole: DeliverableFileRole;
      originalName: string;
      fileSize: number;
      /** 文件内容与文件名不一致时的提示，仅前端展示，不提交 */
      contentWarning?: string;
    }

    /** DB Script 专用数据库信息（不含密码） */
    interface DbInfo {
      dbIp: string;
      dbName: string;
      schemaName: string;
      execUser: string;
      /** DB Script 脚本类型，全局 common_code DB_SCRIPT_TYPE，默认 DML */
      scriptType: string;
    }

    interface DbOption {
      value: string;
      cnDescription: string;
      enDescription: string;
    }

    type OptionFieldKey = 'dbIp' | 'dbName' | 'schemaName' | 'execUser' | 'nacosGroup';
    type DbOptionMap = Record<OptionFieldKey, DbOption[]>;

    interface DbOptionsOutput {
      projectId: string;
      options: DbOptionMap;
      types?: Record<string, string>;
      mappingErrors?: Record<string, string>;
      envMessage?: string;
    }

    interface DeliverableInput {
      /** DB Script 专用：数据库 IP、数据库名、Schema 名、执行用户名 */
      dbInfo?: DbInfo | null;
      /** Nacos Config 专用：Group */
      nacosGroup?: string | null;
      deliverableType: string;
      deliverableId: string;
      files?: DeliverableFileRef[];
      changeDesc: string;
      sopChapter: string;
      bankExecutor: string;
      plannedTime: string;
      remark: string;
      /** 关联缺陷号（选填，多个） */
      relatedBugIds?: string[];
      /** 关联需求编号（选填，多个） */
      relatedReqIds?: string[];
      /** Mobile App 专用：iOS 包下载链接（Mobile App 必填，http(s) 链接） */
      iosDownloadUrl?: string;
      /** Mobile App 专用：Android 包下载链接（Mobile App 必填，http(s) 链接） */
      androidDownloadUrl?: string;
      /** KMS Secret 专用：K8s Namespace（KMS Secret 必填） */
      k8sNamespace?: string;
      /** KMS Secret 专用：以下字段先自动生成、申请人可修改；文件名放在 deliverableId */
      kmsCluster?: string;
      kmsSecretPath?: string;
      kmsGitlabPath?: string;
    }

    interface Deliverable extends DeliverableInput {
      id: number;
      requestId: number;
      sortOrder: number;
      execStatus: string;
      done: boolean;
      /** KMS Secret 专用：后端按发版单当前目标环境生成的 KMS 文件信息；其他类型为 null */
      kmsInfo?: KmsInfo | null;
      /** 提交人用户 ID（字符串形式，与 base.currentUser.id 比对时统一转字符串） */
      submitterId: string;
      submitterName: string;
    }

    /** 保存交付物：带 id 表示更新本人已有行，不带 id 表示新增；未包含的本人旧行视为删除 */
    interface DeliverableSaveItem extends DeliverableInput {
      id?: number | null;
      copied?: boolean;
    }

    interface DeliverablesSaveBody {
      id: number;
      deliverables: DeliverableSaveItem[];
    }

    interface DeliverablesSaveOutput {
      id: number;
      deliverables: Deliverable[];
      deliverableTypes: string[];
      manualIds: number[];
      currentUserId: string;
    }

    interface Progress {
      total: number;
      done: number;
      completed: number;
      rolledBack: number;
      percent: number;
    }

    interface ReleaseFields {
      projectId: string;
      version: string;
      releaseDate: string;
      releaseWindow: string;
      targetEnv: string;
      deliverableTypes: string[];
      features: string;
      bugs: string;
      refIds: string;
      dbChange: boolean;
      highRisk: boolean;
      impact: string;
      rollbackPlan?: string;
      bankExecutor?: string;
      mrIds?: string;
      smokeChecklist: string;
      ownerName: string;
      remarks: string;
      manualIds: number[];
    }

    interface ReleaseRecord extends ReleaseFields {
      id: number;
      reqNo: string;
      projectName: string;
      sopChapters: string;
      status: ReleaseStatus;
      applicantId: number;
      applicantName: string;
      workflowInstanceId: number | null;
      mailGeneratedAt: string;
      /** 共享给银行的资源包地址（邮件模板 Packages 节超链接） */
      packageShareLink: string;
      createdAt: string;
      updatedAt: string;
      currentNodeName?: string;
      currentNodeApprovers?: string[];
      /** 全部交付物的关联需求编号汇总去重 */
      aggregatedReqIds?: string[];
      /** 全部交付物的关联缺陷号汇总去重 */
      aggregatedBugIds?: string[];
    }

    interface ReleaseDetail extends ReleaseRecord {
      deliverables: Deliverable[];
      progress: Progress;
      manuals: ManualSummary[];
      /** 全部交付物的关联需求编号汇总去重 */
      aggregatedReqIds?: string[];
      /** 全部交付物的关联缺陷号汇总去重 */
      aggregatedBugIds?: string[];
      workflowInstance: WfInstance | null;
      workflowInstances: WfInstance[];
      nodes: WfInstanceNode[];
      matchedTemplate: { id: number; name: string; version: number } | null;
      previewNodes: WfInstanceNode[];
      canCurrentUserApprove: boolean;
    }

    interface ReleaseListParams extends Api.Common.CommonSearchParams {
      projectId?: string;
      status?: string;
      targetEnv?: string;
      deliverableType?: string;
      keyword?: string;
    }

    interface ReleaseListOutput extends Api.Common.PaginatingQueryRecord<ReleaseRecord> {
      summary: Record<string, number>;
    }

    interface ReleaseSaveBody extends ReleaseFields {
      id?: number | null;
      deliverables: DeliverableInput[];
      submit: boolean;
    }

    /** KMS Secret：后端按目标环境生成的文件信息 */
    interface KmsInfo {
      env: string;
      configured: boolean;
      cluster: string;
      /** Secret 路径前缀 */
      prefix: string;
      namespace: string;
      secretPath: string;
      fileName: string;
      repoUrl: string;
      repoDir: string;
      /** GitLab 完整路径：默认 = 仓库地址 + 目标目录 + 文件名 */
      gitlabPath: string;
      /** 是否有申请人手动修改过的内容 */
      customized?: boolean;
    }

    /** KMS Secret：某目标环境的映射；configured=false 表示尚未配置 */
    type KmsEnvConfig = KmsInfo;

    interface KmsConfig {
      repoUrl: string;
      envs: KmsEnvConfig[];
    }

    interface KmsNamespaceList {
      projectId: string;
      list: string[];
      type?: string;
      envMessage?: string;
    }
  }
}
