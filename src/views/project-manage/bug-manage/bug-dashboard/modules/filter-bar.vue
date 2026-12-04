<script setup lang="ts">
import { computed } from 'vue';
import { DATE_OPTIONS, DEFAULT_PROJECT_ID, MODULES, PEOPLE, PROJECT_OPTIONS, SEVERITY_OPTIONS } from '../constants';
import { roleOf } from '../utils';
import { td } from '../i18n';
import type { DashboardFilters } from '../types';

defineOptions({ name: 'FilterBar' });

const filters = defineModel<DashboardFilters>('filters', { required: true });

const props = withDefaults(
  defineProps<{
    /** 接入后由 fetchGetBugAssignFilterOptions 的 members 传入；不传则用示例人员 */
    memberOptions?: { label: string; value: string }[];
  }>(),
  { memberOptions: () => [] }
);

const projectOptions = PROJECT_OPTIONS;

const moduleOptions = computed(() => [
  { label: td('allModules', '全部模块'), value: 'all' },
  ...MODULES.map(item => ({ label: item, value: item }))
]);

const assigneeOptions = computed(() => {
  const extras = props.memberOptions.map(item => ({ label: item.label, value: item.label || item.value }));
  const source = extras.length ? extras : PEOPLE.map(item => ({ label: `${item} · ${roleOf(item)}`, value: item }));
  return [{ label: td('allAssignees', '全部责任人'), value: 'all' }, ...source];
});

function reset() {
  filters.value = {
    projectIds: [DEFAULT_PROJECT_ID],
    module: 'all',
    severity: 'all',
    assignee: 'all',
    dateKey: 'all'
  };
}
</script>

<template>
  <NCard size="small" :bordered="false" class="card-wrapper">
    <NForm label-placement="left" :show-feedback="false">
      <NGrid responsive="screen" item-responsive :x-gap="16" :y-gap="8">
        <NFormItemGi span="24 s:12 l:6" :label="td('project', '项目')">
          <NSelect
            v-model:value="filters.projectIds"
            multiple
            :options="projectOptions"
            :max-tag-count="2"
            :placeholder="td('projectPlaceholder', '请选择项目')"
          />
        </NFormItemGi>
        <NFormItemGi span="24 s:12 l:6" :label="td('module', '模块')">
          <NSelect v-model:value="filters.module" :options="moduleOptions" />
        </NFormItemGi>
        <NFormItemGi span="24 s:12 l:6" :label="td('severity', '严重程度')">
          <NSelect v-model:value="filters.severity" :options="SEVERITY_OPTIONS" />
        </NFormItemGi>
        <NFormItemGi span="24 s:12 l:6" :label="td('assignee', '指派给')">
          <NSelect v-model:value="filters.assignee" filterable :options="assigneeOptions" />
        </NFormItemGi>
        <NFormItemGi span="24 s:12 l:6" :label="td('dateRange', '日期范围')">
          <NSelect v-model:value="filters.dateKey" :options="DATE_OPTIONS" />
        </NFormItemGi>
        <NFormItemGi span="24 s:12 l:6">
          <NButton @click="reset">{{ td('reset', '重置筛选') }}</NButton>
        </NFormItemGi>
      </NGrid>
    </NForm>
  </NCard>
</template>
