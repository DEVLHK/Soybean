<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { useBoolean } from '@sa/hooks';
import { jsonClone } from '@sa/utils';
import { fetchSkillFilterOptions, fetchSkillEmployeeDetail, fetchSaveEmployeeSkills } from '@/service/api';
import { $t } from '@/locales';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import EmployeeInfoCard from './modules/employee-info-card.vue';
import EmployeeOperateDrawer from './modules/employee-operate-drawer.vue';
import EmployeePanel from './modules/employee-panel.vue';
import EmployeeRadar from './modules/employee-radar.vue';
import EmployeeSkillTable from './modules/employee-skill-table.vue';
import SkillAddModal from './modules/skill-add-modal.vue';

defineOptions({
  name: 'DeptSkillMaintain'
});

const { hasAuth } = useAuth();
const appStore = useAppStore();

/** 技能清单卡：桌面端让卡片内容区形成高度链，表格 flex-height 内部滚动；移动端保持自然高度 */
const skillCardContentStyle = computed<CSSProperties>(() =>
  appStore.isMobile ? {} : { height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }
);
const route = useRoute();

// ==================== 筛选选项 ====================

const departments = ref<Api.DeptSkill.DeptTreeOption[]>([]);
const positions = ref<Api.DeptSkill.LabelValue<string>[]>([]);

async function getFilterOptions() {
  const { data, error } = await fetchSkillFilterOptions();

  if (!error) {
    departments.value = data.departments;
    positions.value = data.positions;
  }
}

// ==================== 员工详情与草稿 ====================

const selectedEmployeeId = ref<number | null>(null);
const detail = ref<Api.DeptSkill.EmployeeDetail | null>(null);
/** 技能草稿（detail.skills 的克隆，就地编辑） */
const draft = ref<Api.DeptSkill.EmployeeSkillItem[]>([]);
const dirty = ref(false);

const canSave = computed(() => hasAuth('B_SKILL_EMP::BTN_SAVE_SKILL'));

async function loadDetail(id: number) {
  const { data, error } = await fetchSkillEmployeeDetail(id);

  if (!error && data) {
    detail.value = data;
    draft.value = jsonClone(data.skills);
    dirty.value = false;
  }
}

function confirmLeave(): Promise<boolean> {
  return new Promise(resolve => {
    window.$dialog?.warning({
      title: $t('page.deptSkill.maintain.unsaved'),
      content: $t('page.deptSkill.maintain.leaveConfirm'),
      positiveText: $t('common.confirm'),
      negativeText: $t('common.cancel'),
      onPositiveClick: () => resolve(true),
      onNegativeClick: () => resolve(false),
      onClose: () => resolve(false)
    });
  });
}

async function selectEmployee(id: number, force = false) {
  if (!force && dirty.value) {
    const ok = await confirmLeave();
    if (!ok) return;
  }

  selectedEmployeeId.value = id;
  await loadDetail(id);
}

/** 支持路由 query `?employeeId=` 直接定位员工 */
watch(
  () => route.query.employeeId,
  val => {
    const id = Number(val);
    if (id && id !== selectedEmployeeId.value) {
      selectEmployee(id, true);
    }
  },
  { immediate: true }
);

// 有未保存改动时拦截浏览器刷新/关闭
function handleBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = '';
}

watch(dirty, value => {
  if (value) {
    window.addEventListener('beforeunload', handleBeforeUnload);
  } else {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  }
});

onUnmounted(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload);
});

// 有未保存改动时拦截 SPA 内路由跳转
onBeforeRouteLeave(async () => {
  if (!dirty.value) return true;

  return confirmLeave();
});

// ==================== 草稿操作 ====================

function markDirty() {
  dirty.value = true;
}

function removeFromDraft(skillId: number) {
  draft.value = draft.value.filter(item => item.skillId !== skillId);
  markDirty();
}

function handleSkillAdded(item: {
  skillId: number;
  skillName: string;
  categoryId: number;
  categoryName: string;
  level: number;
}) {
  draft.value.push({
    skillId: item.skillId,
    skillName: item.skillName,
    categoryId: item.categoryId,
    categoryName: item.categoryName,
    level: item.level,
    certified: false,
    certName: '',
    remark: '',
    updateBy: '',
    updateTime: ''
  });
  markDirty();
}

const saving = ref(false);

async function saveDraft() {
  if (!detail.value) return;

  saving.value = true;
  const { data, error } = await fetchSaveEmployeeSkills({
    employeeId: detail.value.id,
    skills: draft.value.map(item => ({
      skillId: item.skillId,
      level: item.level,
      certified: item.certified,
      certName: item.certName,
      remark: item.remark
    }))
  });
  saving.value = false;

  if (!error && data) {
    window.$message?.success($t('page.deptSkill.maintain.saveTip', { ...data }));
    await loadDetail(detail.value.id);
  }
}

function cancelDraft() {
  if (detail.value) {
    draft.value = jsonClone(detail.value.skills);
  }
  dirty.value = false;
}

const existingSkillIds = computed(() => draft.value.map(item => item.skillId));

// ==================== 员工抽屉 ====================

const { bool: drawerVisible, setTrue: openDrawer } = useBoolean();
const operateType = ref<NaiveUI.TableOperateType>('add');
const editingEmployee = ref<Api.DeptSkill.EmployeeRecord | null>(null);

/** 员工列表刷新信号 */
const refreshKey = ref(0);

function handleAddEmployee() {
  operateType.value = 'add';
  editingEmployee.value = null;
  openDrawer();
}

function handleEditEmployee() {
  operateType.value = 'edit';
  editingEmployee.value = detail.value;
  openDrawer();
}

async function handleEmployeeSubmitted() {
  refreshKey.value += 1;

  // 编辑的是当前选中员工时，同步刷新信息卡
  if (operateType.value === 'edit' && detail.value) {
    await loadDetail(detail.value.id);
  }
}

function handleEmployeeDeleted(ids: number[]) {
  refreshKey.value += 1;

  if (selectedEmployeeId.value && ids.includes(selectedEmployeeId.value)) {
    selectedEmployeeId.value = null;
    detail.value = null;
    draft.value = [];
    dirty.value = false;
  }
}

// ==================== 添加技能弹窗 ====================

const { bool: addSkillVisible, setTrue: openAddSkill } = useBoolean();

// init
onMounted(() => {
  getFilterOptions();
});
</script>

<template>
  <div class="h-full min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NGrid
      cols="1 l:4"
      responsive="screen"
      item-responsive
      :x-gap="16"
      :y-gap="16"
      class="min-h-0 flex-1 overflow-hidden"
    >
      <NGridItem span="1 l:1">
        <EmployeePanel
          :departments="departments"
          :positions="positions"
          :refresh-key="refreshKey"
          :selected-id="selectedEmployeeId"
          @select="id => selectEmployee(id)"
          @add="handleAddEmployee"
          @deleted="handleEmployeeDeleted"
        />
      </NGridItem>
      <NGridItem span="1 l:3" class="h-full min-h-0 overflow-hidden">
        <!-- 桌面端：信息卡/雷达卡固定，仅技能清单内部滚动；窄屏整列随页面滚动 -->
        <div class="h-full min-h-0 flex-col-stretch gap-16px overflow-hidden lt-l:overflow-y-auto">
          <template v-if="detail">
            <NCard :bordered="false" size="small" class="card-wrapper flex-none">
              <template #header>
                <NSpace :size="12" align="center">
                  <span>{{ $t('page.deptSkill.maintain.infoCard') }}</span>
                  <NTag v-if="dirty" type="warning" size="small">{{ $t('page.deptSkill.maintain.unsaved') }}</NTag>
                </NSpace>
              </template>
              <EmployeeInfoCard :detail="detail" @edit="handleEditEmployee" />
            </NCard>
            <NGrid
              cols="1 l:3"
              responsive="screen"
              item-responsive
              :x-gap="16"
              :y-gap="16"
              class="min-h-0 flex-1 overflow-hidden lt-l:flex-none"
            >
              <NGridItem span="1 l:2" class="h-full min-h-0 overflow-hidden lt-l:h-auto">
                <NCard
                  :title="$t('page.deptSkill.maintain.skillTable')"
                  :bordered="false"
                  size="small"
                  class="card-wrapper h-full min-h-0"
                  :content-style="skillCardContentStyle"
                >
                  <template #header-extra>
                    <NSpace v-if="canSave" :size="12" align="center">
                      <NButton size="small" :disabled="!dirty" @click="cancelDraft">{{ $t('common.cancel') }}</NButton>
                      <NButton size="small" type="primary" :loading="saving" :disabled="!dirty" @click="saveDraft">
                        {{ $t('common.confirm') }}
                      </NButton>
                      <NButton size="small" type="primary" ghost @click="openAddSkill">
                        <template #icon>
                          <icon-ic-round-plus class="text-icon" />
                        </template>
                        {{ $t('page.deptSkill.maintain.addSkill') }}
                      </NButton>
                    </NSpace>
                  </template>
                  <EmployeeSkillTable :rows="draft" :editable="canSave" @change="markDirty" @remove="removeFromDraft" />
                </NCard>
              </NGridItem>
              <NGridItem span="1 l:1" class="h-full min-h-0 overflow-hidden lt-l:h-auto">
                <NCard
                  :title="$t('page.deptSkill.maintain.radar')"
                  :bordered="false"
                  size="small"
                  class="card-wrapper h-full"
                >
                  <EmployeeRadar :radar="detail.categoryRadar" />
                </NCard>
              </NGridItem>
            </NGrid>
          </template>
          <NCard v-else :bordered="false" size="small" class="card-wrapper h-full">
            <NEmpty class="h-300px flex-center" :description="$t('page.deptSkill.maintain.selectTip')" />
          </NCard>
        </div>
      </NGridItem>
    </NGrid>
    <EmployeeOperateDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingEmployee"
      :departments="departments"
      @submitted="handleEmployeeSubmitted"
      @deleted="id => handleEmployeeDeleted([id])"
    />
    <SkillAddModal
      v-model:visible="addSkillVisible"
      :existing-skill-ids="existingSkillIds"
      @confirm="handleSkillAdded"
    />
  </div>
</template>

<style scoped></style>
