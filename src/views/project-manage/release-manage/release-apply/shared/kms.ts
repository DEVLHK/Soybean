/** KMS Secret 交付物：按发版单目标环境的 KMS 映射生成文件信息（与后端 kms.py 口径一致；以后端为准） */

export const KMS_TYPE = 'kms';
export const KMS_NS_MAX = 32;
export const KMS_NS_RE = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;
export const KMS_NOT_CONFIGURED = '尚未配置';

export type KmsEnvConfig = Api.ReleaseManage.KmsEnvConfig;

/** 取目标环境的映射；未配置返回 null */
export function kmsEnvOf(envs: KmsEnvConfig[] | undefined, env: string | undefined): KmsEnvConfig | null {
  const hit = (envs || []).find(e => e.env === env);
  return hit && hit.configured ? hit : null;
}

export function kmsFileName(ns: string | undefined): string {
  const n = (ns || '').trim();
  return n ? `${n}_secret_update.dat` : '';
}

/** 自动生成、申请人可修改的字段（文件名单独存 deliverableId） */
export interface KmsForm {
  cluster: string;
  secretPath: string;
  gitlabPath: string;
}

export interface KmsState extends KmsForm {
  namespace: string;
  fileName: string;
}

export type KmsInfo = KmsState & { configured: boolean; customized?: boolean };

export function emptyKmsForm(): KmsForm {
  return { cluster: '', secretPath: '', gitlabPath: '' };
}

/** GitLab 完整路径自动值 = 仓库 URL + 仓库目录 + 文件名；环境未配置时为空 */
export function kmsGitlabPath(
  cfg: Api.ReleaseManage.KmsConfig | null | undefined,
  env: string | undefined,
  fileName: string
): string {
  const m = kmsEnvOf(cfg?.envs, env);
  const repoUrl = cfg?.repoUrl || '';
  return m && repoUrl && fileName ? `${repoUrl}${m.repoDir}${fileName}` : '';
}

type KmsConfigArg = Api.ReleaseManage.KmsConfig | null | undefined;

/** 按目标环境与 Namespace 生成的默认值 */
function autoKms(cfg: KmsConfigArg, env: string | undefined, namespace: string) {
  const m = kmsEnvOf(cfg?.envs, env);
  return {
    cluster: m?.cluster || '',
    secretPath: m && namespace ? `${m.prefix}${namespace}` : ''
  };
}

/** 应用一次修改：未改过（仍等于自动值）或为空的字段跟随更新，申请人改过的保持不变 */
export function applyKmsChange(
  cfg: KmsConfigArg,
  env: string | undefined,
  cur: KmsState,
  patch: Partial<KmsState>
): KmsState {
  const next: KmsState = { ...cur, ...patch };
  if (patch.namespace !== undefined) {
    const before = autoKms(cfg, env, cur.namespace);
    const after = autoKms(cfg, env, next.namespace);
    (['cluster', 'secretPath'] as const).forEach(k => {
      if (!cur[k] || cur[k] === before[k]) next[k] = after[k];
    });
    if (!cur.fileName || cur.fileName === kmsFileName(cur.namespace)) next.fileName = kmsFileName(next.namespace);
  }
  if (patch.gitlabPath === undefined && (!cur.gitlabPath || cur.gitlabPath === kmsGitlabPath(cfg, env, cur.fileName))) {
    next.gitlabPath = kmsGitlabPath(cfg, env, next.fileName);
  }
  return next;
}

/** 恢复为自动生成的内容（关闭「手动修改」时使用） */
export function resetKms(cfg: KmsConfigArg, env: string | undefined, namespace: string): KmsState {
  return applyKmsChange(cfg, env, { ...emptyKmsForm(), namespace, fileName: '' }, { namespace });
}

/** 生成展示信息；优先使用后端返回的 kmsInfo（含申请人的修改），目标环境不同时按新环境重新生成 */
export function buildKmsInfo(
  cfg: KmsConfigArg,
  env: string | undefined,
  ns: string | undefined,
  serverInfo?: Api.ReleaseManage.KmsInfo | null,
  file?: string
): KmsInfo {
  const namespace = (ns || '').trim();
  if (serverInfo && serverInfo.env === env && (serverInfo.namespace || '') === namespace) return { ...serverInfo };
  const auto = autoKms(cfg, env, namespace);
  const fileName = (file || '').trim() || kmsFileName(namespace);
  return {
    configured: Boolean(kmsEnvOf(cfg?.envs, env)),
    namespace,
    fileName,
    ...auto,
    customized: Boolean(namespace && fileName !== kmsFileName(namespace)),
    gitlabPath: kmsGitlabPath(cfg, env, fileName)
  };
}

/** 缺少的必填项名称 */
export function kmsMissing(v: KmsState): string[] {
  const labels: [keyof KmsState, string][] = [
    ['namespace', 'K8s Namespace'],
    ['cluster', 'KMS 集群'],
    ['secretPath', '目标 Secret 路径'],
    ['fileName', '文件名'],
    ['gitlabPath', 'GitLab 完整路径']
  ];
  return labels.filter(([k]) => !(v[k] || '').trim()).map(([, label]) => label);
}

/** 格式校验：合法返回空串（与后端 kms.py 一致） */
export function kmsFormatError(v: KmsState): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(v.fileName.trim())) {
    return '文件名只能包含字母、数字、点、下划线和连字符，须以字母或数字开头，且不超过 128 个字符';
  }
  if (/\s/.test(v.cluster.trim())) return 'KMS 集群不能包含空格';
  if (/\s/.test(v.secretPath.trim())) return '目标 Secret 路径不能包含空格';
  const gitlabPath = v.gitlabPath.trim();
  const gitlabError = 'GitLab 完整路径须以 http:// 或 https:// 开头，且不能包含空格或账号信息';
  if (!/^https?:\/\/[^\s@/]+(\/[^\s@]*)?$/i.test(gitlabPath)) return gitlabError;
  try {
    const u = new URL(gitlabPath);
    if (!u.hostname || u.username || u.password) return gitlabError;
  } catch {
    return gitlabError;
  }
  if (gitlabPath.length > 1000) return 'GitLab 完整路径不能超过 1000 个字符';
  return '';
}

/** Namespace 格式校验：合法返回空串 */
export function kmsNamespaceError(ns: string): string {
  const n = (ns || '').trim();
  if (!n) return '请填写 K8s Namespace';
  if (n.length > KMS_NS_MAX) return `不能超过 ${KMS_NS_MAX} 个字符`;
  if (!KMS_NS_RE.test(n)) return '只能用小写字母、数字和连字符，且首尾必须是字母或数字';
  return '';
}

/** 交付物清单展示行（Namespace、Secret 路径、文件名、GitLab 完整路径） */
export function kmsSummaryLines(info: KmsInfo): string[] {
  const ns = info.namespace || '-';
  if (!info.configured && !info.secretPath) return [`Namespace: ${ns}`, `KMS: ${KMS_NOT_CONFIGURED}`];
  return [
    `Namespace: ${ns}`,
    `Secret Path: ${info.secretPath || '-'}`,
    `File Name: ${info.fileName || '-'}`,
    `Repo Path: ${info.gitlabPath || '-'}`
  ];
}
