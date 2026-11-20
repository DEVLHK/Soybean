<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { skillStatusOptions } from '@/constants/business';
import { fetchAddSkillEmployee, fetchUpdateSkillEmployee, fetchDeleteSkillEmployee } from '@/service/api';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import { useNaiveForm, useFormRules } from '@/hooks/common/form';
import DeptTreeSelect from '../../components/dept-tree-select.vue';

defineOptions({
  name: 'EmployeeOperateDrawer'
});

interface Props {
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.DeptSkill.EmployeeRecord | null;
  /** 部门树选项 */
  departments: Api.DeptSkill.DeptTreeOption[];
}

const props = defineProps<Props>();

interface Emits {
  (e: 'submitted'): void;
  (e: 'deleted', id: number): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const { formRef, validate, restoreValidation } = useNaiveForm();
const { defaultRequiredRule } = useFormRules();
const { hasAuth } = useAuth();

const title = computed(() => {
  const titles: Record<NaiveUI.TableOperateType, string> = {
    add: $t('page.deptSkill.maintain.addEmployee'),
    edit: $t('page.deptSkill.maintain.editEmployee')
  };
  return titles[props.operateType];
});

const isEdit = computed(() => props.operateType === 'edit');

type Model = Omit<Api.DeptSkill.EmployeeOperateParams, 'id'>;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    empNo: '',
    empName: '',
    deptId: null,
    position: '',
    hireDate: null,
    email: '',
    phone: '',
    status: '1',
    remark: ''
  };
}

const rules: Record<keyof Model, App.Global.FormRule[]> = {
  empNo: [defaultRequiredRule],
  empName: [defaultRequiredRule],
  deptId: [defaultRequiredRule],
  position: [],
  hireDate: [],
  email: [],
  phone: [],
  status: [defaultRequiredRule],
  remark: []
};

/** 部门树选择为单选，把组件的多选模型收敛为单值 */
const deptIdModel = computed<number | number[] | null>({
  get: () => model.value.deptId,
  set: val => {
    model.value.deptId = Array.isArray(val) ? (val[0] ?? null) : val;
  }
});

function handleInitModel() {
  model.value = createDefaultModel();

  if (props.operateType === 'edit' && props.rowData) {
    Object.assign(model.value, {
      empNo: props.rowData.empNo,
      empName: props.rowData.empName,
      deptId: props.rowData.deptId,
      position: props.rowData.position,
      // 出参为 "YYYY-MM-DD"，转毫秒时间戳回显
      hireDate: props.rowData.hireDate ? new Date(props.rowData.hireDate).getTime() : null,
      email: props.rowData.email,
      phone: props.rowData.phone,
      status: props.rowData.status,
      remark: props.rowData.remark
    });
  }
}

function closeDrawer() {
  visible.value = false;
}

async function handleSubmit() {
  await validate();

  const { error } =
    props.operateType === 'edit'
      ? await fetchUpdateSkillEmployee({ id: props.rowData!.id, ...model.value })
      : await fetchAddSkillEmployee(model.value);

  if (!error) {
    window.$message?.success($t(props.operateType === 'edit' ? 'common.updateSuccess' : 'common.addSuccess'));
    closeDrawer();
    emit('submitted');
  }
}

/** 删除员工（同时删除其全部技能评估） */
const deleting = ref(false);

async function handleDelete() {
  if (!props.rowData) return;

  deleting.value = true;
  const { error } = await fetchDeleteSkillEmployee(props.rowData.id);
  deleting.value = false;

  if (!error) {
    window.$message?.success($t('common.deleteSuccess'));
    closeDrawer();
    emit('deleted', props.rowData.id);
  }
}

watch(visible, () => {
  if (visible.value) {
    handleInitModel();
    restoreValidation();
  }
});
</script>

<template>
  <NDrawer v-model:show="visible" display-directive="show" :width="400">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" :label-width="80">
        <NFormItem :label="$t('page.deptSkill.common.empNo')" path="empNo">
          <NInput v-model:value="model.empNo" :maxlength="30" placeholder="DEMO1001" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.empName')" path="empName">
          <NInput v-model:value="model.empName" :maxlength="30" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.dept')" path="deptId">
          <DeptTreeSelect v-model:value="deptIdModel" :options="props.departments" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.position')" path="position">
          <NInput v-model:value="model.position" :maxlength="30" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.hireDate')" path="hireDate">
          <NDatePicker v-model:value="model.hireDate" type="date" class="w-full" clearable />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.email')" path="email">
          <NInput v-model:value="model.email" :maxlength="50" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.phone')" path="phone">
          <NInput v-model:value="model.phone" :maxlength="20" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.status')" path="status">
          <NRadioGroup v-model:value="model.status">
            <NRadio v-for="item in skillStatusOptions" :key="item.value" :value="item.value" :label="$t(item.label)" />
          </NRadioGroup>
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.remark')" path="remark">
          <NInput v-model:value="model.remark" type="textarea" :rows="2" :maxlength="200" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex w-full items-center justify-between">
          <NPopconfirm v-if="isEdit && hasAuth('B_SKILL_EMP::BTN_DELETE')" @positive-click="handleDelete">
            <template #trigger>
              <NButton type="error" ghost :loading="deleting">{{ $t('common.delete') }}</NButton>
            </template>
            {{ $t('page.deptSkill.maintain.deleteEmployeeTip') }}
          </NPopconfirm>
          <span v-else />
          <NSpace :size="16">
            <NButton @click="closeDrawer">{{ $t('common.cancel') }}</NButton>
            <NButton type="primary" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
          </NSpace>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped></style>
