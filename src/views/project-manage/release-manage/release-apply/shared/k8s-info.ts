/** K8S Tuning 的 GitLab 仓库发布地址（单独存 deliverable_id，与 K8S 文件互不影响） */
export const K8S_URL_LABEL = 'GitLab仓库发布地址';
export const K8S_URL_MAX = 255;

export function k8sReleaseUrlError(value?: string | null): string {
  const val = (value || '').trim();
  if (!val) return `缺少必填项：${K8S_URL_LABEL}`;
  if (Array.from(val).length > K8S_URL_MAX) return `${K8S_URL_LABEL}不能超过 ${K8S_URL_MAX} 个字符`;
  const invalid = `${K8S_URL_LABEL}须为有效的 http:// 或 https:// 网址`;
  const invalidSpaces = new Set([0x1680, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff, 0x5c]);
  if (
    Array.from(val).some(ch => {
      const c = ch.codePointAt(0)!;
      return c <= 0x20 || (c >= 0x7f && c <= 0xa0) || invalidSpaces.has(c) || (c >= 0x2000 && c <= 0x200a);
    })
  ) {
    return invalid;
  }
  const m = /^https?:\/\/([^/?#]+)(?:[/?#][\s\S]*)?$/i.exec(val);
  if (!m) return invalid;
  const authority = m[1];
  if (authority.includes('@')) return `${K8S_URL_LABEL}不能包含账号信息`;
  const h = /^(?:\[([0-9A-Fa-f:.]+)\]|([A-Za-z0-9_.\-\u00A1-\uFFFF]+))(?::([0-9]{1,5}))?$/.exec(authority);
  if (!h) return invalid;
  if (h[2] && (h[2].startsWith('.') || h[2].endsWith('.') || h[2].includes('..'))) return invalid;
  if (h[3] !== undefined && (Number(h[3]) < 1 || Number(h[3]) > 65535)) return invalid;
  return '';
}
