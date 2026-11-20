<script setup lang="ts">
import { computed } from 'vue';
import { NTreeSelect } from 'naive-ui';
import type { TreeSelectOption } from 'naive-ui';
import { $t } from '@/locales';

defineOptions({
  name: 'DeptTreeSelect'
});

interface Props {
  /** 部门树选项（来自 fetchSkillFilterOptions().departments 或部门树转换） */
  options: Api.DeptSkill.DeptTreeOption[];
  multiple?: boolean;
  /** 需要禁用的部门 id（如编辑部门时的自身及其下级） */
  disabledIds?: number[];
  clearable?: boolean;
  placeholder?: string;
}

const props = withDefaults(defineProps<Props>(), {
  multiple: false,
  disabledIds: () => [],
  clearable: true,
  placeholder: ''
});

const value = defineModel<number | number[] | null>('value', {
  default: null
});

const placeholderText = computed(() => props.placeholder || $t('page.deptSkill.common.deptPlaceholder'));

/** 将禁用 id 标记到树节点上 */
const treeOptions = computed<TreeSelectOption[]>(
  () => markDisabledNodes(props.options, new Set(props.disabledIds)) as unknown as TreeSelectOption[]
);

function markDisabledNodes(
  nodes: Api.DeptSkill.DeptTreeOption[],
  disabledSet: Set<number>
): Api.DeptSkill.DeptTreeOption[] {
  return nodes.map(node => ({
    ...node,
    disabled: disabledSet.has(node.value),
    children: node.children?.length ? markDisabledNodes(node.children, disabledSet) : undefined
  }));
}
</script>

<template>
  <NTreeSelect
    v-model:value="value"
    :options="treeOptions"
    key-field="value"
    label-field="label"
    children-field="children"
    :multiple="multiple"
    :clearable="clearable"
    :placeholder="placeholderText"
    default-expand-all
    block-line
  />
</template>

<style scoped></style>
