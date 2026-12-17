<script setup lang="ts">
import { skillStatusRecord } from '@/constants/business';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import EmployeeAvatar from '@/components/custom/employee-avatar.vue';

defineOptions({
  name: 'EmployeeInfoCard'
});

interface Props {
  detail: Api.DeptSkill.EmployeeDetail;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'edit'): void;
}

const emit = defineEmits<Emits>();

const { hasAuth } = useAuth();
</script>

<template>
  <div class="flex items-center gap-16px">
    <!-- 88px 头像：有图时悬停出现「查看大图」遮罩（截图 02、03） -->
    <EmployeeAvatar
      :src="props.detail.avatarUrl"
      :name="props.detail.empName"
      :emp-no="props.detail.empNo"
      :size="88"
      previewable
      :hover-label="$t('page.deptSkill.maintain.avatar.viewLarge')"
    />
    <NDescriptions class="min-w-0 flex-1" :column="3" label-placement="left" size="small" bordered>
      <NDescriptionsItem :label="$t('page.deptSkill.common.empName')">
        <span class="font-bold">{{ props.detail.empName }}</span>
      </NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.deptSkill.common.empNo')">{{ props.detail.empNo }}</NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.deptSkill.common.dept')">
        {{ props.detail.deptPath || props.detail.deptName }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.deptSkill.common.position')">
        {{ props.detail.position || '-' }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.deptSkill.common.hireDate')">
        {{ props.detail.hireDate || '-' }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.deptSkill.common.status')">
        <NTag :type="props.detail.status === '1' ? 'success' : 'warning'" size="small">
          {{ $t(skillStatusRecord[props.detail.status]) }}
        </NTag>
      </NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.deptSkill.common.skillCount')">
        {{ props.detail.skillCount }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.deptSkill.common.avgLevel')">
        {{ props.detail.avgLevel ?? '-' }}
      </NDescriptionsItem>
      <NDescriptionsItem label="-">
        <NButton v-if="hasAuth('B_SKILL_EMP::BTN_EDIT')" size="small" type="primary" ghost @click="emit('edit')">
          <template #icon>
            <icon-ic-round-edit class="text-icon" />
          </template>
          {{ $t('common.edit') }}
        </NButton>
      </NDescriptionsItem>
    </NDescriptions>
  </div>
</template>

<style scoped></style>
