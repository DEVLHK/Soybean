<script setup lang="ts">
/**
 * 技能熟练度热力图：原生 table 自绘（PROMPT-heatmap-fix D1：不用 ECharts heatmap）。
 * 靛蓝 6 档色阶亮暗两套（shared/heatmap-colors.ts）；技能表头在顶部、姓名列在左侧均 sticky；
 * 行 hover 整行高亮；点击整行（含姓名格）跳人员技能维护；格子气泡跟随鼠标右下方 12px。
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { $t } from '@/locales';
import { useThemeStore } from '@/store/modules/theme';
import EmployeeAvatar from '@/components/custom/employee-avatar.vue';
import { getHeatBg, getHeatText, heatScale } from '../shared/heatmap-colors';

defineOptions({
  name: 'SkillHeatmap'
});

interface Props {
  heatmap: Api.DeptSkill.SkillHeatmap | null;
  loading: boolean;
  /** 卡片处于浏览器全屏：滚动容器改为填满剩余高度 */
  fullscreen?: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'clickEmployee', employeeId: number): void;
}>();

const themeStore = useThemeStore();
const scale = computed(() => heatScale(themeStore.darkMode));

const rows = computed(() => props.heatmap?.rows ?? []);
const skills = computed(() => props.heatmap?.skills ?? []);

/** 技能分类组头：连续同类别技能合并列（后端已按类别排序，同类相邻） */
const categoryGroups = computed(() => {
  const groups: { name: string; count: number }[] = [];
  for (const skill of skills.value) {
    const last = groups[groups.length - 1];
    if (last && last.name === skill.categoryName) {
      last.count += 1;
    } else {
      groups.push({ name: skill.categoryName, count: 1 });
    }
  }
  return groups;
});

/** 分类起始列下标（组头/表头加分隔线用；首组不加） */
const catStartIdx = computed(() => {
  const set = new Set<number>();
  let idx = 0;
  for (const group of categoryGroups.value) {
    set.add(idx);
    idx += group.count;
  }
  return set;
});

// ---------- 分类分隔竖线（从列名到内容连续） ----------
// border-spacing 2px 会让逐格边框变成按行断开的虚线段，
// 所以内容区用跨行 overlay（量出各分类起始列的 x），表头两行用 box-shadow 画在列间隙，两者对齐。

const scrollRef = ref<HTMLElement | null>(null);
const wrapRef = ref<HTMLElement | null>(null);
const sepXs = ref<number[]>([]);

let resizeObserver: ResizeObserver | null = null;

function measureSeparators() {
  const wrap = wrapRef.value;
  if (!wrap) return;
  const wrapLeft = wrap.getBoundingClientRect().left;
  sepXs.value = Array.from(wrap.querySelectorAll<HTMLElement>('.heat-head.heat-cat-start')).map(
    el => el.getBoundingClientRect().left - wrapLeft - 2
  );
}

watch(
  () => [props.heatmap?.skills, props.heatmap?.rows, wrapRef.value],
  async () => {
    await nextTick();
    if (wrapRef.value && !resizeObserver) {
      resizeObserver = new ResizeObserver(() => measureSeparators());
      resizeObserver.observe(wrapRef.value);
    }
    measureSeparators();
  },
  { deep: true }
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});

/** levels 的 key 是技能 id 字符串，未评估不出现，按 0 处理 */
function levelOf(row: Api.DeptSkill.HeatmapRow, skill: Api.DeptSkill.HeatmapSkill): number {
  return row.levels[`${skill.id}`] ?? 0;
}

function levelName(level: number): string {
  switch (level) {
    case 1:
      return $t('page.deptSkill.dashboard.level1');
    case 2:
      return $t('page.deptSkill.dashboard.level2');
    case 3:
      return $t('page.deptSkill.dashboard.level3');
    case 4:
      return $t('page.deptSkill.dashboard.level4');
    case 5:
      return $t('page.deptSkill.dashboard.level5');
    default:
      return $t('page.deptSkill.dashboard.unevaluated');
  }
}

// ---------- 悬停气泡（跟随鼠标，右下方 12px） ----------

interface HeatTip {
  x: number;
  y: number;
  text: string;
}

const tip = ref<HeatTip | null>(null);

function showTip(event: MouseEvent, row: Api.DeptSkill.HeatmapRow, skill: Api.DeptSkill.HeatmapSkill) {
  const level = levelOf(row, skill);
  tip.value = {
    x: event.clientX + 12,
    y: event.clientY + 12,
    text:
      level > 0
        ? $t('page.deptSkill.dashboard.heatmapTipLevel', {
            name: row.empName,
            skill: skill.skillName,
            level,
            levelName: levelName(level)
          })
        : $t('page.deptSkill.dashboard.heatmapTipNone', { name: row.empName, skill: skill.skillName })
  };
}

function hideTip() {
  tip.value = null;
}
</script>

<template>
  <div class="heat-root" :class="{ 'is-fullscreen': fullscreen }">
    <!-- 图例：卡片标题下方、表格上方，左对齐，仅说明不可点击 -->
    <div v-if="rows.length" class="heat-legend">
      <span v-for="lv in 5" :key="lv" class="heat-legend-item">
        <i class="heat-swatch" :style="{ background: getHeatBg(scale, lv) }" />
        <span class="op-60">{{ lv }} {{ levelName(lv) }}</span>
      </span>
      <span class="heat-legend-item">
        <i class="heat-swatch heat-swatch-none" />
        <span class="op-60">{{ $t('page.deptSkill.dashboard.unevaluated') }}</span>
      </span>
    </div>

    <!-- 行多时容器内纵向滚动、列多时横向滚动；表头与姓名列 sticky；分类分隔竖线 overlay -->
    <div v-if="rows.length" ref="scrollRef" class="heat-scroll" @mouseleave="hideTip">
      <div ref="wrapRef" class="heat-table-wrap">
        <table class="heat-table">
          <thead>
            <tr>
              <th rowspan="2" class="heat-corner">{{ $t('page.deptSkill.dashboard.heatmapEmployeeCol') }}</th>
              <th
                v-for="(group, gi) in categoryGroups"
                :key="gi"
                :colspan="group.count"
                class="heat-group"
                :class="{ 'heat-cat-start': gi > 0 }"
              >
                {{ group.name }}
              </th>
            </tr>
            <tr>
              <th
                v-for="(skill, si) in skills"
                :key="skill.id"
                class="heat-head"
                :class="{ 'heat-cat-start': si > 0 && catStartIdx.has(si) }"
                :title="skill.categoryName"
              >
                {{ skill.skillName }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in rows"
              :key="row.employeeId"
              class="heat-row"
              @click="emit('clickEmployee', row.employeeId)"
            >
              <td class="heat-name">
                <span class="flex items-center gap-8px">
                  <EmployeeAvatar :src="row.avatarUrl" :name="row.empName" :emp-no="row.empNo" :size="20" previewable />
                  <span>{{ row.empName }}</span>
                </span>
              </td>
              <td
                v-for="skill in skills"
                :key="skill.id"
                class="heat-cell"
                :style="{
                  background: getHeatBg(scale, levelOf(row, skill)),
                  color: getHeatText(scale, levelOf(row, skill))
                }"
                @mousemove="showTip($event, row, skill)"
                @mouseleave="hideTip"
              >
                {{ levelOf(row, skill) > 0 ? levelOf(row, skill) : '' }}
              </td>
            </tr>
          </tbody>
        </table>
        <!-- 分类分隔竖线：内容区（表头两行由 box-shadow 绘制），位置随列宽测量 -->
        <div v-for="(x, i) in sepXs" :key="i" class="heat-sep" :style="{ left: `${x}px` }" />
      </div>
    </div>
    <div v-else-if="loading" class="heat-state flex-center">
      <NSpin size="medium" />
    </div>
    <div v-else class="heat-state heat-empty op-40">{{ $t('page.deptSkill.dashboard.heatmapEmpty') }}</div>

    <!-- 悬停气泡：Teleport 到 body，避免被卡片裁剪 -->
    <Teleport to="body">
      <div v-if="tip" class="heat-tip" :style="{ left: `${tip.x}px`, top: `${tip.y}px` }">
        {{ tip.text }}
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.heat-root {
  display: flex;
  flex-direction: column;
}
/* 全屏：滚动容器填满卡片剩余高度（平时保持 max-height 500） */
.heat-root.is-fullscreen {
  height: 100%;
}
.heat-root.is-fullscreen .heat-scroll {
  flex: 1 1 0;
  max-height: none;
}
.heat-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  padding: 4px 0 10px;
}
.heat-legend-item {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
}
.heat-swatch {
  width: 10px;
  height: 10px;
  margin-right: 5px;
  border-radius: 3px;
}
.heat-swatch-none {
  background: #f3f5f9;
  border: 1px solid #e3e8f1;
}
html.dark .heat-swatch-none {
  background: #2b2b30;
}
.heat-scroll {
  max-height: 500px;
  overflow: auto;
}
.heat-table-wrap {
  position: relative;
}
/* 分类分隔竖线：表头两行画在列间隙（box-shadow），内容区用跨行 overlay，从列名到内容连续 */
.heat-cat-start {
  box-shadow: -2px 0 0 0 rgba(100, 108, 255, 0.5);
}
.heat-sep {
  position: absolute;
  top: 52px;
  bottom: 0;
  width: 2px;
  pointer-events: none;
  background: rgba(100, 108, 255, 0.5);
}
.heat-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 2px;
  font-size: 12px;
}
/* 两行表头固定高：组头行 0-26，技能名行 26-52，sticky top 对应偏移 */
.heat-group,
.heat-head,
.heat-corner {
  background: #fff;
}
.heat-group {
  position: sticky;
  top: 0;
  z-index: 2;
  height: 26px;
  padding: 0 6px;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 26px;
  color: #6b7690;
  text-align: center;
  white-space: nowrap;
}
.heat-head {
  position: sticky;
  top: 26px;
  z-index: 3;
  height: 26px;
  padding: 0 6px;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 26px;
  color: #6b7690;
  text-align: center;
  white-space: nowrap;
}
.heat-corner {
  position: sticky;
  top: 0;
  left: 0;
  z-index: 5;
  height: 52px;
  padding: 0 10px 0 4px;
  font-size: 11.5px;
  font-weight: 500;
  color: #6b7690;
  text-align: left;
  vertical-align: bottom;
  white-space: nowrap;
}
html.dark .heat-group,
html.dark .heat-head,
html.dark .heat-corner {
  color: rgba(255, 255, 255, 0.62);
  background: #1c1c1c;
}
.heat-row {
  cursor: pointer;
}
.heat-name {
  position: sticky;
  left: 0;
  z-index: 1;
  min-width: 140px;
  padding: 0 10px 0 4px;
  font-size: 13px;
  color: #1f2a44;
  text-align: left;
  white-space: nowrap;
  background: #fff;
}
html.dark .heat-name {
  color: rgba(255, 255, 255, 0.88);
  background: #1c1c1c;
}
.heat-cell {
  height: 28px;
  min-width: 34px;
  border-radius: 4px;
  font-size: 12px;
  text-align: center;
}
/* 行 hover：格子描主色 35% 边，姓名变主色加下划线（亮暗相同） */
.heat-row:hover .heat-cell {
  outline: 1px solid rgba(100, 108, 255, 0.35);
}
.heat-row:hover .heat-name {
  color: #646cff;
  text-decoration: underline;
}
.heat-state {
  min-height: 240px;
  padding: 24px;
}
.heat-empty {
  font-size: 13px;
  text-align: center;
}
.heat-tip {
  position: fixed;
  z-index: 4000;
  padding: 6px 9px;
  font-size: 12px;
  line-height: 1.4;
  color: #fff;
  pointer-events: none;
  white-space: nowrap;
  background: #1f2a44;
  border-radius: 6px;
}
</style>
