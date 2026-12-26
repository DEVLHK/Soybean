<script setup lang="tsx">
import { computed, onMounted, ref } from 'vue';
import { NButton } from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import {
  fetchDeptProjectDelete,
  fetchDeptProjectList,
  fetchDeptProjectSetStatus,
  fetchDeptProjectSort
} from '@/service/api';
import { fetchGetProjectOptions } from '@/service/api/project-list';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import ProjectOperateModal from './modules/project-operate-modal.vue';
import type { OperateType } from './modules/project-operate-modal.vue';

defineOptions({ name: 'DeptProject' });

const { hasAuth } = useAuth();

const loading = ref(false);
const projects = ref<Api.DeptProjectDist.DeptProjectItem[]>([]);

const keyword = ref<string | null>(null);
const status = ref<number | null>(null);
const projectOptions = ref<SelectOption[]>([]);

async function loadProjectOptions() {
  const { data, error } = await fetchGetProjectOptions(true);
  if (!error) {
    projectOptions.value = data.map(item => ({
      label: item.projectName ? `${item.projectId}（${item.projectName}）` : item.projectId,
      value: item.projectId
    }));
  }
}

const statusOptions = computed(() => [
  { label: $t('page.deptProject.statusEnable'), value: 1 },
  { label: $t('page.deptProject.statusDisable'), value: 2 }
]);

const canSort = computed(() => hasAuth('B_DEPT_PROJECT::BTN_SORT'));
const canEdit = computed(() => hasAuth('B_DEPT_PROJECT::BTN_EDIT'));
const canStatus = computed(() => hasAuth('B_DEPT_PROJECT::BTN_STATUS'));
const canDelete = computed(() => hasAuth('B_DEPT_PROJECT::BTN_DELETE'));
const canAdd = computed(() => hasAuth('B_DEPT_PROJECT::BTN_ADD'));
/** 没有任何操作按钮权限时只读 */
const readonlyOnly = computed(
  () => !canSort.value && !canEdit.value && !canStatus.value && !canDelete.value && !canAdd.value
);

async function loadProjects() {
  loading.value = true;
  const { data, error } = await fetchDeptProjectList({
    status: status.value,
    keyword: keyword.value?.trim() || null
  });
  loading.value = false;
  if (!error && data) {
    projects.value = data;
  }
}

function handleSearch() {
  loadProjects();
}

onMounted(() => {
  loadProjectOptions();
  loadProjects();
});

// ---------- 排序 ----------

async function moveRow(index: number, dir: -1 | 1) {
  const target = index + dir;
  if (target < 0 || target >= projects.value.length) return;
  const next = [...projects.value];
  [next[index], next[target]] = [next[target], next[index]];
  projects.value = next;
  const { error } = await fetchDeptProjectSort({ ids: next.map(item => item.id) });
  if (error) {
    loadProjects();
    return;
  }
  window.$message?.success($t('page.deptProject.sortSaved'));
}

// ---------- 停用 / 启用 ----------

/** 成员列表 → 提示文本 */
function membersText(item: Api.DeptProjectDist.DeptProjectItem) {
  return item.allocEmployees.map(emp => emp.empName).join('、');
}

async function handleSetStatus(item: Api.DeptProjectDist.DeptProjectItem, next: number) {
  // 停用前端先看投入人数，> 0 拦截；启用直接调用
  if (next === 2 && item.allocCount > 0) {
    window.$message?.error(
      $t('page.deptProject.disableBlocked', { project: item.projectName, members: membersText(item) })
    );
    return;
  }
  const { error } = await fetchDeptProjectSetStatus({ id: item.id, status: next });
  if (error) {
    // 后端 E7413：以返回的人员列表为准（信封 data 兼容数组与 {employees: [...]} 两种形态）
    if (error.response?.data?.code === 'E7413') {
      const envelopeData = error.response?.data?.data as unknown;
      const employees = Array.isArray(envelopeData)
        ? (envelopeData as Api.DeptProjectDist.AllocEmployee[])
        : ((envelopeData as { employees?: Api.DeptProjectDist.AllocEmployee[] } | null)?.employees ?? []);
      const names = employees.map(emp => emp.empName).join('、') || membersText(item);
      window.$message?.error($t('page.deptProject.disableBlocked', { project: item.projectName, members: names }));
    }
    return;
  }
  window.$message?.success($t('common.updateSuccess'));
  loadProjects();
}

// ---------- 删除 ----------

const deleting = ref(false);

function confirmDelete(item: Api.DeptProjectDist.DeptProjectItem) {
  window.$dialog?.warning({
    title: $t('common.delete'),
    content: $t('page.deptProject.deleteConfirm', { project: item.projectName }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      deleting.value = true;
      const { error } = await fetchDeptProjectDelete({ id: item.id });
      deleting.value = false;
      if (error) {
        if (error.response?.data?.code === 'E7412') {
          window.$message?.error(
            $t('page.deptProject.deleteBlocked', { project: item.projectName, members: membersText(item) })
          );
        }
        return;
      }
      window.$message?.success($t('common.deleteSuccess'));
      loadProjects();
    }
  });
}

// ---------- 新增 / 编辑弹窗 ----------

const modalVisible = ref(false);
const operateType = ref<OperateType>('add');
const editingRow = ref<Api.DeptProjectDist.DeptProjectItem | null>(null);

function openAdd() {
  operateType.value = 'add';
  editingRow.value = null;
  modalVisible.value = true;
}

function openEdit(item: Api.DeptProjectDist.DeptProjectItem) {
  operateType.value = 'edit';
  editingRow.value = item;
  modalVisible.value = true;
}

// ---------- 列 ----------

const columns = computed<DataTableColumns<Api.DeptProjectDist.DeptProjectItem>>(() => [
  {
    key: 'sort',
    title: $t('page.deptProject.colSort'),
    align: 'center',
    width: '19%',
    render: (_row, index) => index + 1
  },
  { key: 'projectName', title: $t('page.deptProject.colName'), align: 'left', width: '13%' },
  {
    key: 'projectType',
    title: $t('page.deptProject.colType'),
    align: 'center',
    width: '13%',
    render: row => (row.projectType === 2 ? $t('page.deptProject.typeCategory') : $t('page.deptProject.typeNormal'))
  },
  {
    key: 'status',
    title: $t('page.deptProject.colStatus'),
    align: 'center',
    width: '13%',
    render: row => (
      <span class={`pill-tag ${row.status === 1 ? 'pill-success' : 'pill-neutral'}`}>
        <i class="pill-dot" />
        {row.status === 1 ? $t('page.deptProject.statusEnable') : $t('page.deptProject.statusDisable')}
      </span>
    )
  },
  {
    key: 'allocCount',
    title: $t('page.deptProject.allocCount'),
    align: 'center',
    width: '13%',
    render: row => row.allocCount
  },
  {
    key: 'remark',
    title: $t('page.deptProject.colRemark'),
    align: 'left',
    width: '16%',
    ellipsis: { tooltip: true },
    render: row => <span class="op-60">{row.remark || '—'}</span>
  },
  {
    key: 'action',
    title: $t('common.operate'),
    align: 'center',
    width: '13%',
    render: row => {
      const unassigned = row.isUnassigned === true;
      return (
        <NSpace size={10} wrap={false}>
          {canSort.value
            ? [
                <NButton
                  key="up"
                  text
                  type="primary"
                  size="tiny"
                  disabled={row.sort <= projects.value[0]?.sort}
                  onClick={() =>
                    moveRow(
                      projects.value.findIndex(p => p.id === row.id),
                      -1
                    )
                  }
                >
                  {$t('page.deptProject.moveUp')}
                </NButton>,
                <NButton
                  key="down"
                  text
                  type="primary"
                  size="tiny"
                  disabled={row.sort >= projects.value[projects.value.length - 1]?.sort}
                  onClick={() =>
                    moveRow(
                      projects.value.findIndex(p => p.id === row.id),
                      1
                    )
                  }
                >
                  {$t('page.deptProject.moveDown')}
                </NButton>
              ]
            : null}
          {canEdit.value ? (
            <NButton text type="primary" size="tiny" onClick={() => openEdit(row)}>
              {$t('common.edit')}
            </NButton>
          ) : null}
          {canStatus.value ? (
            <span title={unassigned && row.status === 1 ? $t('page.deptProject.unassignedTip') : undefined}>
              <NButton
                text
                type={row.status === 1 ? 'warning' : 'success'}
                size="tiny"
                disabled={unassigned && row.status === 1}
                onClick={() => handleSetStatus(row, row.status === 1 ? 2 : 1)}
              >
                {row.status === 1 ? $t('page.deptProject.disable') : $t('page.deptProject.enable')}
              </NButton>
            </span>
          ) : null}
          {canDelete.value ? (
            <span title={unassigned ? $t('page.deptProject.unassignedTip') : undefined}>
              <NButton text type="error" size="tiny" disabled={unassigned} onClick={() => confirmDelete(row)}>
                {$t('common.delete')}
              </NButton>
            </span>
          ) : null}
        </NSpace>
      );
    }
  }
]);
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard :bordered="false" size="small" class="card-wrapper">
      <NAlert type="info" :show-icon="false">{{ $t('page.deptProject.intro') }}</NAlert>
      <div class="mt-12px flex flex-wrap items-center gap-12px">
        <NSelect
          v-model:value="keyword"
          size="small"
          style="width: 240px"
          filterable
          clearable
          :options="projectOptions"
          :placeholder="$t('page.deptProject.colName')"
          @update:value="handleSearch"
        />
        <NSelect
          v-model:value="status"
          size="small"
          style="width: 140px"
          clearable
          :options="statusOptions"
          :placeholder="$t('page.deptProject.colStatus')"
          @update:value="handleSearch"
        />
        <NButton size="small" @click="handleSearch">{{ $t('common.search') }}</NButton>
        <NButton v-if="canAdd" secondary class="ml-auto" @click="openAdd">
          <template #icon>
            <icon-ic-round-plus class="text-icon" />
          </template>
          {{ $t('page.deptProject.add') }}
        </NButton>
      </div>
      <div v-if="readonlyOnly" class="mt-8px text-12px op-60">{{ $t('page.deptProject.readonly') }}</div>
    </NCard>

    <NCard :bordered="false" size="small" class="card-wrapper">
      <NDataTable
        :columns="columns"
        :data="projects"
        :loading="loading || deleting"
        :row-key="(row: Api.DeptProjectDist.DeptProjectItem) => row.id"
        class="dept-project-table"
      />
    </NCard>

    <ProjectOperateModal
      v-model:visible="modalVisible"
      :operate-type="operateType"
      :row-data="editingRow"
      @submitted="loadProjects"
    />
  </div>
</template>

<style scoped></style>
