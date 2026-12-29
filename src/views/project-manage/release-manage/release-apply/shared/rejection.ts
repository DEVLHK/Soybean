/** 从发版单备注中读取最近一次发版驳回记录 */
export interface ReleaseRejectionInfo {
  kind: 'approval' | 'release';
  by: string;
  node: string;
  time: string;
  reason: string;
}

export function lastReleaseRejection(remarks?: string | null): ReleaseRejectionInfo | null {
  const text = remarks || '';
  const re = /(?:^|\n)\[(发版驳回|取消发版) (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) ([^\n]*?)\] /g;
  const matches = Array.from(text.matchAll(re));
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const m = matches[i];
    if (m[1] !== '发版驳回') continue;
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    return { kind: 'release', by: m[3], node: '发版阶段', time: m[2], reason: text.slice(start, end).trim() };
  }
  return null;
}
