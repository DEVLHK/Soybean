/** DB Script 数据库信息（与后端 db_info.py 口径一致，不含密码） */
export type DbInfo = Api.ReleaseManage.DbInfo;
export type DbFieldKey = 'dbIp' | 'dbName' | 'schemaName' | 'execUser';

export const DB_FIELDS: { key: DbFieldKey; label: string; en: string; max: number; placeholder: string }[] = [
  { key: 'dbIp', label: '数据库 IP', en: 'DB IP', max: 45, placeholder: 'IPv4 或 IPv6，如 10.10.1.10' },
  { key: 'dbName', label: '数据库名', en: 'Database Name', max: 128, placeholder: '请输入数据库名' },
  { key: 'schemaName', label: 'Schema 名', en: 'Schema Name', max: 128, placeholder: '请输入 Schema 名' },
  { key: 'execUser', label: '执行用户名', en: 'Execution User', max: 128, placeholder: '请输入执行用户名' }
];

export function emptyDbInfo(): DbInfo {
  return { dbIp: '', dbName: '', schemaName: '', execUser: '', scriptType: 'DML' };
}

export function copyDbInfo(info?: Partial<DbInfo> | null, trim = false): DbInfo {
  const out = emptyDbInfo();
  DB_FIELDS.forEach(f => {
    const v = info?.[f.key] || '';
    out[f.key] = trim ? v.trim() : v;
  });
  if (!info || info.scriptType == null) {
    out.scriptType = 'DML';
  } else {
    out.scriptType = trim ? info.scriptType.trim() : info.scriptType;
  }
  return out;
}

export function dbMissing(info?: Partial<DbInfo> | null): string[] {
  const miss = DB_FIELDS.filter(f => !(info?.[f.key] || '').trim()).map(f => f.label);
  if (!(info?.scriptType || '').trim()) miss.unshift('脚本类型');
  return miss;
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
  const scriptType = (info?.scriptType || '').trim() || 'DML';
  return [
    { label: en ? 'Script Type' : '脚本类型', value: scriptType },
    ...DB_FIELDS.map(f => ({
      label: en ? f.en : f.label,
      value: (info?.[f.key] || '').trim() || '-'
    }))
  ];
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
    [cn, '中文说明'],
    [en, '英文说明']
  ]) {
    if (!raw.trim()) return `请填写${label}`;
    if (nl.test(raw)) return `${label}不能包含换行`;
    if (Array.from(raw.trim()).length > DB_DESC_MAX) return `${label}不能超过 ${DB_DESC_MAX} 个字符`;
  }
  if (
    /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65]/.test(
      en || ''
    )
  ) {
    return '英文说明不能输入中文';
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

function validYmd(text: string): boolean {
  if (!/^\d{8}$/.test(text)) return false;
  const y = Number(text.slice(0, 4));
  const m = Number(text.slice(4, 6));
  const d = Number(text.slice(6, 8));
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** DDL / DML 的发版脚本文件名规则。scriptType 为空时按默认 DML 检查。 */
export function releaseScriptNameError(scriptType: string | null | undefined, fileName: string): string {
  const type = (scriptType || 'DML').trim().toUpperCase();
  const name = (fileName || '').trim();
  if (type === 'DDL') {
    const m = /^[A-Za-z0-9_]+_alter_(\d{8})\.sql$/i.exec(name);
    if (!m || !validYmd(m[1])) {
      return '脚本类型为 DDL 时，发版脚本 Release 的文件名必须是 [tablename]_alter_[yyyyMMdd].sql';
    }
    return '';
  }
  if (type === 'DML') {
    const m = /^[A-Za-z0-9_]+_(delete|update|insert)_(\d{8})\.sql$/i.exec(name);
    if (!m || !validYmd(m[2])) {
      return '脚本类型为 DML 时，发版脚本 Release 的文件名必须是 [tablename]_delete_[yyyyMMdd].sql、[tablename]_update_[yyyyMMdd].sql 或 [tablename]_insert_[yyyyMMdd].sql';
    }
  }
  return '';
}

/** 回滚脚本文件名规则，与脚本类型无关。 */
export function rollbackScriptNameError(fileName: string, scriptType?: string | null): string {
  const name = (fileName || '').trim();
  const ddl = (scriptType || 'DML').trim().toUpperCase() === 'DDL';
  if (ddl) {
    const m = /^[A-Za-z0-9_]+_alter_rollback_(\d{8})\.sql$/i.exec(name);
    if (!m || !validYmd(m[1])) {
      return '脚本类型为 DDL 时，回滚脚本 Rollback 的文件名必须是 [tablename]_alter_rollback_[yyyyMMdd].sql';
    }
    return '';
  }
  const m = /^[A-Za-z0-9_]+_insert_rollback_(\d{8})\.sql$/i.exec(name);
  if (!m || !validYmd(m[1])) {
    return '回滚脚本 Rollback 的文件名必须是 [tablename]_insert_rollback_[yyyyMMdd].sql';
  }
  return '';
}

export function scriptTypeSelectionError(
  scriptType: string | null | undefined,
  options: Api.ReleaseManage.DbOption[]
): string {
  const val = (scriptType || '').trim();
  if (!val) return '缺少必填项：脚本类型';
  if (!options.length) return '';
  return options.some(o => o.value === val) ? '' : '脚本类型不在全局下拉选项中，请重新选择';
}

/** 从文件名取出表名和操作。文件名本身不符合规则时返回空，交给文件名校验处理。 */
export function scriptNameTarget(
  role: string,
  fileName: string
): { table: string; action: 'alter' | 'delete' | 'update' | 'insert' } | null {
  const name = (fileName || '').trim();
  if (role === 'rollback') {
    const alter = /^([A-Za-z0-9_]+)_alter_rollback_(\d{8})\.sql$/i.exec(name);
    if (alter && validYmd(alter[2])) return { table: alter[1], action: 'alter' };
    const m = /^([A-Za-z0-9_]+)_insert_rollback_(\d{8})\.sql$/i.exec(name);
    if (!m || !validYmd(m[2])) return null;
    return { table: m[1], action: 'insert' };
  }
  if (role !== 'update') return null;
  const m = /^([A-Za-z0-9_]+)_(alter|delete|update|insert)_(\d{8})\.sql$/i.exec(name);
  if (!m || !validYmd(m[3])) return null;
  return { table: m[1], action: m[2].toLowerCase() as 'alter' | 'delete' | 'update' | 'insert' };
}

function stripSqlComments(sql: string): string {
  let out = '';
  let i = 0;
  let quote = '';
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1] || '';
    if (quote) {
      out += ch;
      if (ch === '\\' && quote !== '`') {
        if (next) out += next;
        i += 2;
        continue;
      }
      if (ch === quote) {
        if (next === quote) {
          out += next;
          i += 2;
          continue;
        }
        quote = '';
      }
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === '-' && next === '-') {
      i += 2;
      while (i < sql.length && sql[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '#') {
      i += 1;
      while (i < sql.length && sql[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i += 1;
      i += 2;
      out += ' ';
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function splitSqlStatements(sql: string): string[] {
  const text = stripSqlComments(sql);
  const out: string[] = [];
  let buf = '';
  let quote = '';
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1] || '';
    if (quote) {
      buf += ch;
      if (ch === '\\' && quote !== '`') {
        if (next) buf += next;
        i += 1;
        continue;
      }
      if (ch === quote) {
        if (next === quote) {
          buf += next;
          i += 1;
          continue;
        }
        quote = '';
      }
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === ';') {
      if (buf.trim()) out.push(buf.trim());
      buf = '';
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

function readSqlIdent(text: string): { name: string; rest: string } | null {
  const s = text.trimStart();
  if (!s) return null;
  const quote = s[0];
  if (quote === '`' || quote === '"' || quote === '[') {
    const end = quote === '[' ? ']' : quote;
    const close = s.indexOf(end, 1);
    if (close < 0) return null;
    return { name: s.slice(1, close), rest: s.slice(close + 1) };
  }
  const m = /^[A-Za-z0-9_$]+/.exec(s);
  if (!m) return null;
  return { name: m[0], rest: s.slice(m[0].length) };
}

function sqlStatementTarget(stmt: string): { action: string; table: string } | null {
  const text = stmt.trim();
  let action = '';
  let rest = '';
  let m = /^insert\s+(?:low_priority\s+|delayed\s+|high_priority\s+)?(?:ignore\s+)?(?:into\s+)?/i.exec(text);
  if (m) {
    action = 'insert';
    rest = text.slice(m[0].length);
  } else if ((m = /^delete\s+(?:low_priority\s+|quick\s+|ignore\s+)?from\s+/i.exec(text))) {
    action = 'delete';
    rest = text.slice(m[0].length);
  } else if ((m = /^update\s+(?:low_priority\s+|ignore\s+)?/i.exec(text))) {
    action = 'update';
    rest = text.slice(m[0].length);
  } else if ((m = /^alter\s+table\s+/i.exec(text))) {
    action = 'alter';
    rest = text.slice(m[0].length);
  } else {
    return null;
  }
  const first = readSqlIdent(rest);
  if (!first) return null;
  let table = first.name;
  const after = first.rest.trimStart();
  if (after.startsWith('.')) {
    const second = readSqlIdent(after.slice(1));
    if (!second) return null;
    table = second.name;
  }
  return { action, table };
}

const ACTION_LABEL: Record<string, string> = {
  alter: 'ALTER',
  delete: 'DELETE',
  update: 'UPDATE',
  insert: 'INSERT'
};

/** 检查 SQL 内容是否与文件名中的表名和操作一致。 */
export function scriptContentNameError(role: string, fileName: string, sqlText: string): string {
  const target = scriptNameTarget(role, fileName);
  if (!target) return '';
  const statements = splitSqlStatements(sqlText || '');
  const label = role === 'rollback' ? '回滚脚本 Rollback' : '发版脚本 Release';
  const expect = `${ACTION_LABEL[target.action]} ${target.table}`;
  if (!statements.length) {
    return `${label}的内容为空，文件名要求其中的 SQL 必须是针对表 ${target.table} 的 ${ACTION_LABEL[target.action]}`;
  }
  for (const stmt of statements) {
    const found = sqlStatementTarget(stmt);
    if (!found || found.action !== target.action || found.table.toLowerCase() !== target.table.toLowerCase()) {
      return `${label}的内容与文件名不一致。文件名要求其中的 SQL 必须是针对表 ${target.table} 的 ${ACTION_LABEL[target.action]}（${expect}）`;
    }
  }
  return '';
}

export type FileNamePart = { text: string; bad: boolean };

/** 标出文件名中不符合命名规则的部分，供提示框用红字显示。 */
export function highlightInvalidScriptName(
  role: string,
  scriptType: string | null | undefined,
  fileName: string
): FileNamePart[] {
  const name = fileName || '';
  const bad = Array.from({ length: name.length }, () => false);
  const lower = name.toLowerCase();
  let stemEnd = name.length;
  if (lower.endsWith('.sql')) {
    stemEnd = name.length - 4;
  } else {
    const dot = name.lastIndexOf('.');
    if (dot >= 0) {
      for (let i = dot; i < name.length; i += 1) bad[i] = true;
      stemEnd = dot;
    }
  }
  const stem = name.slice(0, stemEnd);
  const ddl = (scriptType || 'DML').trim().toUpperCase() === 'DDL';
  const allowed =
    role === 'rollback'
      ? ddl
        ? ['alter_rollback']
        : ['insert_rollback']
      : ddl
        ? ['alter']
        : ['delete', 'update', 'insert'];
  const tokens = ['alter_rollback', 'insert_rollback', 'alter', 'delete', 'update', 'insert'];
  let found: { start: number; end: number; action: string } | null = null;
  const stemLower = stem.toLowerCase();
  for (const action of tokens) {
    const token = `_${action}_`;
    const idx = stemLower.lastIndexOf(token);
    if (idx >= 0 && (!found || idx > found.start)) found = { start: idx, end: idx + token.length, action };
  }
  if (!found) {
    for (let i = 0; i < stem.length; i += 1) bad[i] = true;
  } else {
    const table = stem.slice(0, found.start);
    if (!table) {
      bad[found.start] = true;
    }
    for (let i = 0; i < table.length; i += 1) {
      if (!/[A-Za-z0-9_]/.test(table[i])) bad[i] = true;
    }
    if (!allowed.includes(found.action)) {
      for (let i = found.start + 1; i < found.end - 1; i += 1) bad[i] = true;
    }
    const rest = stem.slice(found.end);
    const date = rest.slice(0, 8);
    if (rest.length < 8 || !/^\d{8}$/.test(date) || !validYmd(date)) {
      for (let i = found.end; i < found.end + Math.min(8, rest.length); i += 1) bad[i] = true;
    }
    for (let i = found.end + 8; i < stem.length; i += 1) bad[i] = true;
  }
  const parts: FileNamePart[] = [];
  for (let i = 0; i < name.length; i += 1) {
    const flag = bad[i];
    const last = parts[parts.length - 1];
    if (last && last.bad === flag) last.text += name[i];
    else parts.push({ text: name[i], bad: flag });
  }
  return parts.length ? parts : [{ text: name, bad: false }];
}
