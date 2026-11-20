<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { skillStatusOptions } from '@/constants/business';
import { fetchSkillCategoryList, fetchAddSkill, fetchUpdateSkill } from '@/service/api';
import { $t } from '@/locales';
import { useNaiveForm, useFormRules } from '@/hooks/common/form';

defineOptions({
  name: 'SkillOperateDrawer'
});

interface Props {
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.DeptSkill.SkillRecord | null;
  /** 抽屉打开前预选的类别（从左侧类别列表新增技能时使用） */
  presetCategoryId?: number | null;
}

const props = withDefaults(defineProps<Props>(), {
  rowData: null,
  presetCategoryId: null
});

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
    add: $t('page.deptSkill.library.addSkill'),
    edit: $t('page.deptSkill.library.editSkill')
  };
  return titles[props.operateType];
});

type Model = Pick<Api.DeptSkill.SkillOperateParams, 'categoryId' | 'skillName' | 'description' | 'sort' | 'status'>;

const model = ref<Model>(createDefaultModel());

function createDefaultModel(): Model {
  return {
    categoryId: props.presetCategoryId ?? null,
    skillName: '',
    description: '',
    sort: 1,
    status: '1'
  };
}

const rules: Record<keyof Model, App.Global.FormRule[]> = {
  categoryId: [defaultRequiredRule],
  skillName: [defaultRequiredRule],
  description: [],
  sort: [],
  status: [defaultRequiredRule]
};

/** 启用类别选项 */
const categoryOptions = ref<CommonType.Option<number>[]>([]);

async function getCategoryOptions() {
  const { data, error } = await fetchSkillCategoryList('1');

  if (!error) {
    categoryOptions.value = data.map(item => ({ label: item.categoryName, value: item.id }));
  }
}

function handleInitModel() {
  model.value = createDefaultModel();

  if (props.operateType === 'edit' && props.rowData) {
    Object.assign(model.value, {
      categoryId: props.rowData.categoryId,
      skillName: props.rowData.skillName,
      description: props.rowData.description,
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
      ? await fetchUpdateSkill({ id: props.rowData!.id, ...model.value })
      : await fetchAddSkill(model.value);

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
    getCategoryOptions();
  }
});
</script>

<template>
  <NDrawer v-model:show="visible" display-directive="show" :width="400">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" :label-width="80">
        <NFormItem :label="$t('page.deptSkill.common.category')" path="categoryId">
          <NSelect
            v-model:value="model.categoryId"
            :options="categoryOptions"
            :placeholder="$t('page.deptSkill.common.categoryPlaceholder')"
          />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.skillName')" path="skillName">
          <NInput
            v-model:value="model.skillName"
            :placeholder="$t('page.deptSkill.common.skillNamePlaceholder')"
            :maxlength="50"
          />
        </NFormItem>
        <NFormItem :label="$t('page.deptSkill.common.description')" path="description">
          <NInput v-model:value="model.description" type="textarea" :rows="2" :maxlength="200" />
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
