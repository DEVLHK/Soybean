<script setup lang="ts">
import { computed } from 'vue';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import DeptTreeSelect from '../../components/dept-tree-select.vue';

defineOptions({
  name: 'DashboardFilter'
});

interface Props {
  departments: Api.DeptSkill.DeptTreeOption[];
  positions: Api.DeptSkill.LabelValue<string>[];
  exporting: boolean;
}

const props = defineProps<Props>();

const deptIds = defineModel<number[]>('deptIds', { default: () => [] });
const selectedPositions = defineModel<string[]>('selectedPositions', { default: () => [] });

const emit = defineEmits<{
  (e: 'export'): void;
}>();

const { hasAuth } = useAuth();

/** 部门树多选模型（组件值为联合类型，这里收敛为数组） */
const deptIdsModel = computed<number | number[] | null>({
  get: () => (deptIds.value.length ? deptIds.value : null),
  set: val => {
    deptIds.value = Array.isArray(val) ? [...val] : val ? [val] : [];
  }
});

const positionOptions = computed<CommonType.Option<string>[]>(() =>
  props.positions.map(item => ({ label: item.label, value: item.value }))
);
</script>

<template>
  <NCard :bordered="false" size="small" class="card-wrapper">
    <div class="flex flex-wrap items-center gap-12px">
      <span>{{ $t('page.deptSkill.common.dept') }}</span>
      <DeptTreeSelect v-model:value="deptIdsModel" :options="props.departments" multiple class="w-360px max-w-full" />
      <span>{{ $t('page.deptSkill.common.position') }}</span>
      <NSelect
        v-model:value="selectedPositions"
        multiple
        clearable
        :options="positionOptions"
        :placeholder="$t('page.deptSkill.common.positionPlaceholder')"
        class="w-280px max-w-full"
      />
      <NButton
        v-if="hasAuth('B_SKILL_DASHBOARD::BTN_EXPORT')"
        type="primary"
        ghost
        :loading="props.exporting"
        @click="emit('export')"
      >
        <template #icon>
          <icon-ic-round-download class="text-icon" />
        </template>
        {{ $t('page.deptSkill.dashboard.export') }}
      </NButton>
    </div>
  </NCard>
</template>

<style scoped></style>
