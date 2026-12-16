/**
 * 编制与超编的格式化（纯函数）：全部基于在职口径的整数计数。
 */

/** 「已挂 / 编制」文本（如 2/1） */
export function formatHeadcount(attached: number, headcount: number): string {
  return `${attached}/${headcount}`;
}

/** 是否超编（已挂 > 编制） */
export function isOver(attached: number, headcount: number): boolean {
  return attached > headcount;
}

/** 超编人数（非负） */
export function overCount(attached: number, headcount: number): number {
  return Math.max(0, attached - headcount);
}

/** 投入基点 → 显示文本（10000 → '100%'；6000 → '60%'；3300 → '33.33%'；0 → '0%'） */
export function formatRatio(bp: number): string {
  const percent = bp / 100;
  const text = Number.isInteger(percent) ? String(percent) : String(Number(percent.toFixed(2)));
  return `${text}%`;
}
