/**
 * 投入比例的解析与格式化（纯函数）。
 * 全部计算用整数基点（10000 = 100%），避免浮点直接比较；容差 1 个基点。
 */

export const FULL_BP = 10000;
/** 合计与 100% 的容差（1 个基点 = 0.01%） */
export const TOLERANCE_BP = 1;

export type ParseRatioResult = { ok: true; bp: number | null } | { ok: false };

/**
 * 解析单元格输入：
 * - '' / 空格 → 清空（null）
 * - '50' → 50%；'50%' → 50%；'0.5' → 50%（与 Excel 百分比习惯一致，纯小数 ≤ 1 按分数）
 * - 最多两位小数；越界（<0 或 >100%）或非数字 → 不通过
 */
export function parseRatioInput(raw: string): ParseRatioResult {
  const text = raw.trim();
  if (!text) return { ok: true, bp: null };

  let valueText = text;
  let percentExplicit = false;
  if (valueText.endsWith('%')) {
    percentExplicit = true;
    valueText = valueText.slice(0, -1).trim();
  }

  if (!/^\d+(\.\d+)?$/.test(valueText)) return { ok: false };

  let percent: number;
  const num = Number(valueText);
  if (percentExplicit) {
    percent = num;
  } else if (num <= 1) {
    // Excel 习惯：0.5 → 50%
    percent = num * 100;
  } else {
    percent = num;
  }

  // 最多两位小数（33.333% 拒绝）
  const decimals = (valueText.split('.')[1] ?? '').length;
  if (decimals > 2) return { ok: false };
  if (percent < 0 || percent > 100) return { ok: false };

  return { ok: true, bp: Math.round(percent * 100) };
}

/** 基点 → 显示文本（null/0 → ''；5000 → '50%'；3333 → '33.33%'） */
export function formatBp(bp: number | null | undefined): string {
  if (!bp) return '';
  const percent = bp / 100;
  const text = Number.isInteger(percent) ? String(percent) : String(Number(percent.toFixed(2)));
  return `${text}%`;
}

/** 基点 → 百分数（最多两位小数），0 → null（清空）；保存提交用 */
export function bpToRatio(bp: number): number | null {
  if (bp <= 0) return null;
  return Number((bp / 100).toFixed(2));
}

/** 行合计（整数基点） */
export function sumBp(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0);
}

/** 合计是否等于 100%（容差 1 基点） */
export function isFull(totalBp: number): boolean {
  return Math.abs(totalBp - FULL_BP) <= TOLERANCE_BP;
}
