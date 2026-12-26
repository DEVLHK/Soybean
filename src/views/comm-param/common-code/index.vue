<script setup lang="ts">
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { NButton, NPopconfirm, NSwitch, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import {
  fetchAddCommonCode,
  fetchDeleteCommonCode,
  fetchGetCommonCodeList,
  fetchGetCommonCodeTypes,
  fetchToggleCommonCodeStatus,
  fetchUpdateCommonCode
} from '@/service/api/common-code';
import type { CommonCodeItem, CommonCodeTypeItem } from '@/service/api/common-code';

defineOptions({ name: 'CommParamCommonCode' });

const message = useMessage();

const types = ref<CommonCodeTypeItem[]>([]);
const customTypes = ref<string[]>([]);
const projectIds = ref<string[]>(['*']);
const groupKeyword = ref('');
const selectedType = ref<string>('COUNTRY_CODE');

const filters = reactive({
  keyword: '',
  projectId: null as string | null,
  status: null as number | null
});

const rows = ref<CommonCodeItem[]>([]);
const loading = ref(false);

const mergedGroups = computed<CommonCodeTypeItem[]>(() => {
  const map = new Map<string, CommonCodeTypeItem>();
  types.value.forEach(t => map.set(t.type, t));
  customTypes.value.forEach(t => {
    if (!map.has(t)) map.set(t, { type: t, count: 0, activeCount: 0 });
  });
  const kw = groupKeyword.value.trim().toLowerCase();
  return Array.from(map.values())
    .filter(g => !kw || g.type.toLowerCase().includes(kw))
    .sort((a, b) => a.type.localeCompare(b.type));
});

const projectIdOptions = computed<SelectOption[]>(() =>
  Array.from(new Set(['*', ...projectIds.value])).map(pid => ({
    label: pid === '*' ? '* (全局)' : pid,
    value: pid
  }))
);

const statusOptions: SelectOption[] = [
  { label: '启用 (1)', value: 1 },
  { label: '停用 (0)', value: 0 }
];

const subTypeOptions = computed<SelectOption[]>(() =>
  mergedGroups.value.filter(g => g.type !== formModel.type).map(g => ({ label: g.type, value: g.type }))
);

async function loadTypes() {
  const { data, projectIds: pids } = await fetchGetCommonCodeTypes();
  types.value = data;
  projectIds.value = pids.length > 0 ? pids : ['*'];
  if (!selectedType.value && data.length > 0) {
    selectedType.value = data[0].type;
  } else if (
    selectedType.value &&
    data.length > 0 &&
    !data.some(t => t.type === selectedType.value) &&
    !customTypes.value.includes(selectedType.value)
  ) {
    selectedType.value = data[0].type;
  }
}

async function loadList() {
  if (!selectedType.value) {
    rows.value = [];
    return;
  }
  loading.value = true;
  try {
    const { data } = await fetchGetCommonCodeList({
      type: selectedType.value,
      projectId: filters.projectId || undefined,
      keyword: filters.keyword.trim() || undefined,
      status: filters.status === null ? undefined : filters.status
    });
    rows.value = data;
  } finally {
    loading.value = false;
  }
}

watch(selectedType, () => {
  loadList();
});

// Add Group Modal
const groupModalVisible = ref(false);
const newGroupType = ref('');

function openAddGroup() {
  newGroupType.value = '';
  groupModalVisible.value = true;
}

function confirmAddGroup() {
  const t = newGroupType.value.trim();
  if (!t) {
    message.warning('请输入分组代码 (type)');
    return;
  }
  if (!/^[A-Za-z0-9_]+$/.test(t)) {
    message.warning('分组代码仅允许字母、数字和下划线');
    return;
  }
  if (!customTypes.value.includes(t) && !types.value.some(x => x.type === t)) {
    customTypes.value.push(t);
  }
  selectedType.value = t;
  groupModalVisible.value = false;
  message.success(`已切换至新分组 ${t}，请点击「新增代码项」录入第一条记录`);
}

// Add/Edit Item Modal
const modalVisible = ref(false);
const isEdit = ref(false);
const saving = ref(false);
const formModel = reactive({
  projectId: '*',
  type: '',
  code: '',
  cnDescription: '',
  enDescription: '',
  subType: '',
  sort: 10,
  status: 1
});

function openAdd() {
  isEdit.value = false;
  formModel.projectId = filters.projectId || '*';
  formModel.type = selectedType.value || '';
  formModel.code = '';
  formModel.cnDescription = '';
  formModel.enDescription = '';
  formModel.subType = '';
  formModel.sort = (rows.value.length + 1) * 10;
  formModel.status = 1;
  modalVisible.value = true;
}

function openEdit(row: CommonCodeItem) {
  isEdit.value = true;
  formModel.projectId = row.projectId;
  formModel.type = row.type;
  formModel.code = row.code;
  formModel.cnDescription = row.cnDescription || '';
  formModel.enDescription = row.enDescription || '';
  formModel.subType = row.subType || '';
  formModel.sort = row.sort ?? 0;
  formModel.status = row.status ?? 1;
  modalVisible.value = true;
}

async function handleSave() {
  const pid = formModel.projectId.trim() || '*';
  const ctype = formModel.type.trim();
  const code = formModel.code.trim();
  if (!ctype || !code) {
    message.warning('代码分组 (type) 和代码值 (code) 为必填');
    return;
  }
  if (!formModel.cnDescription.trim() && !formModel.enDescription.trim()) {
    message.warning('中文描述、英文描述至少填写一项');
    return;
  }
  saving.value = true;
  try {
    const payload = {
      projectId: pid,
      type: ctype,
      code,
      cnDescription: formModel.cnDescription.trim(),
      enDescription: formModel.enDescription.trim(),
      subType: formModel.subType.trim(),
      sort: Number(formModel.sort || 0),
      status: formModel.status === 0 ? 0 : 1
    };
    const { error } = isEdit.value ? await fetchUpdateCommonCode(payload) : await fetchAddCommonCode(payload);
    if (!error) {
      message.success(isEdit.value ? '已更新代码项' : '已新增代码项');
      modalVisible.value = false;
      selectedType.value = ctype;
      await loadTypes();
      await loadList();
    }
  } finally {
    saving.value = false;
  }
}

async function handleToggleStatus(row: CommonCodeItem, nextVal: boolean) {
  const status = nextVal ? 1 : 0;
  const { error } = await fetchToggleCommonCodeStatus({
    projectId: row.projectId,
    type: row.type,
    code: row.code,
    status
  });
  if (!error) {
    row.status = status;
    message.success(status === 1 ? '已启用' : '已停用');
    await loadTypes();
  }
}

async function handleDelete(row: CommonCodeItem) {
  const { error } = await fetchDeleteCommonCode({
    projectId: row.projectId,
    type: row.type,
    code: row.code
  });
  if (!error) {
    message.success('已删除代码项');
    await loadTypes();
    await loadList();
  }
}

function resetFilters() {
  filters.keyword = '';
  filters.projectId = null;
  filters.status = null;
  loadList();
}

const columns = computed<DataTableColumns<CommonCodeItem>>(() => [
  {
    title: '所属项目 (project_id)',
    key: 'projectId',
    width: 120,
    render: row =>
      h(NTag, { size: 'small', type: row.projectId === '*' ? 'info' : 'default', bordered: false }, () =>
        row.projectId === '*' ? '* 全局' : row.projectId
      )
  },
  { title: '代码值 (code)', key: 'code', width: 120 },
  { title: '中文描述 (cn_description)', key: 'cnDescription', minWidth: 150 },
  { title: '英文描述 (en_description)', key: 'enDescription', minWidth: 150 },
  {
    title: '子级分组 (sub_type)',
    key: 'subType',
    width: 140,
    render: row =>
      row.subType
        ? h(
            NButton,
            {
              text: true,
              type: 'primary',
              size: 'small',
              onClick: () => {
                selectedType.value = row.subType;
              }
            },
            () => `${row.subType} →`
          )
        : '—'
  },
  { title: '排序 (sort)', key: 'sort', width: 90 },
  {
    title: '状态 (status)',
    key: 'status',
    width: 96,
    render: row =>
      h(NSwitch, {
        value: row.status === 1,
        size: 'small',
        onUpdateValue: val => handleToggleStatus(row, val)
      })
  },
  {
    title: '操作',
    key: 'actions',
    width: 130,
    fixed: 'right',
    render: row =>
      h('div', { class: 'flex items-center gap-8px' }, [
        h(NButton, { size: 'tiny', type: 'primary', quaternary: true, onClick: () => openEdit(row) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => handleDelete(row) },
          {
            trigger: () => h(NButton, { size: 'tiny', type: 'error', quaternary: true }, () => '删除'),
            default: () => `确认删除代码项 ${row.type} / ${row.code}？`
          }
        )
      ])
  }
]);

onMounted(async () => {
  await loadTypes();
  await loadList();
});
</script>

<template>
  <div class="flex flex-col gap-12px p-12px">
    <NAlert type="info" :bordered="false">
      公共代码表（
      <code>common_code</code>
      ）为全局公共参数，不跟随顶栏项目切换。复合主键
      <code>(project_id, type, code)</code>
      ：
      <code>*</code>
      表示全局共享枚举，具体项目编号可按项目覆写。
    </NAlert>

    <div class="grid grid-cols-1 gap-12px lg:grid-cols-[260px_minmax(0,1fr)]">
      <!-- 左侧分组列表 -->
      <NCard size="small" title="代码分组 (type)" :bordered="true">
        <template #header-extra>
          <NButton size="tiny" type="primary" @click="openAddGroup">+ 新增分组</NButton>
        </template>
        <div class="flex flex-col gap-8px">
          <NInput v-model:value="groupKeyword" size="small" clearable placeholder="搜索分组代码..." />
          <div class="max-h-560px flex flex-col gap-4px overflow-y-auto">
            <button
              v-for="g in mergedGroups"
              :key="g.type"
              type="button"
              class="flex items-center justify-between rounded-6px border px-10px py-7px text-left text-12px transition-colors"
              :class="
                g.type === selectedType
                  ? 'border-primary bg-primary/10 text-primary font-600'
                  : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
              "
              @click="selectedType = g.type"
            >
              <span class="truncate font-mono">{{ g.type }}</span>
              <NTag size="tiny" :bordered="false" round>{{ g.activeCount }}/{{ g.count }}</NTag>
            </button>
          </div>
        </div>
      </NCard>

      <!-- 右侧代码项维护 -->
      <NCard size="small" :title="'代码项维护：' + (selectedType || '未选择')" :bordered="true">
        <template #header-extra>
          <NButton size="small" type="primary" @click="openAdd">+ 新增代码项</NButton>
        </template>
        <div class="flex flex-col gap-12px">
          <div class="flex flex-wrap items-center gap-8px">
            <NInput
              v-model:value="filters.keyword"
              size="small"
              clearable
              placeholder="关键字：code / 中英文描述 / sub_type"
              class="w-240px"
              @keyup.enter="loadList"
            />
            <NSelect
              v-model:value="filters.projectId"
              size="small"
              clearable
              placeholder="所属项目"
              :options="projectIdOptions"
              class="w-150px"
              @update:value="loadList"
            />
            <NSelect
              v-model:value="filters.status"
              size="small"
              clearable
              placeholder="状态"
              :options="statusOptions"
              class="w-120px"
              @update:value="loadList"
            />
            <NButton size="small" type="primary" secondary @click="loadList">查询</NButton>
            <NButton size="small" @click="resetFilters">重置</NButton>
          </div>

          <NDataTable
            size="small"
            :columns="columns"
            :data="rows"
            :loading="loading"
            :row-key="(r: CommonCodeItem) => r.projectId + '|' + r.type + '|' + r.code"
            :scroll-x="960"
            striped
          />
        </div>
      </NCard>
    </div>

    <!-- 新增分组弹窗 -->
    <NModal v-model:show="groupModalVisible" preset="card" title="新增代码分组" class="w-420px">
      <NForm label-placement="top" size="small">
        <NFormItem label="分组代码 (type)" required>
          <NInput v-model:value="newGroupType" placeholder="例如 DUTY_SHIFT（仅字母、数字、下划线）" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-8px">
          <NButton size="small" @click="groupModalVisible = false">取消</NButton>
          <NButton size="small" type="primary" @click="confirmAddGroup">确定</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增/编辑代码项弹窗 -->
    <NModal v-model:show="modalVisible" preset="card" :title="isEdit ? '编辑代码项' : '新增代码项'" class="w-600px">
      <NForm label-placement="top" size="small">
        <div class="grid grid-cols-1 gap-x-12px sm:grid-cols-2">
          <NFormItem label="所属项目 (project_id)" required>
            <NSelect
              v-model:value="formModel.projectId"
              :options="projectIdOptions"
              filterable
              tag
              :disabled="isEdit"
            />
          </NFormItem>
          <NFormItem label="代码分组 (type)" required>
            <NInput v-model:value="formModel.type" :disabled="isEdit" placeholder="例如 COUNTRY_CODE" />
          </NFormItem>
          <NFormItem label="代码值 (code)" required>
            <NInput v-model:value="formModel.code" :disabled="isEdit" placeholder="例如 JP" />
          </NFormItem>
          <NFormItem label="子级分组 (sub_type)">
            <NSelect
              v-model:value="formModel.subType"
              :options="subTypeOptions"
              clearable
              filterable
              tag
              placeholder="可留空"
            />
          </NFormItem>
          <NFormItem label="中文描述 (cn_description)">
            <NInput v-model:value="formModel.cnDescription" placeholder="例如 日本" />
          </NFormItem>
          <NFormItem label="英文描述 (en_description)">
            <NInput v-model:value="formModel.enDescription" placeholder="例如 Japan" />
          </NFormItem>
          <NFormItem label="排序 (sort)">
            <NInputNumber v-model:value="formModel.sort" class="w-full" />
          </NFormItem>
          <NFormItem label="状态 (status)">
            <NSelect v-model:value="formModel.status" :options="statusOptions" />
          </NFormItem>
        </div>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-8px">
          <NButton size="small" @click="modalVisible = false">取消</NButton>
          <NButton size="small" type="primary" :loading="saving" @click="handleSave">保存</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>
