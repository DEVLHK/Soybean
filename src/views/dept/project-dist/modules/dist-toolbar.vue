<script setup lang="ts">
/**
 * 分布页筛选与工具栏：团队筛选（含下级）、成员搜索（即时过滤）、两个开关、
 * 填充/清空/向下填充/复制上一行/撤销/重做/导出/变更记录/放弃改动/保存；
 * 统计条与图例在工具行下方（网格上方）。
 */
import { computed, onMounted, ref } from 'vue';
import { fetchSkillFilterOptions } from '@/service/api';
import { $t } from '@/locales';
import { useDeptProjectDistStore } from '@/store/modules/dept-project-dist';
import { useAuth } from '@/hooks/business/auth';
import DeptTreeSelect from '@/views/dept/skill/components/dept-tree-select.vue';

defineOptions({ name: 'DistToolbar' });

interface Emits {
  (e: 'export'): void;
  (e: 'open-change-log'): void;
  (e: 'save'): void;
}

const emit = defineEmits<Emits>();

const store = useDeptProjectDistStore();
const { hasAuth } = useAuth();

const canEdit = computed(() => hasAuth('B_DEPT_DIST::BTN_EDIT'));
const canExport = computed(() => hasAuth('B_DEPT_DIST::BTN_EXPORT'));

const memberInput = ref<string | null>(null);

/** 团队树（复用技能画像的筛选选项接口，登录即可调用） */
const deptTree = ref<Api.DeptSkill.DeptTreeOption[]>([]);

onMounted(async () => {
  const { data, error } = await fetchSkillFilterOptions();
  if (!error && data) {
    deptTree.value = data.departments;
    store.deptTree = data.departments;
  }
});

/** 筛选在前端过滤（store 的 visibleEmployees computed），草稿不丢 */
function onTeamChange(value: number | number[] | null) {
  const val = Array.isArray(value) ? (value[0] ?? null) : value;
  store.deptId = val ?? null;
}

function onMemberSearch() {
  store.keyword = memberInput.value?.trim() || null;
}

/** 开关轨道底色（兼容亮/暗色主题） */
function switchRailStyle({ checked }: { checked: boolean }) {
  return {
    backgroundColor: checked ? '#18a058' : 'rgba(148, 163, 184, 0.55)'
  };
}

const fillValueText = ref('');

/** 项目过滤选项：排除归类与「待分配」 */
const projectOptions = computed(() =>
  store.projects.filter(p => p.projectType !== 2 && !p.isUnassigned).map(p => ({ label: p.projectName, value: p.id }))
);

function applyFill() {
  const parsed = parseFillValue(fillValueText.value);
  if (!parsed.ok) {
    window.$message?.error($t('page.deptProjectDist.invalidInput'));
    return;
  }
  store.applyToSelection(parsed.bp ?? 0);
}

/** 与单元格输入一致的解析（0.5 表示 50%） */
function parseFillValue(raw: string): { ok: true; bp: number | null } | { ok: false } {
  const text = raw.trim();
  if (!text) return { ok: false };
  const percent = text.endsWith('%');
  const numText = percent ? text.slice(0, -1).trim() : text;
  if (!/^\d+(\.\d{1,2})?$/.test(numText)) return { ok: false };
  const num = Number(numText);
  const value = percent ? num : num <= 1 ? num * 100 : num;
  if (value < 0 || value > 100) return { ok: false };
  return { ok: true, bp: Math.round(value * 100) };
}
</script>

<template>
  <NCard :bordered="false" size="small" class="card-wrapper">
    <NCollapse :default-expanded-names="['dist-filter']">
      <NCollapseItem :title="$t('common.search')" name="dist-filter">
        <!-- 筛选行 -->
        <div class="flex flex-wrap items-center gap-x-16px gap-y-8px">
          <div class="filter-field">
            <span class="filter-label">{{ $t('page.deptProjectDist.team') }}</span>
            <DeptTreeSelect
              v-model:value="store.deptId"
              :options="deptTree"
              size="small"
              style="width: 180px"
              :placeholder="$t('page.deptProjectDist.teamPlaceholder')"
              @update:value="onTeamChange"
            />
          </div>
          <div class="filter-field">
            <NInput
              v-model:value="memberInput"
              size="small"
              style="width: 160px"
              clearable
              :placeholder="$t('page.deptProjectDist.memberPlaceholder')"
              @input="onMemberSearch"
              @clear="onMemberSearch"
            />
          </div>
          <div class="filter-field">
            <span class="filter-label">{{ $t('page.deptProjectDist.project') }}</span>
            <NSelect
              v-model:value="store.projectFilterId"
              size="small"
              style="width: 180px"
              clearable
              filterable
              :options="projectOptions"
              :placeholder="$t('page.deptProjectDist.projectPlaceholder')"
            />
          </div>
          <label class="switch-label">
            <NSwitch v-model:value="store.onlyIssue" size="small" :rail-style="switchRailStyle" />
            <span class="text-13px">{{ $t('page.deptProjectDist.onlyIssue') }}</span>
          </label>
          <label class="switch-label">
            <NSwitch v-model:value="store.hideEmptyProjects" size="small" :rail-style="switchRailStyle" />
            <span class="text-13px">{{ $t('page.deptProjectDist.hideEmptyProjects') }}</span>
          </label>
        </div>

        <NDivider class="!my-8px" />

        <!-- 工具行 -->
        <div class="flex flex-wrap items-center gap-8px">
          <span v-if="!canEdit" class="text-12px op-60">{{ $t('page.deptProjectDist.readonlyTip') }}</span>
          <template v-if="canEdit">
            <NInput
              v-model:value="fillValueText"
              size="small"
              style="width: 84px"
              :placeholder="$t('page.deptProjectDist.fillValuePlaceholder')"
            />
            <NButton size="small" secondary @click="applyFill">{{ $t('page.deptProjectDist.fillSelection') }}</NButton>
            <NButton size="small" secondary @click="store.applyToSelection(0)">
              {{ $t('page.deptProjectDist.clearSelection') }}
            </NButton>
            <NButton size="small" secondary @click="store.fillDown">{{ $t('page.deptProjectDist.fillDown') }}</NButton>
            <NButton
              size="small"
              secondary
              :disabled="!store.focus || store.focus.r === 0"
              :title="store.focus?.r === 0 ? $t('page.deptProjectDist.noRowAbove') : undefined"
              @click="store.focus && store.copyRowAbove(store.focus)"
            >
              {{ $t('page.deptProjectDist.copyAbove') }}
            </NButton>
            <NButton size="small" secondary :disabled="!store.canUndo" @click="store.undo">
              {{ $t('page.deptProjectDist.undo') }}
            </NButton>
            <NButton size="small" secondary :disabled="!store.canRedo" @click="store.redo">
              {{ $t('page.deptProjectDist.redo') }}
            </NButton>
          </template>

          <!-- 保存状态胶囊 -->
          <span v-if="canEdit && store.dirty" class="pill-tag pill-warning ml-auto">
            <i class="pill-dot" />
            {{
              $t('page.deptProjectDist.unsavedCells', { n: store.dirtyCells.length, m: store.changedEmployeeIds.size })
            }}
          </span>
          <span v-else-if="canEdit" class="pill-tag pill-success ml-auto">
            <i class="pill-dot" />
            {{ $t('page.deptProjectDist.savedNow') }}
          </span>
          <span v-if="store.selectionCount > 0" class="text-11px op-60">
            {{ $t('page.deptProjectDist.selectedCells', { n: store.selectionCount }) }}
          </span>

          <NButton size="small" secondary :disabled="!store.dirty" @click="emit('save')">
            {{ $t('page.deptProjectDist.save') }}
          </NButton>
          <NButton size="small" secondary :disabled="!store.dirty" @click="store.discardChanges()">
            {{ $t('page.deptProjectDist.discardChanges') }}
          </NButton>
          <NButton v-if="canExport" size="small" secondary @click="emit('export')">
            {{ $t('page.deptProjectDist.exportExcel') }}
          </NButton>
          <NButton size="small" secondary @click="emit('open-change-log')">
            {{ $t('page.deptProjectDist.changeLog') }}
          </NButton>
        </div>

        <NDivider class="!my-8px" />

        <!-- 统计条与图例（网格上方，11px 灰） -->
        <div class="flex flex-wrap items-center gap-x-24px gap-y-4px text-11px lh-16px op-60">
          <span>{{ $t('page.deptProjectDist.statTotal', { n: store.stats.total }) }}</span>
          <span>{{ $t('page.deptProjectDist.statOver', { n: store.stats.over }) }}</span>
          <span>{{ $t('page.deptProjectDist.statUnder', { n: store.stats.under }) }}</span>
          <span>{{ $t('page.deptProjectDist.statUnassigned', { n: store.stats.unassigned }) }}</span>
          <span v-if="store.stats.untouched > 0">
            {{ $t('page.deptProjectDist.statUntouched', { n: store.stats.untouched }) }}
          </span>
          <span v-if="store.selectionCount > 0">
            {{ $t('page.deptProjectDist.selectedCells', { n: store.selectionCount }) }}
          </span>
        </div>
        <div class="mt-2px text-11px lh-16px op-60">{{ $t('page.deptProjectDist.legend') }}</div>
      </NCollapseItem>
    </NCollapse>
  </NCard>
</template>

<style scoped>
/* 筛选开关与文字（开关在左，间距 8px，文字 13px） */
.filter-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.filter-label {
  font-size: 13px;
  opacity: 0.65;
  white-space: nowrap;
}
.switch-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  cursor: pointer;
  white-space: nowrap;
}
</style>
