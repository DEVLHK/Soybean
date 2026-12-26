import { request } from '../request';

const PREFIX = '/projectList';

/** 后端 enabled 为 'Y' / 'N'，前端统一转成 boolean */
export function toEnabledBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  const s = String(val ?? '')
    .trim()
    .toUpperCase();
  return s === 'Y' || s === 'TRUE' || s === '1';
}

/** 前端 boolean 转后端 'Y' / 'N' */
export function toEnabledFlag(val: unknown): 'Y' | 'N' {
  return toEnabledBool(val) ? 'Y' : 'N';
}

function normalizeCounts(raw: Record<string, any> | null | undefined): ProjectChildCounts {
  const c = raw ?? {};
  const num = (...keys: string[]) => {
    for (const k of keys) {
      if (c[k] !== undefined && c[k] !== null) return Number(c[k]) || 0;
    }
    return 0;
  };
  const counts = {
    env: num('env', 'envCount'),
    server: num('server', 'serverCount'),
    service: num('service', 'serviceCount'),
    git: num('git', 'gitCount'),
    legacyService: num('legacyService', 'legacyServiceCount'),
    logPath: num('logPath', 'logPathCount'),
    cbs: num('cbs', 'cbsCount'),
    dbParam: num('dbParam', 'dbCount'),
    pmsParam: num('pmsParam', 'pmsCount'),
    holidaySheet: num('holidaySheet', 'holidaySheetCount')
  };
  const sum = Object.values(counts).reduce((a, b) => a + b, 0);
  return { ...counts, total: c.total !== undefined && c.total !== null ? Number(c.total) || 0 : sum };
}

function normalizeProject<T extends Record<string, any>>(item: T) {
  return {
    ...item,
    enabled: toEnabledBool(item.enabled),
    ...('counts' in item ? { counts: normalizeCounts(item.counts) } : {})
  };
}

export interface ProjectChildCounts {
  env: number;
  server: number;
  service: number;
  git: number;
  legacyService: number;
  logPath: number;
  cbs: number;
  dbParam: number;
  pmsParam: number;
  holidaySheet: number;
  total: number;
}

export interface ProjectListItem {
  projectId: string;
  projectName: string;
  countryCode: string;
  serviceIp: string;
  enabled: boolean;
  createTime: string;
  updateTime: string;
  counts: ProjectChildCounts;
}

export interface ProjectOptionItem {
  projectId: string;
  projectName: string;
  countryCode: string;
  serviceIp: string;
  enabled: boolean;
}

export interface EnvItem {
  id?: number;
  projectId: string;
  envId: string;
  envName: string;
  envType: string;
  envDesc: string;
  serverCount?: number;
  serviceCount?: number;
  cbsCount?: number;
  createTime?: string;
  updateTime?: string;
}

export interface ServerItem {
  id?: number;
  projectId: string;
  envId: string;
  serverId: string;
  serverName: string;
  serverHost: string;
  serverPort: number;
  sshUser: string;
  sshAuthType: string;
  sshKeyPath: string;
  isGateway: number;
  gatewayServerId: string;
  serverDesc: string;
  status: number;
  createTime?: string;
  updateTime?: string;
}

export interface ServiceItem {
  id?: number;
  projectId: string;
  envId: string;
  serverId: string;
  serviceCode: string;
  serviceName: string;
  serviceType: string;
  gitCode: string;
  deployPath: string;
  logPath: string;
  logFilePattern: string;
  logFormat: string;
  healthCheckUrl: string;
  healthCheckCmd: string;
  startCmd: string;
  stopCmd: string;
  restartCmd: string;
  servicePort: number | null;
  status: number;
  serviceDesc: string;
  createTime?: string;
  updateTime?: string;
}

export interface GitItem {
  id?: number;
  projectId: string;
  gitCode: string;
  gitName: string;
  gitType: string;
  gitUrl: string;
  defaultBranch: string;
  authType: string;
  accessToken: string;
  hasAccessToken?: boolean;
  sshKeyPath: string;
  localCachePath: string;
  gitDesc: string;
  status: number;
  createTime?: string;
  updateTime?: string;
}

export interface LegacyServiceItem {
  id?: number;
  projectId: string;
  serviceName: string;
  gitUrl: string;
  serviceLogPath: string;
  serviceType: string;
  createTime?: string;
  updateTime?: string;
}

export interface LogPathItem {
  id?: number;
  projectId: string;
  env: string;
  serviceType: string;
  logPath: string;
  createTime?: string;
  updateTime?: string;
}

export interface CbsItem {
  id?: number;
  projectId: string;
  env: string;
  paramKey: string;
  paramValue: string;
  paramDesc: string;
  createTime?: string;
  updateTime?: string;
}

export interface DbParamItem {
  id?: number;
  projectId: string;
  databaseIp: string;
  databasePort: number | null;
  databaseName: string;
  databaseUser: string;
  databasePassword: string;
  hasDatabasePassword?: boolean;
  createTime?: string;
  updateTime?: string;
}

export interface PmsParamItem {
  id?: number;
  projectId: string;
  pmsUrl: string;
  pmsAccount: string;
  pmsPassword: string;
  hasPmsPassword?: boolean;
  pmsKey: string;
  hasPmsKey?: boolean;
  pmsCode: string;
  hasPmsCode?: boolean;
  pmsProjectId: string;
  notifyEmailHost: string;
  notifyEmailPort: number | null;
  notifyEmailUser: string;
  notifyEmailPassword: string;
  hasNotifyEmailPassword?: boolean;
  notifyEmailTo: string;
  notifyWecomUrl: string;
  hasNotifyWecomUrl?: boolean;
  createTime?: string;
  updateTime?: string;
}

export async function fetchGetProjectList(params?: { keyword?: string; countryCode?: string; enabled?: string }) {
  const enabled = params?.enabled ? toEnabledFlag(params.enabled === 'false' ? false : params.enabled) : undefined;
  const { data, error } = await request<{ list: Record<string, any>[] }>({
    url: `${PREFIX}/getList`,
    method: 'get',
    params: { ...params, enabled }
  });
  const list = (data?.list ?? []).map(item => ({
    ...normalizeProject(item),
    counts: normalizeCounts(item.counts)
  })) as unknown as ProjectListItem[];
  return { data: list, error };
}

export async function fetchGetProjectOptions(includeDisabled = false) {
  const { data, error } = await request<{ list: Record<string, any>[] }>({
    url: `${PREFIX}/getOptions`,
    method: 'get',
    params: { includeDisabled: includeDisabled ? '1' : '0' }
  });
  const list = (data?.list ?? []).map(item => normalizeProject(item)) as unknown as ProjectOptionItem[];
  return { data: list, error };
}

export function fetchAddProject(data: {
  projectId: string;
  projectName: string;
  countryCode: string;
  serviceIp?: string;
  enabled?: boolean | string;
}) {
  return request<{ projectId: string }>({
    url: `${PREFIX}/add`,
    method: 'post',
    data: { ...data, enabled: toEnabledFlag(data.enabled ?? true) }
  });
}

export function fetchUpdateProject(data: {
  projectId: string;
  projectName: string;
  countryCode: string;
  serviceIp?: string;
  enabled?: boolean | string;
}) {
  return request<{ projectId: string }>({
    url: `${PREFIX}/update`,
    method: 'post',
    data: {
      projectId: data.projectId,
      projectName: data.projectName,
      countryCode: data.countryCode,
      serviceIp: data.serviceIp,
      enabled: toEnabledFlag(data.enabled ?? true)
    }
  });
}

export function fetchToggleProjectEnabled(data: { projectId: string; enabled: boolean }) {
  return request<{ projectId: string; enabled: string }>({
    url: `${PREFIX}/toggleEnabled`,
    method: 'post',
    data: { projectId: data.projectId, enabled: toEnabledFlag(data.enabled) }
  });
}

export function fetchDeleteProject(data: { projectId: string; cascade?: boolean }) {
  return request<{ projectId: string; cascade: boolean }>({
    url: `${PREFIX}/delete`,
    method: 'post',
    data: { projectId: data.projectId, cascade: Boolean(data.cascade) }
  });
}

// 1. Env
export async function fetchGetProjectEnvList(projectId: string) {
  const { data, error } = await request<{ list: EnvItem[] }>({
    url: `${PREFIX}/envList`,
    method: 'get',
    params: { projectId }
  });
  return { data: data?.list ?? [], error };
}
export function fetchSaveProjectEnv(data: EnvItem) {
  return request<{ id: number }>({ url: `${PREFIX}/envSave`, method: 'post', data });
}
export function fetchDeleteProjectEnv(data: { id: number }) {
  return request<{ deletedId: number; references: { serverCount: number; serviceCount: number; cbsCount: number } }>({
    url: `${PREFIX}/envDelete`,
    method: 'post',
    data
  });
}

// 2. Server
export async function fetchGetProjectServerList(projectId: string, envId?: string) {
  const { data, error } = await request<{ list: ServerItem[] }>({
    url: `${PREFIX}/serverList`,
    method: 'get',
    params: { projectId, envId: envId || undefined }
  });
  return { data: data?.list ?? [], error };
}
export function fetchSaveProjectServer(data: ServerItem) {
  return request<{ id: number }>({ url: `${PREFIX}/serverSave`, method: 'post', data });
}
export function fetchDeleteProjectServer(data: { id: number }) {
  return request<{ deletedId: number }>({ url: `${PREFIX}/serverDelete`, method: 'post', data });
}

// 3. Service
export async function fetchGetProjectServiceList(projectId: string, envId?: string) {
  const { data, error } = await request<{ list: ServiceItem[] }>({
    url: `${PREFIX}/serviceList`,
    method: 'get',
    params: { projectId, envId: envId || undefined }
  });
  return { data: data?.list ?? [], error };
}
export function fetchSaveProjectService(data: ServiceItem) {
  return request<{ id: number }>({ url: `${PREFIX}/serviceSave`, method: 'post', data });
}
export function fetchDeleteProjectService(data: { id: number }) {
  return request<{ deletedId: number }>({ url: `${PREFIX}/serviceDelete`, method: 'post', data });
}

// 4. Git
export async function fetchGetProjectGitList(projectId: string, reveal = false) {
  const { data, error } = await request<{ list: GitItem[] }>({
    url: `${PREFIX}/gitList`,
    method: 'get',
    params: { projectId, reveal: reveal ? 'true' : 'false' }
  });
  return { data: data?.list ?? [], error };
}
export function fetchSaveProjectGit(data: GitItem) {
  return request<{ id: number }>({ url: `${PREFIX}/gitSave`, method: 'post', data });
}
export function fetchDeleteProjectGit(data: { id: number }) {
  return request<{ deletedId: number }>({ url: `${PREFIX}/gitDelete`, method: 'post', data });
}

// 5. Legacy Service
export async function fetchGetLegacyServiceList(projectId: string) {
  const { data, error } = await request<{ list: LegacyServiceItem[] }>({
    url: `${PREFIX}/legacyServiceList`,
    method: 'get',
    params: { projectId }
  });
  return { data: data?.list ?? [], error };
}
export function fetchSaveLegacyService(data: LegacyServiceItem) {
  return request<{ id: number }>({ url: `${PREFIX}/legacyServiceSave`, method: 'post', data });
}
export function fetchDeleteLegacyService(data: { id: number }) {
  return request<{ deletedId: number }>({ url: `${PREFIX}/legacyServiceDelete`, method: 'post', data });
}

// 6. Log Path
export async function fetchGetLogPathList(projectId: string) {
  const { data, error } = await request<{ list: LogPathItem[] }>({
    url: `${PREFIX}/logPathList`,
    method: 'get',
    params: { projectId }
  });
  return { data: data?.list ?? [], error };
}
export function fetchSaveLogPath(data: LogPathItem) {
  return request<{ id: number }>({ url: `${PREFIX}/logPathSave`, method: 'post', data });
}
export function fetchDeleteLogPath(data: { id: number }) {
  return request<{ deletedId: number }>({ url: `${PREFIX}/logPathDelete`, method: 'post', data });
}

// 7. CBS
export async function fetchGetCbsList(projectId: string, env?: string) {
  const { data, error } = await request<{ list: CbsItem[] }>({
    url: `${PREFIX}/cbsList`,
    method: 'get',
    params: { projectId, env: env || undefined }
  });
  return { data: data?.list ?? [], error };
}
export function fetchSaveCbs(data: CbsItem) {
  return request<{ id: number }>({ url: `${PREFIX}/cbsSave`, method: 'post', data });
}
export function fetchDeleteCbs(data: { id: number }) {
  return request<{ deletedId: number }>({ url: `${PREFIX}/cbsDelete`, method: 'post', data });
}

// 8. DB Param
export async function fetchGetDbParam(projectId: string, reveal = false) {
  const { data, error } = await request<{ item: DbParamItem | null }>({
    url: `${PREFIX}/dbParamGet`,
    method: 'get',
    params: { projectId, reveal: reveal ? 'true' : 'false' }
  });
  return { data: data?.item ?? null, error };
}
export function fetchSaveDbParam(data: DbParamItem) {
  return request<{ id: number }>({ url: `${PREFIX}/dbParamSave`, method: 'post', data });
}
export function fetchDeleteDbParam(data: { id: number }) {
  return request<{ deletedId: number }>({ url: `${PREFIX}/dbParamDelete`, method: 'post', data });
}

// 9. PMS Param
export async function fetchGetPmsParam(projectId: string, reveal = false) {
  const { data, error } = await request<{ item: PmsParamItem | null }>({
    url: `${PREFIX}/pmsParamGet`,
    method: 'get',
    params: { projectId, reveal: reveal ? 'true' : 'false' }
  });
  return { data: data?.item ?? null, error };
}
export function fetchSavePmsParam(data: PmsParamItem) {
  return request<{ id: number }>({ url: `${PREFIX}/pmsParamSave`, method: 'post', data });
}
export function fetchDeletePmsParam(data: { id: number }) {
  return request<{ deletedId: number }>({ url: `${PREFIX}/pmsParamDelete`, method: 'post', data });
}
