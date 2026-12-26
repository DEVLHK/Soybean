import type { RangeHolidayBadge } from '@/service/api/project-holiday';

export function getHolidayBadgeStyle(item?: RangeHolidayBadge) {
  if (!item) return null;
  if (item.holidayType === 'makeup' || item.iconType === 'work') {
    return { text: '班', bg: '#fef3c7', color: '#b45309', title: `${item.name}（调休补班）` };
  }
  if (item.holidayType === 'festival' || item.iconType === 'festival') {
    return { text: '节', bg: '#ede9fe', color: '#6d28d9', title: `${item.name}（节日）` };
  }
  if (item.holidayType === 'custom' || item.iconType === 'custom') {
    return { text: '假', bg: '#e0f2fe', color: '#0369a1', title: `${item.name}（项目自定义假期）` };
  }
  return { text: '休', bg: '#fee2e2', color: '#dc2626', title: `${item.name}（法定假期）` };
}
