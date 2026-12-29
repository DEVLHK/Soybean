import { request } from '../request';

const PREFIX = '/commonCode';

export interface CommonCodeItem {
  projectId: string;
  type: string;
  code: string;
  cnDescription: string;
  enDescription: string;
  subType: string;
  sort: number;
  status: number;
}

export interface CommonCodeTypeItem {
  type: string;
  count: number;
  activeCount: number;
}

export async function fetchGetCommonCodeTypes(projectId?: string) {
  const { data, error } = await request<{ list: CommonCodeTypeItem[]; projectIds: string[] }>({
    url: `${PREFIX}/getTypes`,
    method: 'get',
    params: projectId ? { projectId } : undefined
  });
  return {
    data: data?.list ?? [],
    projectIds: data?.projectIds ?? ['*'],
    error
  };
}

export async function fetchGetCommonCodeList(params?: {
  type?: string;
  projectId?: string;
  keyword?: string;
  status?: number;
}) {
  const { data, error } = await request<{ list: CommonCodeItem[]; total: number }>({
    url: `${PREFIX}/getList`,
    method: 'get',
    params
  });
  return {
    data: data?.list ?? [],
    total: data?.total ?? 0,
    error
  };
}

export async function fetchGetCommonCodeOptions(type: string, projectId?: string) {
  const { data, error } = await request<{ list: CommonCodeItem[] }>({
    url: `${PREFIX}/getOptions`,
    method: 'get',
    params: projectId ? { type, projectId } : { type }
  });
  return {
    data: data?.list ?? [],
    error
  };
}

/** 发版交付物：镜像名 / App Name 按环境读取，分组名由后端返回 */
export async function fetchGetReleaseEnvCodeOptions(
  type: 'RELESE_IMAGE' | 'RELEASE_APP',
  projectId: string,
  targetEnv: string,
  releaseId?: number | null
) {
  const { data, error } = await request<{ list: CommonCodeItem[]; type?: string; envMessage?: string }>({
    url: `${PREFIX}/getOptions`,
    method: 'get',
    params: {
      type,
      ...(projectId ? { projectId } : {}),
      splitByEnv: true,
      targetEnv,
      ...(releaseId ? { releaseId } : {})
    }
  });
  return {
    data: data?.list ?? [],
    type: data?.type ?? '',
    envMessage: data?.envMessage ?? '',
    error
  };
}

export function fetchAddCommonCode(data: {
  releaseId?: number;
  splitByEnv?: boolean;
  targetEnv?: string;
  releaseProjectId?: string;
  projectId: string;
  type: string;
  code: string;
  cnDescription?: string;
  enDescription?: string;
  subType?: string;
  sort?: number;
  status?: number;
}) {
  return request<CommonCodeItem>({
    url: `${PREFIX}/add`,
    method: 'post',
    data
  });
}

export function fetchUpdateCommonCode(data: {
  projectId: string;
  type: string;
  code: string;
  cnDescription?: string;
  enDescription?: string;
  subType?: string;
  sort?: number;
  status?: number;
}) {
  return request<{ projectId: string; type: string; code: string }>({
    url: `${PREFIX}/update`,
    method: 'post',
    data
  });
}

export function fetchToggleCommonCodeStatus(data: { projectId: string; type: string; code: string; status: number }) {
  return request<{ projectId: string; type: string; code: string; status: number }>({
    url: `${PREFIX}/toggleStatus`,
    method: 'post',
    data
  });
}

export function fetchDeleteCommonCode(data: { projectId: string; type: string; code: string }) {
  return request<{ projectId: string; type: string; code: string }>({
    url: `${PREFIX}/delete`,
    method: 'post',
    data
  });
}
