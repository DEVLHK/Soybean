<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { skillStatusOptions } from '@/constants/business';
import { fetchAddSkillCategory, fetchUpdateSkillCategory } from '@/service/api';
import { $t } from '@/locales';
import { useNaiveForm, useFormRules } from '@/hooks/common/form';

defineOptions({
  name: 'SkillCategoryOperateDrawer'
});

interface Props {
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.DeptSkill.SkillCategory | null;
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
  const titles: Record<NaiveUI.TableOperateType, string> = {
    add: $t('page.deptSkill.library.addCategory'),
    edit: $t('page.deptSkill.library.editCategory')
  };
  return titles[props.operateType];
});

type Model = Pick<Api.DeptSkill.SkillCategoryOperateParams, 'categoryName' | 'sort' | 'status'>;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    categoryName: '',
    sort: 1,
    status: '1'
  };
}

const rules: Record<keyof Model, App.Global.FormRule[]> = {
  categoryName: [defaultRequiredRule],
  sort: [],
  status: [defaultRequiredRule]
};

function handleInitModel() {
  model.value = createDefaultModel();

  if (props.operateType === 'edit' && props.rowData) {
    Object.assign(model.value, {
      categoryName: props.rowData.categoryName,
      sort: props.rowData.sort,
      status: props.rowData.status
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
      ? await fetchUpdateSkillCategory({ id: props.rowData!.id, ...model.value })
      : await fetchAddSkillCategory(model.value);

  if (!error) {
    window.$message?.success($t(props.operateType === 'edit' ? 'common.updateSuccess' : 'common.addSuccess'));
    closeDrawer();
    emit('submitted');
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
  <NDrawer v-model:show="visible" display-directive="show" :width="360">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" :label-width="80">
        <NFormItem :label="$t('page.deptSkill.library.categoryName')" path="categoryName">
          <NInput v-model:value="model.categoryName" :maxlength="50" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.sort')" path="sort">
          <NInputNumber v-model:value="model.sort" class="w-full" :min="1" :precision="0" />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.status')" path="status">
          <NRadioGroup v-model:value="model.status">
            <NRadio v-for="item in skillStatusOptions" :key="item.value" :value="item.value" :label="$t(item.label)" />
          </NRadioGroup>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace :size="16">
          <NButton @click="closeDrawer">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped></style>
