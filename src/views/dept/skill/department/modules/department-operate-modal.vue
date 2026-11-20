<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { skillStatusOptions } from '@/constants/business';
import { fetchSkillDepartmentTree, fetchAddSkillDepartment, fetchUpdateSkillDepartment } from '@/service/api';
import { $t } from '@/locales';
import { useNaiveForm, useFormRules } from '@/hooks/common/form';
import DeptTreeSelect from '../../components/dept-tree-select.vue';

defineOptions({
  name: 'DepartmentOperateModal'
});

/** add: 新增顶级部门；addChild: 新增子部门；edit: 编辑 */
export type OperateType = 'add' | 'addChild' | 'edit';

interface Props {
  operateType: OperateType;
  /** edit 时为部门节点；addChild 时为父部门节点 */
  rowData?: Api.DeptSkill.DepartmentTreeNode | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'submitted'): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const { formRef, validate, restoreValidation } = useNaiveForm();
const { defaultRequiredRule } = useFormRules();

const title = computed(() => {
  const titles: Record<OperateType, string> = {
    add: $t('page.deptSkill.department.addTop'),
    addChild: $t('page.deptSkill.department.addChild'),
    edit: $t('common.edit')
  };
  return titles[props.operateType];
});

type Model = Pick<Api.DeptSkill.DepartmentOperateParams, 'deptName' | 'parentId' | 'sort' | 'status' | 'remark'>;

const model = ref<Model>(createDefaultModel());

/** 部门树选择为单选，把组件的多选模型收敛为单值 */
const parentIdModel = computed<number | number[] | null>({
  get: () => model.value.parentId,
  set: val => {
    model.value.parentId = Array.isArray(val) ? (val[0] ?? 0) : (val ?? 0);
  }
});

function createDefaultModel(): Model {
  return {
    deptName: '',
    parentId: 0,
    sort: 1,
    status: '1',
    remark: ''
  };
}

const rules: Record<keyof Model, App.Global.FormRule[]> = {
  deptName: [defaultRequiredRule],
  parentId: [defaultRequiredRule],
  sort: [],
  status: [defaultRequiredRule],
  remark: []
};

/** 上级部门树选项（仅启用部门） */
const deptOptions = ref<Api.DeptSkill.DeptTreeOption[]>([]);

/** 编辑时禁选自身及其全部下级（对应后端 E3006） */
const disabledParentIds = computed<number[]>(() => {
  if (props.operateType !== 'edit' || !props.rowData) return [];

  return collectSelfAndDescendantIds(deptOptions.value, props.rowData.id);
});

function collectSelfAndDescendantIds(nodes: Api.DeptSkill.DeptTreeOption[], id: number): number[] {
  const result: number[] = [];

  function walk(list: Api.DeptSkill.DeptTreeOption[], inTarget: boolean) {
    list.forEach(node => {
      const hit = inTarget || node.value === id;
      if (hit) result.push(node.value);
      if (node.children?.length) walk(node.children, hit);
    });
  }

  walk(nodes, false);
  return result;
}

async function getDeptOptions() {
  const { data, error } = await fetchSkillDepartmentTree(null, '1');

  if (!error) {
    deptOptions.value = toTreeOptions(data);
  }
}

function toTreeOptions(nodes: Api.DeptSkill.DepartmentTreeNode[]): Api.DeptSkill.DeptTreeOption[] {
  return nodes.map(node => ({
    label: node.deptName,
    value: node.id,
    children: node.children?.length ? toTreeOptions(node.children) : undefined
  }));
}

function handleInitModel() {
  model.value = createDefaultModel();

  if (props.operateType === 'edit' && props.rowData) {
    Object.assign(model.value, {
      deptName: props.rowData.deptName,
      parentId: props.rowData.parentId,
      sort: props.rowData.sort,
      status: props.rowData.status,
      remark: props.rowData.remark
    });
  }

  if (props.operateType === 'addChild' && props.rowData) {
    model.value.parentId = props.rowData.id;
  }
}

function closeModal() {
  visible.value = false;
}

async function handleSubmit() {
  await validate();

  const { error } =
    props.operateType === 'edit'
      ? await fetchUpdateSkillDepartment({ id: props.rowData!.id, ...model.value })
      : await fetchAddSkillDepartment(model.value);

  if (!error) {
    window.$message?.success($t(props.operateType === 'edit' ? 'common.updateSuccess' : 'common.addSuccess'));
    closeModal();
    emit('submitted');
  }
}

watch(visible, () => {
  if (visible.value) {
    handleInitModel();
    restoreValidation();
    getDeptOptions();
  }
});
</script>

<template>
  <NModal v-model:show="visible" preset="card" :title="title" class="w-520px">
    <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" :label-width="90">
      <!-- 新增顶级部门时上级固定为 0，不需要选择 -->
      <NFormItem v-if="props.operateType !== 'add'" :label="$t('page.deptSkill.department.parentDept')" path="parentId">
        <DeptTreeSelect v-model:value="parentIdModel" :options="deptOptions" :disabled-ids="disabledParentIds" />
      </NFormItem>
      <NFormItem :label="$t('page.deptSkill.department.deptName')" path="deptName">
        <NInput v-model:value="model.deptName" :placeholder="$t('page.deptSkill.department.deptNamePlaceholder')" />
      </NFormItem>
      <NFormItem :label="$t('page.deptSkill.common.sort')" path="sort">
        <NInputNumber v-model:value="model.sort" class="w-full" :min="1" :precision="0" />
      </NFormItem>
      <NFormItem :label="$t('page.deptSkill.common.status')" path="status">
        <NRadioGroup v-model:value="model.status">
          <NRadio v-for="item in skillStatusOptions" :key="item.value" :value="item.value" :label="$t(item.label)" />
        </NRadioGroup>
      </NFormItem>
      <NFormItem :label="$t('page.deptSkill.common.remark')" path="remark">
        <NInput v-model:value="model.remark" type="textarea" :rows="2" />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end" :size="16">
        <NButton @click="closeModal">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
