<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useLoading } from '@sa/hooks';
import { fetchSkillSetting, fetchUpdateSkillSetting } from '@/service/api';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';

defineOptions({
  name: 'DeptSkillSetting'
});

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();

const model = reactive<Api.DeptSkill.UpdateSkillSettingParams>({
  targetLevel: 4.0,
  expertLevel: 4,
  gapAlertMinExperts: 3,
  masteredLevel: 3
});

/** 最近修改人与时间（无记录时为 null） */
const lastModified = ref<Api.DeptSkill.SkillSetting | null>(null);

async function getSetting() {
  startLoading();
  const { data, error } = await fetchSkillSetting();
  endLoading();

  if (!error && data) {
    Object.assign(model, {
      targetLevel: data.targetLevel,
      expertLevel: data.expertLevel,
      gapAlertMinExperts: data.gapAlertMinExperts,
      masteredLevel: data.masteredLevel
    });
    lastModified.value = data;
  }
}

async function handleSubmit() {
  const { error } = await fetchUpdateSkillSetting({ ...model });

  if (!error) {
    window.$message?.success($t('common.updateSuccess'));
    getSetting();
  }
}

// init
onMounted(() => {
  getSetting();
});
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard :title="$t('page.deptSkill.setting.card')" :bordered="false" size="small" class="card-wrapper">
      <NSpin :show="loading">
        <NForm :model="model" label-placement="left" :label-width="120" class="w-420px lt-sm:w-full">
          <NFormItem :label="$t('page.deptSkill.setting.targetLevel')" path="targetLevel">
            <NInputNumber
              v-model:value="model.targetLevel"
              class="w-full"
              :min="1"
              :max="5"
              :step="0.1"
              :precision="1"
            />
          </NFormItem>
          <NFormItem :label="$t('page.deptSkill.setting.expertLevel')" path="expertLevel">
            <NInputNumber v-model:value="model.expertLevel" class="w-full" :min="1" :max="5" :precision="0" />
          </NFormItem>
          <NFormItem :label="$t('page.deptSkill.setting.masteredLevel')" path="masteredLevel">
            <NInputNumber v-model:value="model.masteredLevel" class="w-full" :min="1" :max="5" :precision="0" />
          </NFormItem>
          <NFormItem :label="$t('page.deptSkill.setting.gapAlertMinExperts')" path="gapAlertMinExperts">
            <NInputNumber v-model:value="model.gapAlertMinExperts" class="w-full" :min="0" :max="999" :precision="0" />
          </NFormItem>
          <NFormItem :label="$t('page.deptSkill.setting.updateBy')" path="updateBy">
            <span>{{ lastModified?.updateBy || '-' }}</span>
          </NFormItem>
          <NFormItem :label="$t('page.deptSkill.setting.updateTime')" path="updateTime">
            <span>{{ lastModified?.updateTime || '-' }}</span>
          </NFormItem>
        </NForm>
        <NSpace v-if="hasAuth('B_SKILL_SETTING::BTN_SAVE')">
          <NButton type="primary" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped></style>
