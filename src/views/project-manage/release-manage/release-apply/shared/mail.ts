import type { ReleaseDict } from './constants';
import { dbIdDisplay, dbInfoLines, nacosGroupDisplay } from './db-info';

/** Mobile App：deliverableId 固定三行存储（App Name / Version Name / Version Number）；无标签的历史文本整体视为 App Name */
function splitMobileId(id: string): [string, string, string] {
  const text = (id || '').trim();
  if (!text) return ['', '', ''];
  const rules: [RegExp, 0 | 1 | 2][] = [
    [/^(?:App(?:\s*Name)?|应用名(?:称)?)\s*[:：]\s*(.*)$/i, 0],
    [/^(?:Version\s*Name|版本名(?:称)?)\s*[:：]\s*(.*)$/i, 1],
    [/^(?:Version\s*Number|版本号)\s*[:：]\s*(.*)$/i, 2]
  ];
  const parts: [string, string, string] = ['', '', ''];
  let labeled = false;
  text.split(/\r?\n/).forEach(raw => {
    const line = raw.trim();
    if (!line) return;
    for (const [re, idx] of rules) {
      const m = line.match(re);
      if (m) {
        parts[idx] = (m[1] || '').trim();
        labeled = true;
        break;
      }
    }
  });
  if (!labeled) return [text.replace(/\s+/g, ' '), '', ''];
  return parts;
}

/** Docker Image：deliverableId 存储为「镜像名:发版Tag」+ 可选换行「Rollback: 镜像名:回滚Tag」（与 deliverable-card.vue 解析规则一致） */
function splitDockerId(id: string): [string, string, string] {
  const lines = (id || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (!lines.length) return ['', '', ''];
  const rollbackRe = /^(?:Rollback(?:\s*Tag)?|回滚(?:\s*Tag)?)\s*[:：]\s*(.+)$/i;
  // 历史数据首行可能直接是「Rollback: xxx」
  const firstIsRollback = rollbackRe.test(lines[0]);
  const first = firstIsRollback ? '' : lines[0];
  const lastColon = first.lastIndexOf(':');
  const lastSlash = first.lastIndexOf('/');
  const name = lastColon > lastSlash ? first.slice(0, lastColon) : first;
  const tag = lastColon > lastSlash ? first.slice(lastColon + 1) : '';
  let rollback = '';
  for (let i = firstIsRollback ? 0 : 1; i < lines.length; i += 1) {
    const m = lines[i].match(rollbackRe);
    if (m) {
      const val = m[1].trim();
      rollback = name && val.startsWith(`${name}:`) ? val.slice(name.length + 1) : val;
      break;
    }
  }
  return [name, tag, rollback];
}

export type MailLang = 'en' | 'zh';

/** 推荐执行顺序（手册索引约定），未列出的类型排在其后 */
const EXEC_ORDER = ['db', 'nacos', 'partition', 'ssl', 'k8s', 'docker', 'mobile'];

/** 以附件形式交付的类型：deliverableId 为「角色: 文件名」多行文本 */
const FILE_TYPES = ['db', 'nacos', 'report'];

type Deliverable = Api.ReleaseManage.Deliverable;

interface LabeledLine {
  label: string;
  value: string;
  /** 可选：该行的值渲染为指向此链接的超链接（HTML 邮件） */
  href?: string;
  /** 可选：HTML 中超链接的展示文本；设置后 HTML 不再输出 label，直接以该文本作为链接文字（无有效链接时输出「该文本: 值」纯文本） */
  linkText?: string;
}

interface FileEntry {
  role: string;
  name: string;
}

/** 单条交付物的结构化展示数据（纯文本与 HTML 共用） */
interface ChecklistItem {
  index: number;
  typeLabel: string;
  /** 标题行主标识：Docker 为镜像名，Mobile 为 App Name，单行标识的其他类型为交付物标识 */
  title: string;
  /** 「交付物与版本」明细行 */
  details: LabeledLine[];
  plannedTime: string;
  sopChapter: string;
  changeLines: string[];
  reqIds: string[];
  bugIds: string[];
  files: FileEntry[];
}

function cleanIds(list?: string[]): string[] {
  return (list || []).map(x => String(x).trim()).filter(Boolean);
}

function splitLines(text: string): string[] {
  return (text || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
}

const ROLE_LABEL_EN: Record<string, string> = {
  backup: 'Backup',
  update: 'Release',
  rollback: 'Rollback',
  main: 'Main'
};
const ROLE_LABEL_ZH: Record<string, string> = {
  backup: '备份 Backup',
  update: '发版脚本 Release',
  rollback: '回滚 Rollback',
  main: '主文件 Main'
};

function roleLabel(type: string, role: string, en: boolean): string {
  if (role === 'main') {
    if (type === 'nacos') return en ? 'Config' : '配置 Config';
    if (type === 'report') return en ? 'Template' : '模板 Template';
    if (type === 'k8s') return en ? 'K8S File' : 'K8S 文件';
  }
  return (en ? ROLE_LABEL_EN : ROLE_LABEL_ZH)[role] || role;
}

const ROLE_ORDER = ['backup', 'update', 'main', 'rollback'];

const FILE_PREFIX_ROLE: Record<string, string> = {
  backup: 'backup',
  update: 'update',
  release: 'update',
  rollback: 'rollback',
  config: 'main',
  template: 'main',
  main: 'main'
};

/** 解析「角色: 文件名」形式的 deliverableId 行；不是该形式时返回 null */
function parseFileLine(line: string): { role: string; name: string } | null {
  const m = line.match(/^([A-Za-z]+)\s*[:：]\s*(.+)$/);
  const role = m ? FILE_PREFIX_ROLE[m[1].toLowerCase()] : undefined;
  return m && role ? { role, name: m[2].trim() } : null;
}

/** 附件：优先使用 files 结构化数据；历史数据没有 files 时从「角色: 文件名」多行 deliverableId 解析 */
function collectFiles(d: Deliverable, en: boolean): FileEntry[] {
  const type = d.deliverableType;
  const files = (d.files || []).filter(f => f && (f.originalName || '').trim());
  if (files.length) {
    return [...files]
      .sort((a, b) => ROLE_ORDER.indexOf(a.fileRole) - ROLE_ORDER.indexOf(b.fileRole))
      .map(f => ({ role: roleLabel(type, f.fileRole, en), name: f.originalName.trim() }));
  }
  if (!FILE_TYPES.includes(type)) return [];
  const out: FileEntry[] = [];
  splitLines(d.deliverableId).forEach(line => {
    const p = parseFileLine(line);
    if (p) out.push({ role: roleLabel(type, p.role, en), name: p.name });
  });
  return out;
}

function buildChecklistItem(
  d: Deliverable,
  index: number,
  en: boolean,
  typeName: (t: string) => string
): ChecklistItem {
  const type = d.deliverableType;
  const id = (type === 'db' ? dbIdDisplay(d.deliverableId) : d.deliverableId || '').trim();
  const details: LabeledLine[] = [];
  let title = '';
  const files = collectFiles(d, en);

  if (type === 'docker') {
    const [image, tag, rollback] = splitDockerId(id);
    title = image;
    if (image) details.push({ label: 'Image', value: image });
    if (tag) details.push({ label: 'Release Tag', value: tag });
    if (rollback) details.push({ label: 'Rollback Tag', value: rollback });
  } else if (type === 'mobile') {
    const [app, vn, num] = splitMobileId(id);
    title = app;
    if (app) details.push({ label: 'App Name', value: app });
    if (vn) details.push({ label: 'Version Name', value: vn });
    if (num) details.push({ label: 'Version Number', value: num });
    // Mobile App 的 iOS / Android 包下载链接
    const iosUrl = (d.iosDownloadUrl || '').trim();
    const androidUrl = (d.androidDownloadUrl || '').trim();
    // 与第 4 节 Packages 一致：展示名统一为 Download IOS Package / Download Android Package
    if (iosUrl)
      details.push({
        label: 'Download IOS Package',
        value: iosUrl,
        href: httpUrl(iosUrl),
        linkText: 'Download IOS Package'
      });
    if (androidUrl)
      details.push({
        label: 'Download Android Package',
        value: androidUrl,
        href: httpUrl(androidUrl),
        linkText: 'Download Android Package'
      });
  } else if (type === 'kms') {
    // KMS Secret：只列出 Namespace、Secret 路径、文件名与 GitLab 完整路径（后端按发版单当前目标环境生成），不含文件内容
    const info = d.kmsInfo;
    const ns = (info?.namespace || d.k8sNamespace || '').trim();
    title = ns;
    details.push({ label: 'Namespace', value: ns || '—' });
    if (info && (info.configured || info.secretPath)) {
      details.push({ label: 'Secret Path', value: info.secretPath || '—' });
      details.push({ label: 'File Name', value: info.fileName || '—' });
      details.push({ label: 'Repo Path', value: info.gitlabPath || '—' });
    } else {
      details.push({ label: 'KMS', value: en ? 'Not configured' : '尚未配置' });
    }
  } else if (type === 'k8s') {
    title = id;
    details.push({ label: en ? 'GitLab Release URL' : 'GitLab仓库发布地址', value: id || '-' });
  } else if (FILE_TYPES.includes(type) && splitLines(id).length > 0 && splitLines(id).every(l => parseFileLine(l))) {
    // 附件型交付物：标识即附件清单，放到附件列展示，避免重复
  } else {
    const idLines = splitLines(id);
    if (idLines.length === 1) {
      title = idLines[0];
      details.push({ label: en ? 'Deliverable' : '交付物', value: idLines[0] });
    } else if (idLines.length > 1) {
      idLines.forEach((l, i) => details.push({ label: i === 0 ? (en ? 'Deliverable' : '交付物') : '', value: l }));
    }
  }

  if (type === 'db') {
    details.push(...dbInfoLines(d.dbInfo, en));
  } else if (type === 'nacos') {
    details.push({ label: 'Group', value: nacosGroupDisplay(d.nacosGroup) });
  }

  return {
    index,
    typeLabel: typeName(type),
    title,
    details,
    plannedTime: (d.plannedTime || '').trim(),
    sopChapter: (d.sopChapter || '').trim(),
    changeLines: splitLines(d.changeDesc),
    reqIds: cleanIds(d.relatedReqIds),
    bugIds: cleanIds(d.relatedBugIds),
    files
  };
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 手册共享链接：仅 http(s) 开头且不含空白的链接才作为超链接，否则降级为纯文本 */
/** 仅 http(s) 开头且不含空白的链接才作为超链接，否则返回空串（降级为纯文本） */
function httpUrl(value?: string | null): string {
  const link = (value || '').trim();
  return /^https?:\/\/\S+$/i.test(link) ? link : '';
}

function manualShareLink(m?: { shareLink?: string } | null): string {
  const link = (m?.shareLink || '').trim();
  return /^https?:\/\/\S+$/i.test(link) ? link : '';
}

/**
 * 第 3 节手册显示名：有章节号时加「SOP CHxx - 」前缀（如 SOP CH04 - Mobile APP）。
 * 章节号优先取 manual.chapter，为空时从 docCode 提取 CH\d{2}；title 已带同章节前缀时不重复拼接；无章节号时直接用 title。
 */
function formatManualDisplayName(m: {
  title?: string | null;
  chapter?: string | null;
  docCode?: string | null;
}): string {
  const title = (m.title || '').trim();
  let chapter = (m.chapter || '').trim().toUpperCase();
  if (!chapter) {
    const hit = (m.docCode || '').toUpperCase().match(/CH\d{2}/);
    chapter = hit ? hit[0] : '';
  }
  if (!chapter) return title;
  const prefixed = new RegExp(`^SOP\\s*[-:：]?\\s*${chapter}\\b`, 'i');
  if (prefixed.test(title)) return title;
  return `SOP ${chapter} - ${title}`;
}

const LINK_STYLE = 'color:#2563eb;text-decoration:underline;';

function anchorHtml(href: string, label: string) {
  return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" style="${LINK_STYLE}">${escapeHtml(label)}</a>`;
}

const isHeadLine = (text: string) => /^(\d\.|[一二三四五六七]、)/.test(text.trim());

function plainLineHtml(text: string) {
  if (!text.trim()) return '<div style="height:10px;line-height:10px;font-size:1px;">&nbsp;</div>';
  const style = isHeadLine(text)
    ? 'margin-top:10px;font-weight:600;color:#1e293b;line-height:1.7;white-space:pre-wrap;'
    : 'color:#334155;line-height:1.7;white-space:pre-wrap;';
  return `<div style="${style}">${escapeHtml(text)}</div>`;
}

export function buildReleaseMail(req: Api.ReleaseManage.ReleaseDetail, dict: ReleaseDict, lang: MailLang) {
  const T = 'RELEASE_DELIVERABLE_TYPE';
  const en = lang === 'en';
  const name = (t: string) => (en ? dict.enLabel(T, t) : dict.label(T, t));
  const proj = req.projectId;
  const typeLabels = req.deliverableTypes.map(name).join(', ');
  const yn = (b: boolean) => (en ? (b ? 'Y' : 'N') : b ? '是' : '否');
  const sep = en ? ': ' : '：';
  const lines: string[] = [];
  /** 与 lines 一一对应的 HTML 片段；null 表示该行属于交付物清单，由表格整体替代 */
  const htmlLines: (string | null)[] = [];
  /** html 可选：该行的自定义 HTML 片段（如带共享链接超链接的手册行），缺省按纯文本行渲染 */
  const push = (text: string, inChecklist = false, html?: string) => {
    lines.push(text);
    htmlLines.push(inChecklist ? null : (html ?? plainLineHtml(text)));
  };
  /** 带超链接的普通行 HTML：prefix / label / suffix 均转义，label 渲染为指向 href 的链接 */
  const linkedLineHtml = (prefix: string, label: string, href: string, suffix: string) => {
    const style = 'color:#334155;line-height:1.7;white-space:pre-wrap;';
    return `<div style="${style}">${escapeHtml(prefix)}${anchorHtml(href, label)}${escapeHtml(suffix)}</div>`;
  };
  const blank = () => push('');
  // 章节序号动态编号：某章节（如变更摘要）整段省略时，后续章节序号连续不跳号
  let sectionNo = 0;
  const head = (_i: number, e: string, z: string) => {
    sectionNo += 1;
    push(en ? `${sectionNo}. ${e}` : `${'一二三四五六七'[sectionNo - 1]}、${z}`);
  };
  const text = (s: string) => push(s);
  /** 键值行：值为空时整行省略，避免出现「xxx: -」 */
  const kv = (e: string, z: string, val: string | null | undefined) => {
    const v = (val || '').trim();
    if (!v) return;
    text(`   - ${en ? e : z}${sep}${v}`);
  };

  text(en ? 'Dear Bank Release Team,' : '甲方发布团队，您好：');
  blank();
  text(
    en
      ? `Please find below the release request for ${proj} ${req.version || req.reqNo} (${req.targetEnv}). Kindly review and arrange execution within the approved release window.`
      : `以下为 ${proj} ${req.version || req.reqNo}（${req.targetEnv}）的发版申请，请审阅并在已批准的发版窗口内安排执行。`
  );
  blank();
  head(1, 'Release Overview', '版本概览');
  kv('Release No.', '发版单号', req.reqNo);
  kv('Release Version', '发版版本', req.version);
  kv('Planned Date / Window', '计划日期 / 窗口', `${req.releaseDate || ''} ${req.releaseWindow || ''}`);
  kv('Target Environment', '目标环境', req.targetEnv);
  kv('Deliverable Types', '交付类型', typeLabels);
  text(
    en
      ? `   - DB Change: ${yn(req.dbChange)}    High Risk: ${yn(req.highRisk)}`
      : `   - 涉及数据库：${yn(req.dbChange)}    高风险：${yn(req.highRisk)}`
  );
  // 关联需求编号 / 关联缺陷号：按全部交付物汇总去重；汇总为空时沿用历史 refIds
  const agg = (field: 'relatedReqIds' | 'relatedBugIds') => {
    const out: string[] = [];
    req.deliverables.forEach(d => {
      cleanIds(d[field]).forEach(x => {
        if (!out.includes(x)) out.push(x);
      });
    });
    return out;
  };
  const aggReqs = req.aggregatedReqIds ?? agg('relatedReqIds');
  const aggBugs = req.aggregatedBugIds ?? agg('relatedBugIds');
  if (aggReqs.length || aggBugs.length) {
    kv('Related Req ID', '关联需求编号', aggReqs.join(', '));
    kv('Related Bug ID', '关联缺陷号', aggBugs.join(', '));
  } else {
    kv('Related Req / Bug ID', '关联需求 / 缺陷', req.refIds);
  }
  kv('SOP Chapters', 'SOP 章节', req.sopChapters);
  blank();

  // 变更原因 - 功能 / 缺陷已移除：仅历史单据有值时输出；整段为空时省略
  const summaryBefore = lines.length;
  head(2, 'Change Summary', '变更摘要');
  kv('Features', '功能', req.features);
  kv('Bugs', '缺陷', req.bugs);
  kv('Impact', '影响范围', req.impact);
  if (lines.length === summaryBefore + 1) {
    lines.length = summaryBefore;
    htmlLines.length = summaryBefore;
    sectionNo -= 1;
  } else {
    blank();
  }

  head(3, 'Deliverable Checklist', '交付物清单');
  const items = req.deliverables.map((d, i) => buildChecklistItem(d, i + 1, en, name));
  const L = en
    ? { sop: 'SOP', change: 'Change', req: 'Req', bug: 'Bug', files: 'Files', none: '(No deliverables)' }
    : {
        sop: 'SOP 章节',
        change: '变更说明',
        req: '关联需求编号',
        bug: '关联缺陷号',
        files: '附件',
        none: '（无交付物）'
      };

  // ---------- 纯文本：每条交付物一个分段块，条目之间空一行 ----------
  items.forEach((it, idx) => {
    if (idx > 0) push('', true);
    const plannedTail = it.plannedTime ? ` | ${en ? 'Planned' : '计划'}${sep}${it.plannedTime}` : '';
    push(`   ${it.index}. [${it.typeLabel}]${it.title ? ` ${it.title}` : ''}${plannedTail}`, true);
    const sub: LabeledLine[] = [...it.details];
    if (it.sopChapter) sub.push({ label: L.sop, value: it.sopChapter });
    if (it.changeLines.length) {
      it.changeLines.forEach((c, i) => sub.push({ label: i === 0 ? L.change : '', value: c }));
    }
    if (it.reqIds.length) sub.push({ label: L.req, value: it.reqIds.join(', ') });
    if (it.bugIds.length) sub.push({ label: L.bug, value: it.bugIds.join(', ') });
    if (it.files.length) {
      // 同一角色多个文件合并到一行
      const grouped: LabeledLine[] = [];
      it.files.forEach(f => {
        const g = grouped.find(x => x.label === f.role);
        if (g) g.value += `, ${f.name}`;
        else grouped.push({ label: f.role, value: f.name });
      });
      sub.push({ label: L.files, value: grouped.map(g => `${g.label}${sep}${g.value}`).join(en ? '; ' : '；') });
    }
    // 标签按显示宽度对齐（中文按 2 个字符宽计）
    const width = Math.max(0, ...sub.map(s => displayWidth(s.label)));
    sub.forEach(s => {
      const pad = ' '.repeat(Math.max(0, width - displayWidth(s.label)));
      // 标签左对齐，值按最长标签对齐；续行（多行变更说明）与首行的值对齐
      const labelText = s.label ? `${s.label}${sep}${pad}` : `${pad}${' '.repeat(sep.length)}`;
      push(`      ${labelText}${s.value}`, true);
    });
  });
  if (!items.length) push(`   ${L.none}`, true);
  blank();

  head(4, 'Execution Steps (Summary)', '执行步骤摘要（按推荐顺序）');
  // 按「交付物类型：手册名字」逐项展示，手册名字带共享链接超链接
  // 交付物类型：发版单交付类型 ∪ 交付物明细中的类型，去重后按推荐执行顺序排列
  const stepTypes = [
    ...new Set([...(req.deliverableTypes || []), ...req.deliverables.map(d => d.deliverableType)].filter(Boolean))
  ];
  const orderedTypes = [
    ...EXEC_ORDER.filter(t => stepTypes.includes(t)),
    ...stepTypes.filter(t => !EXEC_ORDER.includes(t))
  ];
  const chapterKey = (c?: string | null) => (c || '').trim().toUpperCase();
  const matchedManualIds = new Set<number>();
  const lineStyle = 'color:#334155;line-height:1.7;white-space:pre-wrap;';
  const listSep = en ? ', ' : '、';
  /** 手册展示：纯文本为「名字 (链接)」（无有效链接时只有名字）；HTML 为带超链接的名字（无有效链接时纯文本） */
  const manualPlain = (m: Api.ReleaseManage.ManualSummary) => {
    const link = manualShareLink(m);
    const displayName = formatManualDisplayName(m);
    if (!link) return displayName;
    return en ? `${displayName} (${link})` : `${displayName}（${link}）`;
  };
  const manualHtml = (m: Api.ReleaseManage.ManualSummary) => {
    const link = manualShareLink(m);
    const displayName = formatManualDisplayName(m);
    return link ? anchorHtml(link, displayName) : escapeHtml(displayName);
  };
  orderedTypes.forEach(t => {
    const ch = chapterKey(dict.chapterOf(t));
    const inChapter = ch ? req.manuals.filter(m => chapterKey(m.chapter) === ch) : [];
    inChapter.forEach(m => matchedManualIds.add(m.id));
    // 优先取与邮件语言一致的手册；该章节没有对应语言的手册时展示全部
    const sameLang = inChapter.filter(m => m.lang === lang);
    const picked = sameLang.length ? sameLang : inChapter;
    const label = name(t);
    if (!picked.length) {
      // 有交付物类型但未匹配到手册：只展示交付物类型
      text(`   ${label}`);
      return;
    }
    push(
      `   ${label}${sep}${picked.map(manualPlain).join(listSep)}`,
      false,
      `<div style="${lineStyle}">   ${escapeHtml(label + sep)}${picked.map(manualHtml).join(escapeHtml(listSep))}</div>`
    );
  });
  // 兜底：已关联但未匹配到任何交付物类型的手册（如 CH00 通用手册、CH09 组合发版手册，或只有手册没有交付物）
  req.manuals
    .filter(m => !matchedManualIds.has(m.id))
    .forEach(m => {
      push(`   ${manualPlain(m)}`, false, `<div style="${lineStyle}">   ${manualHtml(m)}</div>`);
    });

  text(
    en
      ? '   After completion, please update the execution status in the attached Release Register.'
      : '   执行完成后请在附件发版登记表中更新执行状态。'
  );
  blank();

  head(5, 'Packages', '发版资源包');
  // 只放一个以发版单号命名的超链接，地址为共享给银行的资源包地址；地址为空或非法时降级为纯文本发版单号
  const pkgLink = httpUrl(req.packageShareLink);
  if (pkgLink) {
    push(`   - ${req.reqNo}: ${pkgLink}`, false, linkedLineHtml('   - ', req.reqNo, pkgLink, ''));
  } else {
    text(`   - ${req.reqNo}`);
  }
  // 含 Mobile App 发版时，在资源包超链接下方再列出每个 Mobile App 的信息与 iOS / Android 下载链接
  req.deliverables
    .filter(d => d.deliverableType === 'mobile')
    .forEach(d => {
      const [app, vn, num] = splitMobileId(d.deliverableId || '');
      const versions: string[] = [];
      if (vn) versions.push(`Version Name: ${vn}`);
      if (num) versions.push(`Version Number: ${num}`);
      const verText = versions.length ? ` (${versions.join(', ')})` : '';
      const downloads = (
        [
          ['Download IOS Package', (d.iosDownloadUrl || '').trim()],
          ['Download Android Package', (d.androidDownloadUrl || '').trim()]
        ] as [string, string][]
      ).filter(([, url]) => Boolean(url));
      // 纯文本：Download IOS Package: <url> / Download Android Package: <url>
      const plainTail = downloads.map(([p, url]) => ` | ${p}: ${url}`).join('');
      const htmlTail = downloads
        .map(([p, url]) => {
          const href = httpUrl(url);
          // HTML：超链接展示文本为 Download IOS Package / Download Android Package；链接非法时降级为纯文本名称
          return ` | ${href ? anchorHtml(href, p) : escapeHtml(p)}`;
        })
        .join('');
      const headText = `   - Mobile App: ${app || '—'}${verText}`;
      push(`${headText}${plainTail}`, false, `<div style="${lineStyle}">${escapeHtml(headText)}${htmlTail}</div>`);
    });
  blank();

  text(en ? 'Best regards,' : '此致');
  text(en ? 'Delivery Release Team' : '交付方发布团队');

  // ---------- HTML：交付物清单渲染为内联样式表格 ----------
  const checklistHtml = buildChecklistHtml(items, en);
  const htmlParts: string[] = [];
  let inserted = false;
  for (let i = 0; i < lines.length; i += 1) {
    const h = htmlLines[i];
    if (h !== null) {
      htmlParts.push(h);
    } else if (!inserted) {
      htmlParts.push(checklistHtml);
      inserted = true;
    }
  }

  const tail = [req.version || req.reqNo, req.targetEnv, req.releaseDate].filter(Boolean).join(' - ');
  return {
    subject: en ? `[${proj}] Release Application - ${tail}` : `【${proj}】发版通知 - ${tail}`,
    body: lines.join('\n'),
    /** 邮件正文 HTML 片段（不含外层横幅），交付物清单为表格 */
    bodyHtml: htmlParts.join('')
  };
}

/** 字符串显示宽度：CJK 字符按 2 计 */
function displayWidth(s: string): number {
  let w = 0;
  for (const ch of s)
    w += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/.test(ch)
      ? 2
      : 1;
  return w;
}

function buildChecklistHtml(items: ChecklistItem[], en: boolean): string {
  const H = en
    ? ['#', 'Type', 'Deliverable &amp; Version', 'Planned Time', 'Change Summary', 'Refs (Req / Bug)', 'Attachments']
    : ['#', '类型', '交付物与版本', '计划时间', '变更说明', '关联编号（需求 / 缺陷）', '附件'];
  const W = ['4%', '11%', '24%', '15%', '15%', '13%', '18%'];
  const font = 'font-family:Arial,Helvetica,sans-serif;';
  const thStyle = (i: number) =>
    `${font}width:${W[i]};padding:6px 8px;background:#f1f5f9;color:#1e293b;font-size:12px;font-weight:600;text-align:${i === 0 ? 'center' : 'left'};vertical-align:top;border:1px solid #cbd5e1;`;
  const td = (extra = '') =>
    `${font}padding:6px 8px;color:#334155;font-size:12px;line-height:1.6;text-align:left;vertical-align:top;border:1px solid #cbd5e1;word-break:break-word;${extra}`;
  const muted = (s: string) => `<span style="color:#64748b;">${escapeHtml(s)}</span>`;
  const dash = '<span style="color:#94a3b8;">&#8212;</span>';
  const sep = en ? ': ' : '：';

  const detailHtml = (it: ChecklistItem) => {
    if (!it.details.length) return dash;
    return it.details
      .map(d => {
        if (d.linkText) {
          return d.href ? anchorHtml(d.href, d.linkText) : `${escapeHtml(d.linkText + sep)}${escapeHtml(d.value)}`;
        }
        const value = d.href
          ? `<b style="font-weight:600;">${anchorHtml(d.href, d.value)}</b>`
          : `<b style="font-weight:600;">${escapeHtml(d.value)}</b>`;
        return d.label ? `${muted(d.label + sep)}${value}` : d.href ? anchorHtml(d.href, d.value) : escapeHtml(d.value);
      })
      .join('<br/>');
  };
  const plannedHtml = (it: ChecklistItem) => {
    const parts: string[] = [];
    if (it.plannedTime) parts.push(escapeHtml(it.plannedTime));
    if (it.sopChapter) parts.push(muted(`SOP ${it.sopChapter}`));
    return parts.length ? parts.join('<br/>') : dash;
  };
  const refsHtml = (it: ChecklistItem) => {
    const parts: string[] = [];
    if (it.reqIds.length) parts.push(`${muted(en ? 'Req: ' : '需求：')}${escapeHtml(it.reqIds.join(', '))}`);
    if (it.bugIds.length) parts.push(`${muted(en ? 'Bug: ' : '缺陷：')}${escapeHtml(it.bugIds.join(', '))}`);
    return parts.length ? parts.join('<br/>') : dash;
  };
  const filesHtml = (it: ChecklistItem) =>
    it.files.length ? it.files.map(f => `${muted(f.role + sep)}${escapeHtml(f.name)}`).join('<br/>') : dash;

  const rows = items.map((it, idx) => {
    const bg = idx % 2 ? 'background:#f8fafc;' : 'background:#ffffff;';
    return [
      '<tr>',
      `<td style="${td(`${bg}text-align:center;`)}">${it.index}</td>`,
      `<td style="${td(bg)}">${escapeHtml(it.typeLabel)}</td>`,
      `<td style="${td(bg)}">${detailHtml(it)}</td>`,
      `<td style="${td(bg)}">${plannedHtml(it)}</td>`,
      `<td style="${td(bg)}">${it.changeLines.length ? it.changeLines.map(escapeHtml).join('<br/>') : dash}</td>`,
      `<td style="${td(bg)}">${refsHtml(it)}</td>`,
      `<td style="${td(bg)}">${filesHtml(it)}</td>`,
      '</tr>'
    ].join('');
  });
  if (!items.length) {
    rows.push(
      `<tr><td colspan="7" style="${td('text-align:center;color:#94a3b8;')}">${en ? 'No deliverables' : '无交付物'}</td></tr>`
    );
  }
  return [
    '<table cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:6px 0 4px;border-collapse:collapse;border:1px solid #cbd5e1;">',
    '<thead><tr>',
    ...H.map((h, i) => `<th style="${thStyle(i)}">${h}</th>`),
    '</tr></thead>',
    '<tbody>',
    ...rows,
    '</tbody>',
    '</table>'
  ].join('');
}

/** 将（可能被手工微调过的）纯文本正文转换为 HTML 片段：未修改时使用带表格的生成结果，修改后按行保留缩进渲染 */
export function renderMailBodyHtml(body: string, generatedBody: string, generatedHtml: string): string {
  if (body === generatedBody) return generatedHtml;
  return body.split('\n').map(plainLineHtml).join('');
}
