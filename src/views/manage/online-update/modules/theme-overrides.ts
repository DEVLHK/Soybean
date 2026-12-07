import { computed } from 'vue';
import type { GlobalThemeOverrides } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';

/**
 * 页面局部主题覆盖（仅本页 NConfigProvider 使用）。
 * 不覆盖 primaryColor / info（沿用 Soybean 靛蓝主色，isInfoFollowPrimary 处理进行中/提示），
 * 其余为原型的局部视觉对齐：状态色、圆角、字号、按钮/标签/提示框/开关/进度条/表格。
 * 亮暗各一份，由 themeStore.darkMode 切换。
 */
export function useOnlineUpdateThemeOverrides() {
  const themeStore = useThemeStore();

  const common = {
    successColor: '#169c55',
    warningColor: '#c98a00',
    errorColor: '#e03e3e',
    borderRadius: '8px',
    borderRadiusSmall: '4px',
    fontSize: '14px',
    fontSizeSmall: '13px',
    fontSizeMedium: '14px',
    fontSizeLarge: '16px'
  };

  const light: GlobalThemeOverrides = {
    common,
    Button: { heightMedium: '36px', paddingMedium: '0 16px', fontWeight: '500' },
    Tag: { borderRadius: '9999px' },
    Alert: { borderRadius: '12px', padding: '14px 16px' },
    Card: { borderRadius: '8px' },
    Switch: { railHeightSmall: '16px', railWidthSmall: '28px', buttonHeightSmall: '12px', buttonWidthSmall: '12px' },
    Progress: { railColor: 'rgba(0,0,0,0.09)' },
    DataTable: {
      thFontWeight: '500',
      thColor: 'transparent',
      thTextColor: 'rgba(0,0,0,0.6)',
      borderRadius: '8px',
      thPaddingSmall: '10px 14px',
      tdPaddingSmall: '10px 14px'
    }
  };

  const dark: GlobalThemeOverrides = {
    common: {
      ...common,
      successColor: '#3ec17a',
      warningColor: '#e8b73a',
      errorColor: '#ff6b6b'
    },
    Button: { heightMedium: '36px', paddingMedium: '0 16px', fontWeight: '500' },
    Tag: { borderRadius: '9999px' },
    Alert: { borderRadius: '12px', padding: '14px 16px' },
    Card: { borderRadius: '8px' },
    Switch: { railHeightSmall: '16px', railWidthSmall: '28px', buttonHeightSmall: '12px', buttonWidthSmall: '12px' },
    Progress: { railColor: 'rgba(255,255,255,0.17)' },
    DataTable: {
      thFontWeight: '500',
      thColor: 'transparent',
      thTextColor: 'rgba(255,255,255,0.6)',
      borderRadius: '8px',
      thPaddingSmall: '10px 14px',
      tdPaddingSmall: '10px 14px'
    }
  };

  return computed(() => (themeStore.darkMode ? dark : light));
}
