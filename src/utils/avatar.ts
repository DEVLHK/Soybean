import { getServiceBaseURL } from './service';

/**
 * 员工头像工具：地址拼接、首字兜底文案、按工号取底色、文件前端校验。
 * 规则见需求《dept-employee-avatar-部门员工头像》UI-SPEC 第 1、5 节。
 */

/** 首字头像 8 色（按工号字符 charCode 求和对 8 取余） */
const AVATAR_COLORS = ['#646cff', '#18a058', '#2080f0', '#f0a020', '#d03050', '#7c5cfc', '#13a8a8', '#e0559a'];

/** 上传限制：2MB、最短边 128 */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_MIN_SIDE = 128;

/** 请求实例同一套判断：本地开发且开启代理时走代理前缀 */
function avatarBaseURL(): string {
  const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
  return getServiceBaseURL(import.meta.env, isHttpProxy).baseURL;
}

/**
 * 头像地址解析：以 / 开头的相对地址拼上服务基础地址（与请求实例同一 baseURL）；
 * blob / data URL / 已是绝对地址的原样返回；空值返回 null。
 */
export function resolveAvatarUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^(blob:|data:|https?:)/i.test(url)) return url;
  const base = avatarBaseURL();
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

/**
 * 首字兜底文案：中文姓名 3 字及以上取后 2 字，2 字及以下取全名；
 * 以英文字母开头的取各词首字母大写，最多 2 个。
 */
export function avatarInitial(name: string): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z]/.test(trimmed)) {
    return trimmed
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(word => word.charAt(0).toUpperCase())
      .join('');
  }
  return trimmed.length >= 3 ? trimmed.slice(-2) : trimmed;
}

/** 首字头像底色：工号每个字符 charCode 求和对 8 取余 */
export function avatarColor(empNo: string): string {
  let sum = 0;
  for (const ch of empNo ?? '') {
    sum += ch.charCodeAt(0);
  }
  return AVATAR_COLORS[sum % 8];
}

/** 首字字号：max(10, round(size × 0.38)) */
export function avatarFontSize(size: number): number {
  return Math.max(10, Math.round(size * 0.38));
}

/** 校验失败原因 */
export type AvatarValidateFail =
  | { ok: false; reason: 'type'; type: string }
  | { ok: false; reason: 'size'; mb: string }
  | { ok: false; reason: 'small'; width: number; height: number }
  | { ok: false; reason: 'unreadable' };

/**
 * 前端校验（D5）：JPG / PNG / WEBP、≤ 2MB、解码后最短边 ≥ 128。
 * 通过则返回图片宽高（供裁剪弹窗初始化）。
 */
export async function validateAvatarFile(
  file: File
): Promise<{ ok: true; width: number; height: number } | AvatarValidateFail> {
  const mime = (file.type || '').toLowerCase();
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) {
    const ext = file.name.includes('.') ? file.name.split('.').pop() : '';
    return { ok: false, reason: 'type', type: mime || (ext ? `.${ext}` : 'unknown') };
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return { ok: false, reason: 'size', mb: (file.size / 1024 / 1024).toFixed(1) };
  }
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    bitmap.close();
    if (Math.min(width, height) < AVATAR_MIN_SIDE) {
      return { ok: false, reason: 'small', width, height };
    }
    return { ok: true, width, height };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
}
