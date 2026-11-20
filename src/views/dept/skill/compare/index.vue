<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { fetchSkillFilterOptions, fetchDeptCompare } from '@/service/api';
import CompareBarChart from './modules/compare-bar-chart.vue';
import CompareFilter from './modules/compare-filter.vue';
import CompareSummaryTable from './modules/compare-summary-table.vue';

defineOptions({
  name: 'DeptSkillCompare'
});

// ==================== 筛选 ====================

const departments = ref<Api.DeptSkill.DeptTreeOption[]>([]);
const positions = ref<Api.DeptSkill.LabelValue<string>[]>([]);

async function getFilterOptions() {
  const { data, error } = await fetchSkillFilterOptions();

  if (!error) {
    departments.value = data.departments;
    positions.value = data.positions;
  }
}

const deptIds = ref<number[]>([]);
const positionFilter = ref<string[]>([]);

/** 不选部门时由后端对比所有顶级部门（含下级） */
const appliedFilter = computed<Api.DeptSkill.DashboardFilter>(() => ({
  deptIds: deptIds.value.length ? deptIds.value.join(',') : null,
  positions: positionFilter.value.length ? positionFilter.value.join(',') : null
}));

// ==================== 对比数据 ====================

const compare = ref<Api.DeptSkill.DeptCompare | null>(null);

async function loadCompare(filter: Api.DeptSkill.DashboardFilter) {
  const { data, error } = await fetchDeptCompare(filter);

  if (!error) {
    compare.value = data;
  }
}

watch(appliedFilter, filter => {
  loadCompare(filter);
});

// init
onMounted(() => {
  getFilterOptions();
  loadCompare(appliedFilter.value);
});
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <CompareFilter
      v-model:dept-ids="deptIds"
      v-model:selected-positions="positionFilter"
      :departments="departments"
      :positions="positions"
    />
    <NCard :title="$t('route.dept_skill_compare')" :bordered="false" size="small" class="card-wrapper">
      <CompareBarChart :compare="compare" />
    </NCard>
    <NCard :title="$t('page.deptSkill.compare.summary')" :bordered="false" size="small" class="card-wrapper">
      <CompareSummaryTable :compare="compare" />
    </NCard>
  </div>
</template>

<style scoped></style>
