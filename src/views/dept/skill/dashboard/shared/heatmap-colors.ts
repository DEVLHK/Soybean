/**
 * 技能热力图靛蓝色阶（prototype-ref STYLE-GUIDE §1.1 / PROMPT-heatmap-fix §2.4；0 = 未评估）。
 * 属于数据色，集中定义并提供亮暗两套：暗色 0–2 级用主色透明叠加，3–5 级与亮色一致。
 */

export interface HeatScale {
  /** 等级 0–5 的格子底色 */
  bg: [string, string, string, string, string, string];
  /** 低等级（0–2）文字色 */
  textLow: string;
  /** 高等级（3–5）文字色 */
  textHigh: string;
}

export const HEAT_LIGHT: HeatScale = {
  bg: ['#f3f5f9', '#e3e5ff', '#b9bdff', '#8a90ff', '#646cff', '#3d44c7'],
  textLow: '#3a4561',
  textHigh: '#ffffff'
};

export const HEAT_DARK: HeatScale = {
  bg: ['#2b2b30', 'rgba(100,108,255,.28)', 'rgba(100,108,255,.5)', '#8a90ff', '#646cff', '#3d44c7'],
  textLow: 'rgba(255,255,255,.85)',
  textHigh: '#ffffff'
};

export function heatScale(dark: boolean): HeatScale {
  return dark ? HEAT_DARK : HEAT_LIGHT;
}

export function getHeatBg(scale: HeatScale, level: number): string {
  return scale.bg[Math.min(Math.max(level, 0), 5)];
}

export function getHeatText(scale: HeatScale, level: number): string {
  return level >= 3 ? scale.textHigh : scale.textLow;
}
