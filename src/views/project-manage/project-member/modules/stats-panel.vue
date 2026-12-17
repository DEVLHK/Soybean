<script setup lang="ts">
/**
 * 统计页签（DESIGN §14 / UI-SPEC §12）：左侧统计表（NDataTable，自管理展开代替内建树——
 * 岗位行不缩进、自定义折叠箭头，见 PR 差异说明），右侧「人数占比」环形图。
 * 行不可点、不高亮、分组行与合计行不画灰色底色（D35）；切换项目重置展开/选中/模式（DESIGN 14.5）。
 */
import { computed, h, ref, watch } from 'vue';
import { NButton } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { $t } from '@/locales';
import { buildDonutSlices, buildStats } from '../shared/stats';
import type { DonutMode, StatsTableRow } from '../shared/stats';
import StatsDonut from './stats-donut.vue';

defineOptions({ name: 'ProjectMemberStatsPanel' });

interface Props {
  overview: Api.DeptProjectMember.Overview | null;
}

const props = defineProps<Props>();

// ---------- 状态（页签内记忆，切项目重置） ----------

const mode = ref<DonutMode>('group');
const collapsed = ref<Set<string>>(new Set());
const selectedKey = ref<string | null>(null);

watch(
  () => props.overview?.project.id,
  () => {
    collapsed.value = new Set();
    selectedKey.value = null;
    mode.value = 'group';
  }
);

// ---------- 统计表 ----------

const stats = computed(() =>
  props.overview ? buildStats(props.overview) : { rows: [] as StatsTableRow[], denominator: 0, empty: true }
);

/** 岗位行按展开态过滤（分组行收起时隐藏其岗位行） */
const visibleRows = computed(() =>
  stats.value.rows.filter(row => row.kind !== 'post' || (row.groupKey !== null && !collapsed.value.has(row.groupKey)))
);

function toggleGroup(key: string) {
  const next = new Set(collapsed.value);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  collapsed.value = next;
}

function expandAll() {
  collapsed.value = new Set();
}

function collapseAll() {
  collapsed.value = new Set(stats.value.rows.filter(row => row.kind === 'group').map(row => row.key));
}

/** 饼图块（按分组 / 按岗位，含 >6 分组合并与未挂岗位灰块） */
const slices = computed(() => (props.overview ? buildDonutSlices(props.overview, mode.value) : []));

function onSelectSlice(key: string) {
  selectedKey.value = selectedKey.value === key ? null : key;
  // 按岗位点击且所在分组已收起 → 自动展开（DESIGN 14.4）
  if (selectedKey.value) {
    const slice = slices.value.find(item => item.key === key);
    if (slice?.groupKey && collapsed.value.has(slice.groupKey)) {
      const next = new Set(collapsed.value);
      next.delete(slice.groupKey);
      collapsed.value = next;
    }
  }
}

const columns = computed<DataTableColumns<StatsTableRow>>(() => [
  {
    title: $t('page.projectManage.projectMember.stats.colName'),
    key: 'name',
    align: 'left',
    render: row => {
      if (row.kind === 'group') {
        return h('span', { class: 'stats-name-row' }, [
          h(
            'span',
            { class: 'stats-arrow op-60', onClick: () => toggleGroup(row.key) },
            collapsed.value.has(row.key) ? '▸' : '▾'
          ),
          h('span', { class: 'stats-group-name' }, row.name),
          h('span', { class: 'stats-tag op-60' }, row.tag)
        ]);
      }
      if (row.kind === 'unassigned') {
        return h('span', { class: 'stats-name-row' }, [
          h('span', { class: 'op-60' }, row.name),
          h('i', { class: 'stats-gray-dot' })
        ]);
      }
      if (row.kind === 'total') {
        return h('span', { class: 'stats-name-row' }, [
          h('span', { class: 'stats-group-name' }, row.name),
          h('span', { class: 'stats-tag op-60' }, row.tag)
        ]);
      }
      if (row.kind === 'invested') {
        return h('span', { class: 'op-60' }, row.name);
      }
      return row.name;
    }
  },
  {
    title: $t('page.projectManage.projectMember.stats.colHeadcount'),
    key: 'headcount',
    align: 'right',
    render: row => row.headcountText
  },
  {
    title: $t('page.projectManage.projectMember.stats.colAttached'),
    key: 'attached',
    align: 'right',
    render: row => row.attachedText
  },
  {
    title: $t('page.projectManage.projectMember.stats.colDelta'),
    key: 'delta',
    align: 'right',
    render: row => {
      if (row.over) {
        return h('span', { class: 'stats-over' }, row.deltaText);
      }
      return h('span', { class: 'op-60' }, row.deltaText);
    }
  },
  {
    title: $t('page.projectManage.projectMember.stats.colRatio'),
    key: 'ratio',
    align: 'right',
    render: row => row.ratioText
  },
  {
    title: $t('page.projectManage.projectMember.stats.colFte'),
    key: 'fte',
    align: 'right',
    render: row => row.fteText
  },
  { title: $t('page.projectManage.projectMember.stats.colAvg'), key: 'avg', align: 'right', render: row => row.avgText }
]);

function rowClassName(row: StatsTableRow): string {
  if (row.kind === 'total') return 'stats-row-total';
  if (row.kind === 'invested') return 'stats-row-invested';
  return '';
}

// ---------- 饼图 ----------

const title = computed(() =>
  $t('page.projectManage.projectMember.stats.tableTitle', { project: props.overview?.project.projectName ?? '' })
);
</script>

<template>
  <div class="stats-layout">
    <!-- 左：统计表 -->
    <NCard :bordered="false" size="small" class="card-wrapper" :content-style="{ padding: 0 }">
      <div class="stats-card-head">
        <span class="stats-card-title">{{ title }}</span>
        <div class="flex items-center gap-8px">
          <NButton text type="primary" size="tiny" @click="expandAll">
            {{ $t('page.projectManage.projectMember.stats.expandAll') }}
          </NButton>
          <NButton text type="primary" size="tiny" @click="collapseAll">
            {{ $t('page.projectManage.projectMember.stats.collapseAll') }}
          </NButton>
        </div>
      </div>
      <div v-if="!stats.empty" class="stats-table-box">
        <NDataTable
          :columns="columns"
          :data="visibleRows"
          :row-key="row => row.key"
          :row-class-name="rowClassName"
          size="small"
          :bordered="true"
          :single-line="false"
        />
        <div class="stats-note op-60">
          {{ $t('page.projectManage.projectMember.stats.note') }}
        </div>
      </div>
      <div v-else class="stats-empty op-60">
        {{ $t('page.projectManage.projectMember.stats.empty', { project: props.overview?.project.projectName ?? '' }) }}
      </div>
    </NCard>

    <!-- 右：人数占比 -->
    <NCard :bordered="false" size="small" class="card-wrapper" :content-style="{ padding: 0 }">
      <div class="stats-card-head stats-card-head-tall">
        <span class="stats-card-title">{{ $t('page.projectManage.projectMember.stats.donutTitle') }}</span>
        <div class="donut-switch">
          <span class="donut-switch-item" :class="{ 'donut-switch-active': mode === 'group' }" @click="mode = 'group'">
            {{ $t('page.projectManage.projectMember.stats.byGroup') }}
          </span>
          <span class="donut-switch-item" :class="{ 'donut-switch-active': mode === 'post' }" @click="mode = 'post'">
            {{ $t('page.projectManage.projectMember.stats.byPost') }}
          </span>
        </div>
      </div>
      <div class="p-12px">
        <StatsDonut
          v-if="stats.denominator > 0"
          :slices="slices"
          :total="stats.denominator"
          :selected="selectedKey"
          @select="onSelectSlice"
        />
        <div v-else class="donut-empty op-60">
          {{
            $t('page.projectManage.projectMember.stats.donutEmpty', {
              project: props.overview?.project.projectName ?? ''
            })
          }}
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.stats-layout {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(300px, 2fr);
  gap: 16px;
  align-items: start;
}
.stats-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  background: #f7f7f7;
  border-bottom: 1px solid rgba(20, 20, 20, 0.05);
}
.stats-card-head-tall {
  min-height: 56px;
}
html.dark .stats-card-head {
  background: #26262b;
  border-bottom-color: rgba(255, 255, 255, 0.05);
}
.stats-card-title {
  font-size: 13px;
  font-weight: 600;
}
.stats-table-box {
  border-radius: 0;
}
.stats-note {
  padding: 8px 12px;
  font-size: 12px;
  line-height: 16.6px;
  border-top: 1px solid rgba(20, 20, 20, 0.1);
}
html.dark .stats-note {
  border-top-color: rgba(255, 255, 255, 0.1);
}
.stats-empty {
  padding: 24px;
  font-size: 12px;
  text-align: center;
}
.stats-name-row {
  display: inline-flex;
  align-items: center;
}
.stats-arrow {
  width: 12px;
  margin-right: 6px;
  cursor: pointer;
  user-select: none;
}
.stats-group-name {
  font-weight: 600;
}
.stats-tag {
  margin-left: 6px;
  font-size: 12px;
}
.stats-gray-dot {
  width: 8px;
  height: 8px;
  margin-left: 6px;
  border-radius: 2px;
  background: #bfbfbf;
}
.stats-over {
  padding: 0 5px;
  font-size: 14px;
  font-weight: 600;
  color: #c21d2e;
  background: rgba(255, 38, 60, 0.09);
  border-radius: 4px;
}
html.dark .stats-over {
  color: #ff8189;
}

/* NDataTable 细节：等宽数字、无行高亮、合计行样式（D35） */
:deep(.n-data-table-td),
:deep(.n-data-table-th) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
:deep(.n-data-table-tr:hover .n-data-table-td) {
  background-color: transparent;
}
:deep(.stats-row-total .n-data-table-td) {
  font-weight: 600;
}
:deep(.stats-row-invested .n-data-table-td) {
  font-size: 12px;
}
html.dark :deep(.stats-row-invested .n-data-table-td) {
  color: rgba(255, 255, 255, 0.6);
}

/* 右卡：按分组 / 按岗位 */
.donut-switch {
  display: flex;
  gap: 16px;
}
.donut-switch-item {
  font-size: 13px;
  line-height: 18px;
  cursor: pointer;
  color: rgba(20, 20, 20, 0.4);
  user-select: none;
}
html.dark .donut-switch-item {
  color: rgba(255, 255, 255, 0.4);
}
.donut-switch-active {
  font-weight: 500;
  color: #1f2a44;
  text-decoration: underline;
}
html.dark .donut-switch-active {
  color: rgba(255, 255, 255, 0.88);
}
.donut-empty {
  padding: 20px;
  font-size: 12px;
  text-align: center;
}
</style>
