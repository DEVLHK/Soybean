<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { fetchGetBugAssignFilterOptions, fetchGetBugDashboardList } from '@/service/api';
import { AS_OF, DEFAULT_PROJECT_ID } from './constants';
import {
  agingBuckets,
  buildTrend,
  filterBugs,
  moduleBars,
  ownerRank,
  severityParts,
  statusParts,
  summarizeKpis
} from './utils';
import { td } from './i18n';
import AgingChart from './modules/aging-chart.vue';
import BugList from './modules/bug-list.vue';
import DailyNetChart from './modules/daily-net-chart.vue';
import DistributionCharts from './modules/distribution-charts.vue';
import FilterBar from './modules/filter-bar.vue';
import KpiCards from './modules/kpi-cards.vue';
import OwnerRank from './modules/owner-rank.vue';
import TrendChart from './modules/trend-chart.vue';
import type { Bug, DashboardFilters, ListView, SortKey } from './types';

defineOptions({
  name: 'ProjectManageBugDashboard'
});

const loading = ref(false);
const bugs = ref<Bug[]>([]);
const memberOptions = ref<{ label: string; value: string }[]>([]);
const filters = ref<DashboardFilters>({
  projectIds: [DEFAULT_PROJECT_ID],
  module: 'all',
  severity: 'all',
  assignee: 'all',
  dateKey: 'all'
});
const listView = ref<ListView>('overdue');
const sortKey = ref<SortKey>('age');

const filtered = computed(() => filterBugs(bugs.value, filters.value, AS_OF));
const kpi = computed(() => summarizeKpis(filtered.value, AS_OF));
const trend = computed(() => buildTrend(filtered.value, filters.value.dateKey, AS_OF));
const sevParts = computed(() => severityParts(filtered.value));
const staParts = computed(() => statusParts(filtered.value));
const modParts = computed(() => moduleBars(filtered.value));
const rankRows = computed(() => ownerRank(filtered.value, AS_OF));
const aging = computed(() => agingBuckets(filtered.value));

async function loadFilterOptions() {
  // 示例数据模式下不打现网，避免控制台报错；接入后会复用缺陷批量指派的成员下拉
  if (import.meta.env.VITE_BUG_DASHBOARD_USE_MOCK !== 'N') return;
  const { data, error } = await fetchGetBugAssignFilterOptions();
  if (!error && data?.members) {
    memberOptions.value = data.members;
  }
}

async function loadBugs() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetBugDashboardList({
      projectIds: filters.value.projectIds.join(',')
    });
    if (!error && data) bugs.value = data;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadFilterOptions();
  loadBugs();
});
</script>

<template>
  <div class="h-full min-h-500px flex-col-stretch gap-16px overflow-y-auto overflow-x-hidden">
    <FilterBar v-model:filters="filters" :member-options="memberOptions" />

    <NSpin :show="loading">
      <div class="flex flex-col gap-16px">
        <NCard :title="td('overview', '总览')" :bordered="false" class="card-wrapper">
          <p class="mb-16px text-13px text-gray-500 dark:text-gray-400">
            {{
              td(
                'overviewHint',
                '按当前筛选看激活、超期和修复效率。SLA 为 S1 超过 1 天、S2 超过 3 天、S3 超过 5 天、S4 超过 10 天即视为超期。'
              )
            }}
          </p>
          <KpiCards :kpi="kpi" />
        </NCard>

        <NCard :title="td('trend', '新增与修复趋势')" :bordered="false" class="card-wrapper">
          <p class="mb-12px text-13px text-gray-500 dark:text-gray-400">
            {{ td('trendCaption', '开口变大=修复跟不上，开口收窄=正在收敛。') }}
          </p>
          <TrendChart :trend="trend" />
          <h3 class="mb-8px mt-16px text-16px font-medium">{{ td('dailyNet', '每日净增') }}</h3>
          <DailyNetChart :trend="trend" />
        </NCard>

        <NCard :title="td('distribution', '分布')" :bordered="false" class="card-wrapper">
          <DistributionCharts :severity="sevParts" :status="staParts" :modules="modParts" />
        </NCard>

        <NCard :title="td('owners', '责任人排行')" :bordered="false" class="card-wrapper">
          <p class="mb-12px text-13px text-gray-500 dark:text-gray-400">
            {{
              td(
                'ownersCaption',
                '按超期数量排列，超期最多的人排在第一位。激活缺陷归厂商开发，已解决待验证的归银行测试。'
              )
            }}
          </p>
          <OwnerRank :rows="rankRows" />
        </NCard>

        <NCard :title="td('aging', '账龄分布')" :bordered="false" class="card-wrapper">
          <p class="mb-12px text-13px text-gray-500 dark:text-gray-400">
            {{ td('agingCaption', '仅统计当前激活的缺陷，按本轮激活天数分桶，并按严重程度叠加。') }}
          </p>
          <AgingChart :buckets="aging" />
        </NCard>

        <NCard :title="td('list', '超期与高危清单')" :bordered="false" class="card-wrapper">
          <p class="mb-12px text-13px text-gray-500 dark:text-gray-400">
            {{ td('listCaption', '超期账龄用红色标出。点击催办可复制一段可直接发给责任人的中文提醒。') }}
          </p>
          <BugList v-model:list-view="listView" v-model:sort-key="sortKey" :bugs="filtered" />
        </NCard>

        <NCard :title="td('connect', '接入真实数据')" :bordered="false" class="card-wrapper">
          <NSteps vertical :current="3" status="process">
            <NStep
              :title="td('connectStep1Title', '由本系统后端取数')"
              :description="
                td(
                  'connectStep1',
                  '前端只调用已有 request 实例的 /projectManage/bugDashboard/getBugList，由后端向禅道取数。不要在浏览器里直连禅道 REST，也不要新建独立请求实例。'
                )
              "
            />
            <NStep
              :title="td('connectStep2Title', '替换本页示例数据')"
              :description="
                td(
                  'connectStep2',
                  '将 VITE_BUG_DASHBOARD_USE_MOCK 设为 N，用后端快照替换 mock。本页只做展示和生成催办文案，不要调用指派、审阅等写接口。'
                )
              "
            />
            <NStep
              :title="td('connectStep3Title', '定时刷新')"
              :description="
                td(
                  'connectStep3',
                  '建议每个工作日更新一次，用顶部筛选看项目、模块、严重程度、责任人和日期范围，直接用于站会跟进。'
                )
              "
            />
          </NSteps>
        </NCard>
      </div>
    </NSpin>
  </div>
</template>
