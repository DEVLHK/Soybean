<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import type { SelectOption } from 'naive-ui';
import { getCountryShortName, useProjectContextStore } from '@/store/modules/project-context';

defineOptions({
  name: 'ProjectSwitcher'
});

const route = useRoute();
const projectContext = useProjectContextStore();

const isGlobalPage = computed(() => {
  const name = String(route.name || '');
  return (
    name === 'comm-param_common-code' || name === 'comm-param_country-holiday' || name === 'project-manage_project-list'
  );
});

const selectOptions = computed<SelectOption[]>(() =>
  projectContext.projects.map(p => ({
    label: `${p.projectId}（${p.projectName}）· ${getCountryShortName(p.countryCode)}`,
    value: p.projectId
  }))
);

function handleSelect(val: string) {
  projectContext.selectActiveProject(val);
}

onMounted(() => {
  projectContext.refreshProjects();
});
</script>

<template>
  <div class="flex-y-center gap-6px">
    <NTooltip placement="bottom">
      <template #trigger>
        <div class="flex-y-center gap-6px">
          <span class="whitespace-nowrap text-12px text-#64748b">当前项目</span>
          <NSelect
            :value="projectContext.activeProject?.projectId || null"
            :options="selectOptions"
            :loading="projectContext.loading"
            size="small"
            filterable
            placeholder="选择项目"
            class="w-260px"
            @update:value="handleSelect"
          />
          <NTag v-if="isGlobalPage" size="small" :bordered="false" type="default" class="text-11px">全局视图</NTag>
        </div>
      </template>
      <span v-if="isGlobalPage">
        当前为全局管理页面，不受顶栏项目筛选限制；切换此处项目将同步作用于项目配置、项目假期表与值班表。
      </span>
      <span v-else>全局项目上下文：切换后将自动联动项目配置、项目假期表、项目值班管理等项目级页面。</span>
    </NTooltip>
  </div>
</template>

<style scoped></style>
