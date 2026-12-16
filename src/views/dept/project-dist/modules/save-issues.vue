<script setup lang="ts">
/** 保存拦截提示区：列出合计不等于 100% 的人员，点击姓名定位并滚动到对应行 */
import { $t } from '@/locales';
import { useDeptProjectDistStore } from '@/store/modules/dept-project-dist';

defineOptions({ name: 'SaveIssues' });

const store = useDeptProjectDistStore();

function formatTotal(totalBp: number) {
  const percent = totalBp / 100;
  return `${Number.isInteger(percent) ? percent : Number(percent.toFixed(2))}%`;
}

function locate(employeeId: number) {
  store.locateEmployee(employeeId);
}

function dismiss() {
  store.clearLocated();
  store.saveIssues = [];
}
</script>

<template>
  <NAlert
    v-if="store.saveIssues.length"
    type="error"
    class="card-wrapper"
    :title="$t('page.deptProjectDist.saveBlockedTitle')"
  >
    <div class="mb-6px">
      {{ $t('page.deptProjectDist.saveBlockedBody', { n: store.saveIssues.length }) }}
    </div>
    <div class="flex flex-wrap gap-8px">
      <NButton
        v-for="issue in store.saveIssues"
        :key="issue.employeeId"
        size="tiny"
        type="error"
        ghost
        @click="locate(issue.employeeId)"
      >
        {{ issue.empName }}（{{ formatTotal(issue.totalBp) }}）
      </NButton>
    </div>
    <div class="mt-6px text-12px op-60">{{ $t('page.deptProjectDist.blockNote') }}</div>
    <div class="mt-6px">
      <NButton size="tiny" quaternary @click="dismiss">{{ $t('common.close') }}</NButton>
    </div>
  </NAlert>
</template>
