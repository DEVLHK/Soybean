import { request } from '../request';

const PREFIX = '/systemManage/mailConfig';

export interface MailConfig {
  configured: boolean;
  enabled: boolean;
  smtpHost: string;
  smtpPort: number;
  encryptMode: string;
  account: string;
  hasPassword: boolean;
  senderEmail: string;
  senderName: string;
  updateBy: string;
  updateTime: string;
}

export interface MailConfigSavePayload {
  enabled: boolean;
  smtpHost: string;
  smtpPort: number;
  encryptMode: string;
  account: string;
  password?: string | null;
  senderEmail: string;
  senderName: string;
}

export async function fetchGetMailConfig() {
  return request<MailConfig>({ url: `${PREFIX}/getConfig`, method: 'get' });
}

export async function fetchSaveMailConfig(data: MailConfigSavePayload) {
  return request<MailConfig>({ url: `${PREFIX}/saveConfig`, method: 'post', data });
}

export async function fetchToggleMailConfig(enabled: boolean) {
  return request<MailConfig>({ url: `${PREFIX}/toggleEnabled`, method: 'post', data: { enabled } });
}

export async function fetchSendMailTest(to: string) {
  return request<{ sent: boolean }>({ url: `${PREFIX}/sendTest`, method: 'post', data: { to } });
}
