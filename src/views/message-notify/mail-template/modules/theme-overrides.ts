import { computed } from 'vue';
import type { GlobalThemeOverrides } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';

/** 邮箱模板页局部苹果风格覆盖（不改全局 settings） */
export function useMailTemplateThemeOverrides() {
  const themeStore = useThemeStore();

  const light: GlobalThemeOverrides = {
    common: {
      primaryColor: '#0066CC',
      primaryColorHover: '#0055B3',
      primaryColorPressed: '#004499',
      borderRadius: '8px'
    },
    Card: { borderRadius: '12px' },
    Button: { borderRadiusMedium: '999px', borderRadiusSmall: '999px' },
    Tag: { borderRadius: '999px' },
    DataTable: {
      borderRadius: '12px',
      thFontWeight: '600',
      thColor: '#F5F5F7',
      thTextColor: '#636366',
      tdColorStriped: 'rgba(0,0,0,0.018)'
    },
    Input: { borderRadius: '8px' },
    Modal: { borderRadius: '16px' }
  };

  const dark: GlobalThemeOverrides = {
    common: {
      primaryColor: '#0066CC',
      primaryColorHover: '#4DA3FF',
      primaryColorPressed: '#0055B3',
      borderRadius: '8px'
    },
    Card: { borderRadius: '12px', color: '#242426' },
    Button: { borderRadiusMedium: '999px', borderRadiusSmall: '999px' },
    Tag: { borderRadius: '999px' },
    DataTable: {
      borderRadius: '12px',
      thFontWeight: '600',
      thColor: '#2C2C2E',
      thTextColor: '#98989D'
    },
    Input: { borderRadius: '8px' },
    Modal: { borderRadius: '16px' }
  };

  return computed(() => (themeStore.darkMode ? dark : light));
}
