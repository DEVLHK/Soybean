import { $t } from '@/locales';

/** 在尚未合并 i18n Schema 时回退到中文，避免类型或缺键导致页面空白 */
export function td(key: string, fallback: string): string {
  try {
    const full = key.startsWith('page.') || key.startsWith('route.') ? key : `page.projectManage.bugDashboard.${key}`;
    const value = ($t as (k: string) => string)(full);
    if (!value || value === full) return fallback;
    return value;
  } catch {
    return fallback;
  }
}
