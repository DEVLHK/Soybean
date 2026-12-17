<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import { useRouter } from 'vue-router';
import {
  fetchSkillFilterOptions,
  fetchDashboardKpi,
  fetchSkillHeatmap,
  fetchSkillRadar,
  fetchTopSkills,
  fetchCategoryDistribution,
  fetchSkillGaps,
  fetchExportSkillMatrix
} from '@/service/api';
import { $t } from '@/locales';
import CategoryDonut from './modules/category-donut.vue';
import DashboardFilter from './modules/dashboard-filter.vue';
import KpiCards from './modules/kpi-cards.vue';
import SkillGapList from './modules/skill-gap-list.vue';
import SkillHeatmap from './modules/skill-heatmap.vue';
import SkillRadar from './modules/skill-radar.vue';
import TopSkillsBar from './modules/top-skills-bar.vue';

defineOptions({
  name: 'DeptSkillDashboard'
});

const router = useRouter();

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

/** 部门多选包含其下级部门（由后端处理），多值逗号拼接 */
const appliedFilter = computed<Api.DeptSkill.DashboardFilter>(() => ({
  deptIds: deptIds.value.length ? deptIds.value.join(',') : null,
  positions: positionFilter.value.length ? positionFilter.value.join(',') : null
}));

// ==================== 看板数据 ====================

const kpi = ref<Api.DeptSkill.DashboardKpi | null>(null);
const heatmap = ref<Api.DeptSkill.SkillHeatmap | null>(null);
const radarItems = ref<Api.DeptSkill.SkillRadarItem[]>([]);
const topSkills = ref<Api.DeptSkill.TopSkillItem[]>([]);
const distribution = ref<Api.DeptSkill.CategoryDistributionItem[]>([]);
const gaps = ref<Api.DeptSkill.SkillGapItem[]>([]);

const heatmapLoading = ref(false);

async function loadDashboard(filter: Api.DeptSkill.DashboardFilter) {
  heatmapLoading.value = true;

  const [kpiRes, heatmapRes, radarRes, topRes, distributionRes, gapsRes] = await Promise.all([
    fetchDashboardKpi(filter),
    fetchSkillHeatmap(filter),
    fetchSkillRadar(filter),
    fetchTopSkills(filter),
    fetchCategoryDistribution(filter),
    fetchSkillGaps(filter)
  ]);

  if (!kpiRes.error) kpi.value = kpiRes.data;
  if (!heatmapRes.error) heatmap.value = heatmapRes.data;
  heatmapLoading.value = false;
  if (!radarRes.error) radarItems.value = radarRes.data;
  if (!topRes.error) topSkills.value = topRes.data;
  if (!distributionRes.error) distribution.value = distributionRes.data;
  if (!gapsRes.error) gaps.value = gapsRes.data;
}

watch(appliedFilter, filter => {
  loadDashboard(filter);
});

function handleHeatmapClick(employeeId: number) {
  router.push({ name: 'dept_skill_maintain', query: { employeeId: `${employeeId}` } });
}

// ---------- 热力图卡片全屏（浏览器 Fullscreen API，仅热力图卡片进入全屏） ----------

const heatCardRef = ref<{ $el: HTMLElement } | null>(null);
const heatFullscreen = ref(false);
/** 全屏时卡片内容区拉伸铺满，热力图滚动容器随之填满视口 */
const heatFullscreenContentStyle: CSSProperties = { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' };

function onHeatFullscreenChange() {
  heatFullscreen.value = Boolean(document.fullscreenElement);
}

async function toggleHeatFullscreen() {
  const el = heatCardRef.value?.$el;
  if (!el) return;
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await el.requestFullscreen();
    }
  } catch {
    // 用户拒绝或环境不支持时静默
  }
}

// ==================== 导出 ====================

const exporting = ref(false);

function resolveFileName(disposition: string | undefined): string | null {
  if (!disposition) return null;
  const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i);
  return match?.[1] ? decodeURIComponent(match[1].replaceAll('"', '')) : null;
}

async function handleExport() {
  exporting.value = true;
  const { data, error, response } = await fetchExportSkillMatrix(appliedFilter.value);
  exporting.value = false;

  if (error || !data) return;

  // 出错时后端仍返回 JSON 信封（application/json Blob），解析并提示
  if (data.type.includes('json')) {
    try {
      const envelope = JSON.parse(await data.text()) as { msg?: string };
      if (envelope.msg) {
        window.$message?.error(envelope.msg);
      }
    } catch {
      window.$message?.error($t('common.error'));
    }
    return;
  }

  const fileName =
    resolveFileName(response?.headers?.['content-disposition']) ||
    `skill-matrix-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}.csv`;

  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);

  window.$message?.success($t('page.deptSkill.dashboard.exportSuccess'));
}

// init
onMounted(() => {
  getFilterOptions();
  loadDashboard(appliedFilter.value);
  document.addEventListener('fullscreenchange', onHeatFullscreenChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onHeatFullscreenChange);
});
</script>

<template>
  <div class="h-full min-h-500px flex-col-stretch gap-16px overflow-y-auto overflow-x-hidden">
    <DashboardFilter
      v-model:dept-ids="deptIds"
      v-model:selected-positions="positionFilter"
      :departments="departments"
      :positions="positions"
      :exporting="exporting"
      @export="handleExport"
    />
    <KpiCards :kpi="kpi" />
    <NCard
      ref="heatCardRef"
      :title="$t('page.deptSkill.dashboard.heatmap')"
      :bordered="false"
      size="small"
      class="card-wrapper heat-card"
      :class="{ 'heat-card-fullscreen': heatFullscreen }"
      :content-style="heatFullscreen ? heatFullscreenContentStyle : undefined"
    >
      <template #header-extra>
        <div class="flex items-center gap-12px">
          <span class="text-12px op-40">{{ $t('page.deptSkill.dashboard.heatmapTip') }}</span>
          <ButtonIcon
            :tooltip-content="heatFullscreen ? $t('icon.fullscreenExit') : $t('icon.fullscreen')"
            @click="toggleHeatFullscreen"
          >
            <icon-gridicons-fullscreen-exit v-if="heatFullscreen" />
            <icon-gridicons-fullscreen v-else />
          </ButtonIcon>
        </div>
      </template>
      <SkillHeatmap
        :heatmap="heatmap"
        :loading="heatmapLoading"
        :fullscreen="heatFullscreen"
        @click-employee="handleHeatmapClick"
      />
    </NCard>
    <NGrid cols="1 l:2" responsive="screen" :x-gap="16" :y-gap="16">
      <NGridItem>
        <NCard :title="$t('page.deptSkill.dashboard.radar')" :bordered="false" size="small" class="card-wrapper">
          <SkillRadar :items="radarItems" />
        </NCard>
      </NGridItem>
      <NGridItem>
        <NCard :title="$t('page.deptSkill.dashboard.topSkills')" :bordered="false" size="small" class="card-wrapper">
          <TopSkillsBar :items="topSkills" />
        </NCard>
      </NGridItem>
      <NGridItem>
        <NCard :title="$t('page.deptSkill.dashboard.distribution')" :bordered="false" size="small" class="card-wrapper">
          <CategoryDonut :items="distribution" />
        </NCard>
      </NGridItem>
      <NGridItem>
        <NCard :title="$t('page.deptSkill.dashboard.gaps')" :bordered="false" size="small" class="card-wrapper">
          <SkillGapList :items="gaps" />
        </NCard>
      </NGridItem>
    </NGrid>
  </div>
</template>

<style scoped>
/* 全屏时卡片纵向铺满视口，content 区经 content-style 拉伸 */
.heat-card-fullscreen {
  display: flex;
  flex-direction: column;
}
</style>
