/** DB Script 数据库信息（与后端 db_info.py 口径一致，不含密码） */
export type DbInfo = Api.ReleaseManage.DbInfo;
export type DbFieldKey = keyof DbInfo;

export const DB_FIELDS: { key: DbFieldKey; label: string; en: string; max: number; placeholder: string }[] = [
  { key: 'dbIp', label: '数据库 IP', en: 'DB IP', max: 45, placeholder: 'IPv4 或 IPv6，如 10.10.1.10' },
  { key: 'dbName', label: '数据库名', en: 'Database Name', max: 128, placeholder: '请输入数据库名' },
  { key: 'schemaName', label: 'Schema 名', en: 'Schema Name', max: 128, placeholder: '请输入 Schema 名' },
  { key: 'execUser', label: '执行用户名', en: 'Execution User', max: 128, placeholder: '请输入执行用户名' }
];

export function emptyDbInfo(): DbInfo {
  return { dbIp: '', dbName: '', schemaName: '', execUser: '' };
}

export function copyDbInfo(info?: Partial<DbInfo> | null, trim = false): DbInfo {
  const out = emptyDbInfo();
  DB_FIELDS.forEach(f => {
    const v = info?.[f.key] || '';
    out[f.key] = trim ? v.trim() : v;
  });
  return out;
}

export function dbMissing(info?: Partial<DbInfo> | null): string[] {
  return DB_FIELDS.filter(f => !(info?.[f.key] || '').trim()).map(f => f.label);
}

function validV4(val: string): boolean {
  const parts = val.split('.');
  return parts.length === 4 && parts.every(p => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255);
}

export function validDbIp(val: string): boolean {
  if (validV4(val)) return true;
  if (!val.includes(':') || !/^[0-9a-fA-F:.]+$/.test(val)) return false;
  let text = val;
  if (text.includes('.')) {
    const idx = text.lastIndexOf(':');
    if (!validV4(text.slice(idx + 1))) return false;
    text = `${text.slice(0, idx + 1)}0:0`;
  }
  const halves = text.split('::');
  if (halves.length > 2) return false;
  const groups: string[] = [];
  for (const half of halves) {
    if (half !== '') groups.push(...half.split(':'));
  }
  if (!groups.every(g => /^[0-9a-fA-F]{1,4}$/.test(g))) return false;
  if (halves.length === 2) return groups.length < 8;
  return groups.length === 8;
}

export function dbFormatError(info?: Partial<DbInfo> | null): string {
  for (const f of DB_FIELDS) {
    const raw = info?.[f.key] || '';
    if (/[\r\n\v\f\u0085\u2028\u2029]/.test(raw)) return `${f.label} 不能包含换行`;
    const val = raw.trim();
    if (!val) return `缺少必填项：${f.label}`;
    if (f.key === 'dbIp') {
      if (!validDbIp(val)) return '数据库 IP 格式不正确，须为合法的 IPv4 或 IPv6 地址，不能包含端口';
    } else if (Array.from(val).length > f.max) {
      return `${f.label} 不能超过 ${f.max} 个字符`;
    }
  }
  return '';
}

export function dbInfoLines(info?: Partial<DbInfo> | null, en = false): { label: string; value: string }[] {
  return DB_FIELDS.map(f => ({
    label: en ? f.en : f.label,
    value: (info?.[f.key] || '').trim() || '-'
  }));
}

export const DB_OPTION_MAX = 32;
export const DB_DESC_MAX = 255;
export type OptionFieldKey = DbFieldKey | 'nacosGroup';

export const NACOS_GROUP_FIELD: { key: 'nacosGroup'; label: string; en: string; max: number; placeholder: string } = {
  key: 'nacosGroup',
  label: 'Group',
  en: '',
  max: 32,
  placeholder: '如 DEFAULT_GROUP'
};

export const OPTION_FIELDS: { key: OptionFieldKey; label: string; en: string; max: number; placeholder: string }[] = [
  ...DB_FIELDS,
  NACOS_GROUP_FIELD
];

export function nacosGroupDisplay(value?: string | null): string {
  return (value || '').trim() || '-';
}

export const DB_OPTION_TYPES = {
  nacosGroup: 'NACOS_GROUP',
  dbIp: 'DB_IP',
  dbName: 'DB_NAME',
  schemaName: 'DB_SCHEMA',
  execUser: 'DB_EXEC_USER'
} as const;

export function emptyDbOptions(): Api.ReleaseManage.DbOptionMap {
  return { dbIp: [], dbName: [], schemaName: [], execUser: [], nacosGroup: [] };
}

/** 超长 IPv6 压缩后保存；其余值保持去空格后的原值 */
export function normalizeDbOption(key: OptionFieldKey, raw: string): string {
  const val = raw.trim();
  if (key !== 'dbIp' || val.length <= DB_OPTION_MAX || !validDbIp(val)) return val;
  try {
    const host = new URL(`http://[${val}]`).hostname;
    return host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : val;
  } catch {
    return val;
  }
}

export function dbOptionFormError(key: OptionFieldKey, value: string, cn: string, en: string): string {
  const f = OPTION_FIELDS.find(x => x.key === key)!;
  const nl = /[\r\n\v\f\u0085\u2028\u2029]/;
  const val = value.trim();
  if (!val) return `请填写${f.label}`;
  if (nl.test(value)) return `${f.label} 不能包含换行`;
  if (key === 'dbIp' && !validDbIp(val)) return '数据库 IP 格式不正确，须为合法的 IPv4 或 IPv6 地址，不能包含端口';
  if (Array.from(normalizeDbOption(key, val)).length > DB_OPTION_MAX)
    return `${f.label} 不能超过 ${DB_OPTION_MAX} 个字符${key === 'dbIp' ? '；压缩后的 IPv6 仍然超过上限' : ''}`;
  if (key === 'nacosGroup' && !/^[A-Za-z0-9.:_-]+$/.test(val))
    return 'Group 只能包含字母、数字、点（.）、冒号（:）、下划线（_）和连字符（-）';
  for (const [raw, label] of [
    [cn, '中文描述'],
    [en, '英文描述']
  ]) {
    if (!raw.trim()) return `请填写${label}`;
    if (nl.test(raw)) return `${label}不能包含换行`;
    if (Array.from(raw.trim()).length > DB_DESC_MAX) return `${label}不能超过 ${DB_DESC_MAX} 个字符`;
  }
  return '';
}

export function nacosGroupError(value?: string | null): string {
  const val = (value || '').trim();
  if (!val) return '缺少必填项：Group';
  if (/[\r\n\v\f\u0085\u2028\u2029]/.test(value || '')) return 'Group 不能包含换行';
  if (Array.from(val).length > DB_OPTION_MAX) return `Group 不能超过 ${DB_OPTION_MAX} 个字符`;
  if (!/^[A-Za-z0-9.:_-]+$/.test(val)) return 'Group 只能包含字母、数字、点（.）、冒号（:）、下划线（_）和连字符（-）';
  return '';
}

export function nacosGroupSelectionError(
  value: string | null | undefined,
  original: string | null | undefined,
  options: Api.ReleaseManage.DbOptionMap
): string {
  const err = nacosGroupError(value);
  if (err) return err;
  const val = (value || '').trim();
  if ((original || '').trim() && (original || '').trim() === val) return '';
  return (options.nacosGroup || []).some(o => o.value === val)
    ? ''
    : 'Group 不在当前项目的可用下拉选项中，请重新选择或通过 + 添加';
}

/** 新选择的值必须来自可用选项；未改动的已保存旧值放行 */
export function dbSelectionError(
  info: Partial<DbInfo> | null | undefined,
  original: Partial<DbInfo> | null | undefined,
  options: Api.ReleaseManage.DbOptionMap
): string {
  for (const f of DB_FIELDS) {
    const val = (info?.[f.key] || '').trim();
    if (!val) continue;
    if (original?.[f.key] && original[f.key] === val) continue;
    if (!(options[f.key] || []).some(o => o.value === val))
      return `${f.label} 不在当前项目的可用下拉选项中，请重新选择或通过 + 添加`;
  }
  return '';
}

/** 兼容历史数据中的「Update:」前缀，展示为「Release:」 */
export function dbIdDisplay(id?: string | null): string {
  return (id || '')
    .split('\n')
    .map(line => line.replace(/^(\s*)(?:Update|更新)\s*[:：]\s*/i, '$1Release: '))
    .join('\n');
}
