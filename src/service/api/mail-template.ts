import { request } from '../request';

export interface MailTemplateVariable {
  token: string;
  key: string;
  description: string;
}

export interface MailTemplateSceneItem {
  sceneCode: string;
  sceneName: string;
  status: number;
  variableCount: number;
}

const PREFIX = '/systemManage/mailTemplate';

export function fetchMailTemplateScenes(data: { keyword?: string | null; statusFilter?: string | null }) {
  return request<{ scenes: MailTemplateSceneItem[] }>({ url: `${PREFIX}/listScenes`, method: 'post', data });
}

export function fetchMailTemplateDetail(sceneCode: string) {
  return request<{
    sceneCode: string;
    sceneName: string;
    subject: string;
    bodyHtml: string;
    status: number;
    variables: MailTemplateVariable[];
  }>({ url: `${PREFIX}/getTemplate`, method: 'post', data: { sceneCode } });
}

export function fetchSaveMailTemplate(data: {
  sceneCode: string;
  subject: string;
  bodyHtml: string;
  variables?: MailTemplateVariable[] | null;
}) {
  return request<{ sceneCode: string; status: number }>({ url: `${PREFIX}/saveTemplate`, method: 'post', data });
}

export function fetchToggleMailTemplateStatus(data: { sceneCode: string; status: number }) {
  return request<{ sceneCode: string; status: number }>({ url: `${PREFIX}/toggleStatus`, method: 'post', data });
}

export function fetchAddMailTemplateScene(data: {
  sceneName: string;
  sceneCode: string;
  variables?: MailTemplateVariable[] | null;
}) {
  return request<{ sceneCode: string; status: number }>({ url: `${PREFIX}/addScene`, method: 'post', data });
}

export function fetchAddMailTemplateVariable(data: {
  sceneCode: string;
  token?: string;
  key: string;
  description?: string;
}) {
  return request<{ sceneCode: string; key: string }>({ url: `${PREFIX}/addVariable`, method: 'post', data });
}

export function fetchUpdateMailTemplateVariable(data: {
  sceneCode: string;
  oldKey: string;
  key: string;
  description?: string;
  token?: string;
}) {
  return request<{ sceneCode: string; key: string; replacedCount: number }>({
    url: `${PREFIX}/updateVariable`,
    method: 'post',
    data
  });
}

export function fetchDeleteMailTemplateVariable(data: { sceneCode: string; key: string }) {
  return request<{ sceneCode: string; key: string }>({ url: `${PREFIX}/deleteVariable`, method: 'post', data });
}

export function fetchPreviewMailTemplate(data: { sceneCode: string; variables: Record<string, string> }) {
  return request<{ subject: string; bodyHtml: string }>({ url: `${PREFIX}/preview`, method: 'post', data });
}
