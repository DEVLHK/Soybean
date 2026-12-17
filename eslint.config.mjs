import { defineConfig } from '@soybeanjs/eslint-config-vue';

export default defineConfig(
  {
    overrides: {
      'vue/component-name-in-template-casing': [
        'warn',
        'PascalCase',
        {
          registeredComponentsOnly: false,
          ignores: ['/^icon-/']
        }
      ]
    }
  },
  // 页签缓存：页面组件名须与路由名完全一致（kebab），KeepAlive include 按 name 精确匹配；
  // 该目录关闭两条命名强制，避免 eslint --fix 改名导致缓存失效
  {
    files: ['src/views/project-manage/project-member/**/*.vue'],
    rules: {
      'vue/component-definition-name-casing': 'off',
      'vue/component-options-name-casing': 'off'
    }
  }
);
