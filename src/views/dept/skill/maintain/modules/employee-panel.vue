<script setup lang="tsx">
import { computed, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import { NButton, NPopconfirm, NTag } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import { skillStatusOptions } from '@/constants/business';
import { fetchSkillEmployeeList, fetchBatchDeleteSkillEmployee } from '@/service/api';
import { $t } from '@/locales';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import EmployeeAvatar from '@/components/custom/employee-avatar.vue';

defineOptions({
  name: 'EmployeePanel'
});

interface Props {
  /** 部门树（fetchSkillFilterOptions.departments） */
  departments: Api.DeptSkill.DeptTreeOption[];
  /** 岗位选项 */
  positions: Api.DeptSkill.LabelValue<string>[];
  /** 父级刷新信号（员工增删改后自增） */
  refreshKey: number;
  /** 当前选中员工 */
  selectedId: number | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'select', id: number): void;
  (e: 'add'): void;
  (e: 'deleted', ids: number[]): void;
}

const emit = defineEmits<Emits>();

const { hasAuth } = useAuth();
const appStore = useAppStore();

/** 桌面端让卡片内容区形成高度链，表格内部滚动；移动端保持自然高度随页面滚动 */
const contentStyle = computed<CSSProperties>(() =>
  appStore.isMobile ? {} : { height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }
);

const keyword = ref<string | null>(null);
const deptId = ref<number | null>(null);
const position = ref<string | null>(null);
const status = ref<Api.DeptSkill.SkillStatus | null>(null);

const positionOptions = computed<CommonType.Option<string>[]>(() =>
  props.positions.map(item => ({ label: item.label, value: item.value }))
);

/** 状态筛选选项：skillStatusOptions 的 label 是 i18n 键，需 $t 翻译（编辑抽屉同款处理） */
const statusOptions = computed(() => skillStatusOptions.map(item => ({ label: $t(item.label), value: item.value })));

const searchParams = ref<Api.DeptSkill.EmployeeSearchParams>({
  current: 1,
  pageSize: 10,
  keyword: null,
  deptId: null,
  position: null,
  status: null
});

const { columns, data, loading, getData, getDataByPage, mobilePagination } = useNaivePaginatedTable({
  api: () => fetchSkillEmployeeList(searchParams.value),
  transform: response => defaultTransform(response),
  paginationProps: {
    pageSizes: [10, 20, 50, 100, 200]
  },
  onPaginationParamsChange: params => {
    searchParams.value.current = params.page ?? 1;
    searchParams.value.pageSize = params.pageSize ?? 10;
  },
  columns: () => [
    {
      type: 'selection',
      align: 'center',
      width: 40
    },
    {
      key: 'empName',
      title: $t('page.deptSkill.common.empName'),
      align: 'left',
      minWidth: 100,
      render: row => (
        <div class="flex items-center gap-10px">
          <EmployeeAvatar src={row.avatarUrl} name={row.empName} empNo={row.empNo} size={32} />
          <div class="flex flex-col leading-18px">
            <span class="text-13px">{row.empName}</span>
            <span class="text-12px op-60">{row.empNo}</span>
          </div>
        </div>
      )
    },
    {
      key: 'avgLevel',
      title: $t('page.deptSkill.common.avgLevel'),
      align: 'center',
      width: 80,
      render: row =>
        row.avgLevel === null ? (
          '-'
        ) : (
          <NTag type={row.avgLevel >= 4 ? 'success' : row.avgLevel >= 3 ? 'info' : 'warning'} size="small">
            {row.avgLevel}
          </NTag>
        )
    }
  ]
});

const { checkedRowKeys, onBatchDeleted } = useTableOperate(data, 'id', getData);

async function handleBatchDelete() {
  const ids = checkedRowKeys.value.map(Number);
  const { error } = await fetchBatchDeleteSkillEmployee(ids);

  if (!error) {
    onBatchDeleted();
    emit('deleted', ids);
  }
}

function handleSearch() {
  getDataByPage();
}

function handleDeptSelect(keys: Array<string | number>) {
  const first = keys[0];
  const id = first === undefined || first === null ? Number.NaN : Number(first);
  deptId.value = Number.isNaN(id) ? null : id;
  // 直接同步查询参数（不再依赖已移除的延迟同步 watcher），防止请求读到旧值
  searchParams.value.deptId = deptId.value;
  handleSearch();
}

function rowProps(row: Api.DeptSkill.EmployeeRecord) {
  return {
    class: row.id === props.selectedId ? 'cursor-pointer font-bold' : 'cursor-pointer',
    onClick: () => emit('select', row.id)
  };
}

watch(
  () => props.refreshKey,
  () => {
    getDataByPage();
  }
);

// 职位/状态变化：先同步查询参数再检索（此前同步 watcher 注册在检索 watcher 之后，
// 同批 flush 先用旧参数发请求，导致筛选结果永远滞后一次、看起来像逻辑相反）
watch([position, status], () => {
  searchParams.value.position = position.value;
  searchParams.value.status = status.value;
  handleSearch();
});

function handleKeywordChange() {
  searchParams.value.keyword = keyword.value;
  handleSearch();
}
</script>

<template>
  <NCard
    :title="$t('page.deptSkill.maintain.employeeList')"
    :bordered="false"
    size="small"
    class="h-full overflow-hidden"
    :content-style="contentStyle"
  >
    <template #header-extra>
      <NButton v-if="hasAuth('B_SKILL_EMP::BTN_ADD')" size="small" type="primary" @click="emit('add')">
        <template #icon>
          <icon-ic-round-plus class="text-icon" />
        </template>
        {{ $t('page.deptSkill.maintain.addEmployee') }}
      </NButton>
    </template>
    <div class="min-h-0 flex-1 flex-col-stretch gap-8px">
      <NInput
        v-model:value="keyword"
        clearable
        :placeholder="$t('page.deptSkill.common.keywordPlaceholder')"
        @keyup.enter="handleKeywordChange"
        @clear="handleKeywordChange"
      />
      <div class="flex gap-8px">
        <NSelect
          v-model:value="position"
          size="small"
          clearable
          :options="positionOptions"
          :placeholder="$t('page.deptSkill.common.position')"
        />
        <NSelect
          v-model:value="status"
          size="small"
          clearable
          :options="statusOptions"
          :placeholder="$t('page.deptSkill.common.status')"
        />
      </div>
      <NTree
        block-line
        default-expand-all
        key-field="value"
        label-field="label"
        children-field="children"
        class="max-h-180px flex-none overflow-auto"
        :data="departments as unknown as TreeOption[]"
        :selected-keys="deptId ? [deptId] : []"
        :selectable="true"
        @update:selected-keys="handleDeptSelect"
      />
      <NDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="data"
        size="small"
        :loading="loading"
        remote
        :row-key="row => row.id"
        :pagination="mobilePagination"
        :row-props="rowProps"
        :flex-height="!appStore.isMobile"
        class="min-h-0 flex-1"
      />
      <NPopconfirm v-if="hasAuth('B_SKILL_EMP::BTN_DELETE')" @positive-click="handleBatchDelete">
        <template #trigger>
          <NButton size="small" ghost type="error" :disabled="checkedRowKeys.length === 0">
            <template #icon>
              <icon-ic-round-delete class="text-icon" />
            </template>
            {{ $t('common.batchDelete') }}
          </NButton>
        </template>
        {{ $t('page.deptSkill.maintain.deleteEmployeeTip') }}
      </NPopconfirm>
    </div>
  </NCard>
</template>

<style scoped></style>
