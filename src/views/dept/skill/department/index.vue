<script setup lang="tsx">
import { ref } from 'vue';
import type { Ref } from 'vue';
import { NButton, NPopconfirm, NTag } from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import { skillStatusOptions, skillStatusRecord } from '@/constants/business';
import { fetchSkillDepartmentTree, fetchDeleteSkillDepartment } from '@/service/api';
import { $t } from '@/locales';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useNaiveTable } from '@/hooks/common/table';
import DepartmentOperateModal from './modules/department-operate-modal.vue';
import type { OperateType } from './modules/department-operate-modal.vue';

defineOptions({
  name: 'DeptSkillDepartment'
});

const { hasAuth } = useAuth();
const appStore = useAppStore();
const { bool: modalVisible, setTrue: openModal } = useBoolean();

/** 搜索条件（由后端过滤：名称模糊匹配保留祖先、状态过滤） */
const searchDeptName = ref<string | null>(null);
const searchStatus = ref<Api.DeptSkill.SkillStatus | null>(null);

const { columns, columnChecks, data, loading, getData } = useNaiveTable({
  api: () => fetchSkillDepartmentTree(searchDeptName.value, searchStatus.value),
  transform: response => response.data || [],
  columns: () => [
    {
      key: 'deptName',
      title: $t('page.deptSkill.department.deptName'),
      align: 'left',
      minWidth: 180
    },
    {
      key: 'sort',
      title: $t('page.deptSkill.common.sort'),
      align: 'center',
      width: 80
    },
    {
      key: 'employeeCount',
      title: $t('page.deptSkill.department.employeeCount'),
      align: 'center',
      width: 110
    },
    {
      key: 'status',
      title: $t('page.deptSkill.common.status'),
      align: 'center',
      width: 90,
      render: row => {
        const tagMap: Record<Api.DeptSkill.SkillStatus, NaiveUI.ThemeColor> = {
          '1': 'success',
          '2': 'warning'
        };
        return <NTag type={tagMap[row.status]}>{$t(skillStatusRecord[row.status])}</NTag>;
      }
    },
    {
      key: 'remark',
      title: $t('page.deptSkill.common.remark'),
      align: 'left',
      minWidth: 140,
      ellipsis: { tooltip: true }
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
      width: 220,
      render: row => (
        <div class="flex-center justify-end gap-8px">
          {hasAuth('B_SKILL_DEPT::BTN_ADD') && (
            <NButton type="primary" ghost size="small" onClick={() => handleAddChild(row)}>
              {$t('page.deptSkill.department.addChild')}
            </NButton>
          )}
          {hasAuth('B_SKILL_DEPT::BTN_EDIT') && (
            <NButton type="primary" ghost size="small" onClick={() => handleEdit(row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasAuth('B_SKILL_DEPT::BTN_DELETE') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row.id)}>
              {{
                default: () => $t('page.deptSkill.department.deleteTip'),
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

const operateType = ref<OperateType>('add');

/** edit 时为部门节点；addChild 时为父部门节点 */
const editingData: Ref<Api.DeptSkill.DepartmentTreeNode | null> = ref(null);

function handleAddTop() {
  operateType.value = 'add';
  editingData.value = null;
  openModal();
}

function handleAddChild(row: Api.DeptSkill.DepartmentTreeNode) {
  operateType.value = 'addChild';
  editingData.value = { ...row };
  openModal();
}

function handleEdit(row: Api.DeptSkill.DepartmentTreeNode) {
  operateType.value = 'edit';
  editingData.value = { ...row };
  openModal();
}

async function handleDelete(id: number) {
  const { error } = await fetchDeleteSkillDepartment(id);

  if (!error) {
    window.$message?.success($t('common.deleteSuccess'));
    getData();
  }
}

function handleSearch() {
  getData();
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard :bordered="false" size="small" class="card-wrapper">
      <form class="flex items-center gap-12px" @submit.prevent="handleSearch">
        <NInput
          v-model:value="searchDeptName"
          clearable
          :placeholder="$t('page.deptSkill.department.searchPlaceholder')"
          class="w-220px"
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        />
        <NSelect
          v-model:value="searchStatus"
          clearable
          :options="skillStatusOptions"
          :placeholder="$t('page.deptSkill.common.status')"
          class="w-140px"
          @update:value="handleSearch"
        />
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <icon-ic-round-search class="text-icon" />
          </template>
          {{ $t('common.search') }}
        </NButton>
      </form>
    </NCard>
    <NCard
      :title="$t('route.dept_skill_department')"
      :bordered="false"
      size="small"
      class="card-wrapper sm:flex-1-hidden"
    >
      <template #header-extra>
        <TableHeaderOperation v-model:columns="columnChecks" :loading="loading" @refresh="getData">
          <NButton v-if="hasAuth('B_SKILL_DEPT::BTN_ADD')" size="small" ghost type="primary" @click="handleAddTop">
            <template #icon>
              <icon-ic-round-plus class="text-icon" />
            </template>
            {{ $t('page.deptSkill.department.addTop') }}
          </NButton>
        </TableHeaderOperation>
      </template>
      <NDataTable
        :columns="columns"
        :data="data"
        size="small"
        :flex-height="!appStore.isMobile"
        :scroll-x="960"
        :loading="loading"
        :row-key="row => row.id"
        class="sm:h-full"
      />
      <DepartmentOperateModal
        v-model:visible="modalVisible"
        :operate-type="operateType"
        :row-data="editingData"
        @submitted="getData"
      />
    </NCard>
  </div>
</template>

<style scoped></style>
