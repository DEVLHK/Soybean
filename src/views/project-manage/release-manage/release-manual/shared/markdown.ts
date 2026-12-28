import domPurify from 'dompurify';

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inline(src: string) {
  const codes: string[] = [];
  let s = esc(src).replace(/`([^`]+)`/g, (_, c: string) => {
    codes.push(`<code>${c}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = s
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img alt="$1" src="$2" />')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>');
  // eslint-disable-next-line no-control-regex
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => codes[Number(i)]);
}

function cells(line: string) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(c => c.trim());
}

const FENCE = /^\s*(```|~~~)/;
const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

/** 轻量 Markdown 渲染，输出经 DOMPurify 清洗 */
export function renderMarkdown(source: string) {
  const lines = (source || '').replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = FENCE.exec(line);
    if (fence) {
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }
    if (!line.trim()) {
      i += 1;
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const n = heading[1].length;
      out.push(`<h${n}>${inline(heading[2])}</h${n}>`);
      i += 1;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push('<hr />');
      i += 1;
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]) && lines[i + 1].includes('-')) {
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(cells(lines[i]));
        i += 1;
      }
      out.push(
        `<table><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows
          .map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`
      );
      continue;
    }
    if (/^\s*>/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        buf.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      out.push(`<blockquote>${buf.map(inline).join('<br />')}</blockquote>`);
      continue;
    }
    const li = LIST.exec(line);
    if (li) {
      const ordered = /\d/.test(li[2]);
      const tag = ordered ? 'ol' : 'ul';
      const items: string[] = [];
      while (i < lines.length) {
        const m = LIST.exec(lines[i]);
        if (!m) break;
        const indent = Math.min(Math.floor(m[1].length / 2), 4);
        let text = m[3];
        let box = '';
        const task = /^\[([ xX])\]\s+(.*)$/.exec(text);
        if (task) {
          box = task[1] === ' ' ? '☐ ' : '☑ ';
          text = task[2];
        }
        items.push(`<li style="margin-left:${indent * 16}px">${box}${inline(text)}</li>`);
        i += 1;
      }
      out.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }
    const buf: string[] = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !FENCE.test(lines[i]) &&
      !/^#{1,6}\s/.test(lines[i]) &&
      !LIST.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]))
    ) {
      buf.push(lines[i]);
      i += 1;
    }
    out.push(`<p>${buf.map(inline).join('<br />')}</p>`);
  }
  return domPurify.sanitize(out.join(''), { ADD_ATTR: ['target'] });
}

/** 上传 .md 文件的大小上限：2 MB */
export const MD_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;

/**
 * 校验并读取上传的 Markdown 文件（UTF-8，前端本地读取，不上传服务器）。
 * 校验失败或读取失败时返回 { error }，成功时返回 { text }。
 */
export async function readMarkdownFile(file: File): Promise<{ text?: string; error?: string }> {
  const name = file.name || '';
  if (!/\.(md|markdown)$/i.test(name)) {
    return { error: `「${name}」不是 Markdown 文件，仅支持 .md / .markdown 文件` };
  }
  if (file.size > MD_UPLOAD_MAX_BYTES) {
    return { error: `「${name}」大小为 ${(file.size / 1024 / 1024).toFixed(2)} MB，超过 2 MB 上限` };
  }
  if (file.size === 0) {
    return { error: `「${name}」是空文件，没有可导入的内容` };
  }
  try {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.includes(0)) {
      return { error: `「${name}」不是文本文件，无法作为 Markdown 导入` };
    }
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return { error: `「${name}」不是 UTF-8 编码，请先另存为 UTF-8 编码的 .md 文件再上传` };
    }
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (!text.trim()) {
      return { error: `「${name}」内容为空白，没有可导入的内容` };
    }
    return { text };
  } catch {
    return { error: `读取「${name}」失败，请重试` };
  }
}

/** 从文件名推导手册标题：去掉 .md / .markdown 后缀 */
export function titleFromMarkdownFile(name: string) {
  return name
    .replace(/\.(md|markdown)$/i, '')
    .trim()
    .slice(0, 200);
}
