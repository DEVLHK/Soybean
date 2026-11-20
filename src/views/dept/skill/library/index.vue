<script setup lang="tsx">
import { ref } from 'vue';
import type { Ref } from 'vue';
import { NButton, NPopconfirm, NTag } from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import { skillStatusRecord } from '@/constants/business';
import { fetchSkillCategoryList, fetchDeleteSkillCategory, fetchSkillList, fetchDeleteSkill } from '@/service/api';
import { $t } from '@/locales';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { defaultTransform, useNaivePaginatedTable, useNaiveTable } from '@/hooks/common/table';
import CategoryOperateDrawer from './modules/category-operate-drawer.vue';
import SkillOperateDrawer from './modules/skill-operate-drawer.vue';

defineOptions({
  name: 'DeptSkillLibrary'
});

const { hasAuth } = useAuth();
const appStore = useAppStore();

// ==================== 左侧：技能类别 ====================

const { bool: categoryDrawerVisible, setTrue: openCategoryDrawer } = useBoolean();
const categoryOperateType = ref<NaiveUI.TableOperateType>('add');
const editingCategory: Ref<Api.DeptSkill.SkillCategory | null> = ref(null);

const {
  columns: categoryColumns,
  data: categoryData,
  loading: categoryLoading,
  getData: getCategoryData
} = useNaiveTable({
  api: () => fetchSkillCategoryList(null),
  transform: response => response.data || [],
  columns: () => [
    {
      key: 'categoryName',
      title: $t('page.deptSkill.library.categoryName'),
      align: 'left',
      minWidth: 110
    },
    {
      key: 'skillCount',
      title: $t('page.deptSkill.common.skillCount'),
      align: 'center',
      width: 76
    },
    {
      key: 'status',
      title: $t('page.deptSkill.common.status'),
      align: 'center',
      width: 72,
      render: row => {
        const tagMap: Record<Api.DeptSkill.SkillStatus, NaiveUI.ThemeColor> = {
          '1': 'success',
          '2': 'warning'
        };
        return <NTag type={tagMap[row.status]}>{$t(skillStatusRecord[row.status])}</NTag>;
      }
    },
    {
      key: 'operate',
      title: $t('common.operate'),
      align: 'center',
      width: 120,
      render: row => (
        <div class="flex-center gap-8px">
          {hasAuth('B_SKILL_LIB::BTN_CATEGORY_EDIT') && (
            <NButton type="primary" ghost size="small" onClick={() => handleEditCategory(row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasAuth('B_SKILL_LIB::BTN_CATEGORY_DELETE') && (
            <NPopconfirm onPositiveClick={() => handleDeleteCategory(row.id)}>
              {{
                default: () => $t('page.deptSkill.library.deleteCategoryTip'),
                trigger: () => (
                  <NButton type="error" ghost size="small">
                    {$t('common.delete')}
                  </NButton>
                )
              }}
            </NPopconfirm>
          )}
        </div>
      )
    }
  ]
});

function handleAddCategory() {
  categoryOperateType.value = 'add';
  editingCategory.value = null;
  openCategoryDrawer();
}

function handleEditCategory(row: Api.DeptSkill.SkillCategory) {
  categoryOperateType.value = 'edit';
  editingCategory.value = { ...row };
  openCategoryDrawer();
}

// ==================== 右侧：技能列表 ====================

const searchParams = ref<Api.DeptSkill.SkillSearchParams>({
  current: 1,
  pageSize: 10,
  categoryId: null,
  keyword: null,
  status: null
});

const {
  columns,
  columnChecks,
  data,
  loading,
  getData: getSkillData,
  getDataByPage,
  mobilePagination
} = useNaivePaginatedTable({
  api: () => fetchSkillList(searchParams.value),
  transform: response => defaultTransform(response),
  onPaginationParamsChange: params => {
    searchParams.value.current = params.page ?? 1;
    searchParams.value.pageSize = params.pageSize ?? 10;
  },
  columns: () => [
    {
      key: 'skillName',
      title: $t('page.deptSkill.common.skillName'),
      align: 'left',
      minWidth: 140
    },
    {
      key: 'categoryName',
      title: $t('page.deptSkill.common.category'),
      align: 'center',
      width: 110
    },
    {
      key: 'description',
      title: $t('page.deptSkill.common.description'),
      align: 'left',
      minWidth: 160,
      ellipsis: { tooltip: true }
    },
    {
      key: 'employeeCount',
      title: $t('page.deptSkill.common.employeeCount'),
      align: 'center',
      width: 96
    },
    {
      key: 'sort',
      title: $t('page.deptSkill.common.sort'),
      align: 'center',
      width: 72
    },
    {
      key: 'status',
      title: $t('page.deptSkill.common.status'),
      align: 'center',
      width: 88,
      render: row => {
        const tagMap: Record<Api.DeptSkill.SkillStatus, NaiveUI.ThemeColor> = {
          '1': 'success',
          '2': 'warning'
        };
        return <NTag type={tagMap[row.status]}>{$t(skillStatusRecord[row.status])}</NTag>;
      }
    },
    {
      key: 'updateTime',
      title: $t('page.deptSkill.common.updateTime'),
      align: 'center',
      width: 170,
      render: row => (row.updateTime ? `${row.updateBy || '-'} ${row.updateTime}` : '-')
    },
    {
      key: 'operate',
      title: $t('common.operate'),
      align: 'center',
      width: 130,
      render: row => (
        <div class="flex-center gap-8px">
          {hasAuth('B_SKILL_LIB::BTN_SKILL_EDIT') && (
            <NButton type="primary" ghost size="small" onClick={() => handleEditSkill(row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasAuth('B_SKILL_LIB::BTN_SKILL_DELETE') && (
            <NPopconfirm onPositiveClick={() => handleDeleteSkill(row.id)}>
              {{
                default: () => $t('page.deptSkill.library.deleteSkillTip', { n: row.employeeCount }),
                trigger: () => (
                  <NButton type="error" ghost size="small">
                    {$t('common.delete')}
                  </NButton>
                )
              }}
            </NPopconfirm>
          )}
        </div>
      )
    }
  ]
});

const { bool: skillDrawerVisible, setTrue: openSkillDrawer } = useBoolean();
const skillOperateType = ref<NaiveUI.TableOperateType>('add');
const editingSkill: Ref<Api.DeptSkill.SkillRecord | null> = ref(null);

/** 从某个类别下直接新增技能 */
const presetCategoryId = ref<number | null>(null);

function handleAddSkill() {
  skillOperateType.value = 'add';
  editingSkill.value = null;
  presetCategoryId.value = searchParams.value.categoryId ?? null;
  openSkillDrawer();
}

function handleEditSkill(row: Api.DeptSkill.SkillRecord) {
  skillOperateType.value = 'edit';
  editingSkill.value = { ...row };
  openSkillDrawer();
}

async function handleDeleteSkill(id: number) {
  const { error } = await fetchDeleteSkill(id);

  if (!error) {
    window.$message?.success($t('common.deleteSuccess'));
    getSkillData();
    getCategoryData();
  }
}

async function handleDeleteCategory(id: number) {
  // 类别下仍有技能时后端返回 E3004 并 toast，无需前端拦截
  const { error } = await fetchDeleteSkillCategory(id);

  if (!error) {
    window.$message?.success($t('common.deleteSuccess'));
    getCategoryData();
    getSkillData();
  }
}

function handleSkillSearch() {
  getDataByPage();
}

function refreshAll() {
  getCategoryData();
  getSkillData();
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NGrid cols="1 l:3" responsive="screen" item-responsive :y-gap="16">
      <NGridItem span="1 l:1">
        <NCard
          :title="$t('page.deptSkill.library.categories')"
          :bordered="false"
          size="small"
          class="card-wrapper h-full"
        >
          <template #header-extra>
            <NSpace :size="8">
              <NButton
                v-if="hasAuth('B_SKILL_LIB::BTN_CATEGORY_ADD')"
                size="small"
                ghost
                type="primary"
                @click="handleAddCategory"
              >
                <template #icon>
                  <icon-ic-round-plus class="text-icon" />
                </template>
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable
            :columns="categoryColumns"
            :data="categoryData"
            size="small"
            :loading="categoryLoading"
            :row-key="row => row.id"
            :scroll-x="400"
          />
          <CategoryOperateDrawer
            v-model:visible="categoryDrawerVisible"
            :operate-type="categoryOperateType"
            :row-data="editingCategory"
            @submitted="refreshAll"
          />
        </NCard>
      </NGridItem>
      <NGridItem span="1 l:2">
        <NCard :title="$t('page.deptSkill.library.skills')" :bordered="false" size="small" class="card-wrapper h-full">
          <template #header-extra>
            <NSpace :size="8" align="center">
              <NInput
                v-model:value="searchParams.keyword"
                clearable
                :placeholder="$t('page.deptSkill.common.skillNamePlaceholder')"
                class="w-180px"
                @keyup.enter="handleSkillSearch"
                @clear="handleSkillSearch"
              />
              <TableHeaderOperation v-model:columns="columnChecks" :loading="loading" @refresh="getSkillData">
                <NButton
                  v-if="hasAuth('B_SKILL_LIB::BTN_SKILL_ADD')"
                  size="small"
                  ghost
                  type="primary"
                  @click="handleAddSkill"
                >
                  <template #icon>
                    <icon-ic-round-plus class="text-icon" />
                  </template>
                  {{ $t('common.add') }}
                </NButton>
              </TableHeaderOperation>
            </NSpace>
          </template>
          <div class="mb-12px">
            <NSelect
              v-model:value="searchParams.categoryId"
              clearable
              :options="categoryData.map(item => ({ label: item.categoryName, value: item.id }))"
              :placeholder="$t('page.deptSkill.common.categoryPlaceholder')"
              class="w-220px"
              @update:value="handleSkillSearch"
            />
          </div>
          <NDataTable
            :columns="columns"
            :data="data"
            size="small"
            :flex-height="!appStore.isMobile"
            :scroll-x="960"
            :loading="loading"
            remote
            :row-key="row => row.id"
            :pagination="mobilePagination"
            class="sm:h-full"
          />
          <SkillOperateDrawer
            v-model:visible="skillDrawerVisible"
            :operate-type="skillOperateType"
            :row-data="editingSkill"
            :preset-category-id="presetCategoryId ?? null"
            @submitted="refreshAll"
          />
        </NCard>
      </NGridItem>
    </NGrid>
  </div>
</template>

<style scoped></style>
