<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import { NButton, NSpace, NSwitch, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import { fetchGetCommonCodeOptions } from '@/service/api/common-code';
import {
  fetchAddProject,
  fetchDeleteProject,
  fetchGetProjectList,
  fetchToggleProjectEnabled,
  fetchUpdateProject,
  toEnabledBool
} from '@/service/api/project-list';
import type { ProjectListItem } from '@/service/api/project-list';
import { getCountryLabel, useProjectContextStore } from '@/store/modules/project-context';
import ProjectConfigWorkspace from './modules/project-config-workspace.vue';

defineOptions({ name: 'ProjectManageProjectList' });

const message = useMessage();
const projectContext = useProjectContextStore();

const mode = ref<'list' | 'config'>('list');
const loading = ref(false);
const rows = ref<ProjectListItem[]>([]);

const filters = reactive({
  keyword: '',
  countryCode: null as string | null,
  enabled: null as string | null
});

const countryOptions = ref<SelectOption[]>([
  { label: '中国 (CN)', value: 'CN' },
  { label: '孟加拉国 (BD)', value: 'BD' },
  { label: '新加坡 (SG)', value: 'SG' },
  { label: '美国 (US)', value: 'US' }
]);

async function loadCountryOptions() {
  const { data } = await fetchGetCommonCodeOptions('COUNTRY_CODE');
  if (data.length > 0) {
    countryOptions.value = data.map(x => ({
      label: `${x.cnDescription || x.enDescription || x.code} (${x.code})`,
      value: x.code
    }));
  }
}

const enabledOptions: SelectOption[] = [
  { label: '已启用', value: 'true' },
  { label: '已停用', value: 'false' }
];

async function loadList() {
  loading.value = true;
  try {
    const { data } = await fetchGetProjectList({
      keyword: filters.keyword.trim() || undefined,
      countryCode: filters.countryCode || undefined,
      enabled: filters.enabled || undefined
    });
    rows.value = data;
  } finally {
    loading.value = false;
  }
}

// Add/Edit modal
const formModalVisible = ref(false);
const formSaving = ref(false);
const isEdit = ref(false);
const formModel = reactive({
  projectId: '',
  projectName: '',
  countryCode: 'CN',
  serviceIp: '',
  enabled: true
});

function openAdd() {
  isEdit.value = false;
  Object.assign(formModel, {
    projectId: '',
    projectName: '',
    countryCode: 'CN',
    serviceIp: '',
    enabled: true
  });
  formModalVisible.value = true;
}

function openEdit(row: ProjectListItem) {
  isEdit.value = true;
  Object.assign(formModel, {
    projectId: row.projectId,
    projectName: row.projectName,
    countryCode: row.countryCode || 'CN',
    serviceIp: row.serviceIp || '',
    enabled: toEnabledBool(row.enabled)
  });
  formModalVisible.value = true;
}

async function submitForm() {
  if (!formModel.projectId.trim() || !formModel.projectName.trim()) {
    message.warning('请填写项目编码和项目名称');
    return;
  }
  formSaving.value = true;
  try {
    const res = isEdit.value
      ? await fetchUpdateProject({ ...formModel })
      : await fetchAddProject({
          projectId: formModel.projectId.trim(),
          projectName: formModel.projectName.trim(),
          countryCode: formModel.countryCode,
          serviceIp: formModel.serviceIp.trim(),
          enabled: formModel.enabled
        });
    if (!res.error) {
      message.success(isEdit.value ? '项目信息已更新' : '项目创建成功');
      formModalVisible.value = false;
      await Promise.all([loadList(), projectContext.refreshProjects(true)]);
    }
  } finally {
    formSaving.value = false;
  }
}

async function handleToggle(row: ProjectListItem, val: boolean) {
  const { error } = await fetchToggleProjectEnabled({ projectId: row.projectId, enabled: val });
  if (!error) {
    row.enabled = val;
    message.success(val ? '已启用项目' : '已停用项目');
    projectContext.refreshProjects(true);
  }
}

// Delete modal
const deleteModalVisible = ref(false);
const deleteTarget = ref<ProjectListItem | null>(null);
const deleteCascade = ref(false);
const deleteLoading = ref(false);

function openDelete(row: ProjectListItem) {
  deleteTarget.value = row;
  deleteCascade.value = false;
  deleteModalVisible.value = true;
}

async function confirmDelete() {
  if (!deleteTarget.value) return;
  deleteLoading.value = true;
  try {
    const { error } = await fetchDeleteProject({
      projectId: deleteTarget.value.projectId,
      cascade: deleteCascade.value
    });
    if (!error) {
      message.success('项目已删除');
      deleteModalVisible.value = false;
      await Promise.all([loadList(), projectContext.refreshProjects(true)]);
    }
  } finally {
    deleteLoading.value = false;
  }
}

function openConfig(row: ProjectListItem) {
  projectContext.setActiveProject(row.projectId);
  mode.value = 'config';
}

const columns: DataTableColumns<ProjectListItem> = [
  { title: '项目编码', key: 'projectId', width: 130, fixed: 'left' },
  { title: '项目名称', key: 'projectName', width: 180 },
  {
    title: '所属国家',
    key: 'countryCode',
    width: 140,
    render: row => h(NTag, { size: 'small', type: 'info', bordered: false }, () => getCountryLabel(row.countryCode))
  },
  { title: '服务 IP', key: 'serviceIp', width: 140 },
  {
    title: '状态',
    key: 'enabled',
    width: 90,
    render: row =>
      h(NSwitch, {
        value: row.enabled,
        size: 'small',
        onUpdateValue: (v: boolean) => handleToggle(row, v)
      })
  },
  {
    title: '配置子表汇总',
    key: 'counts',
    minWidth: 320,
    render: row => {
      const c = row.counts;
      const items = [
        `环境 ${c.env}`,
        `服务器 ${c.server}`,
        `服务 ${c.service}`,
        `Git ${c.git}`,
        `CBS ${c.cbs}`,
        `DB ${c.dbParam}`,
        `PMS ${c.pmsParam}`,
        `假期表 ${c.holidaySheet}`
      ];
      return h(NSpace, { size: [4, 4], wrap: true }, () =>
        items.map(text => h(NTag, { size: 'tiny', bordered: false }, () => text))
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 6 }, () => [
        h(NButton, { size: 'tiny', type: 'primary', onClick: () => openConfig(row) }, () => '配置管理'),
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) }, () => '编辑'),
        h(NButton, { size: 'tiny', quaternary: true, type: 'error', onClick: () => openDelete(row) }, () => '删除')
      ])
  }
];

onMounted(() => {
  loadCountryOptions();
  loadList();
});
</script>

<template>
  <div class="h-full flex-col-stretch gap-12px">
    <ProjectConfigWorkspace v-if="mode === 'config'" @back="mode = 'list'" @changed="loadList" />

    <NCard v-else title="项目清单" :bordered="false" class="h-full card-wrapper">
      <template #header-extra>
        <NButton type="primary" size="small" @click="openAdd">+ 新建项目</NButton>
      </template>

      <div class="mb-12px flex-y-center flex-wrap gap-10px">
        <NInput
          v-model:value="filters.keyword"
          placeholder="搜索项目编码 / 名称 / IP"
          clearable
          size="small"
          class="w-240px"
          @keyup.enter="loadList"
        />
        <NSelect
          v-model:value="filters.countryCode"
          :options="countryOptions"
          clearable
          placeholder="所属国家"
          size="small"
          class="w-160px"
          @update:value="loadList"
        />
        <NSelect
          v-model:value="filters.enabled"
          :options="enabledOptions"
          clearable
          placeholder="启用状态"
          size="small"
          class="w-130px"
          @update:value="loadList"
        />
        <NButton size="small" type="primary" ghost @click="loadList">查询</NButton>
      </div>

      <NDataTable
        :columns="columns"
        :data="rows"
        :loading="loading"
        :row-key="r => r.projectId"
        :scroll-x="1160"
        size="small"
      />
    </NCard>

    <NModal v-model:show="formModalVisible" preset="card" :title="isEdit ? '编辑项目' : '新建项目'" class="w-520px">
      <NForm :model="formModel" label-placement="left" label-width="96">
        <NFormItem label="项目编码" required>
          <NInput v-model:value="formModel.projectId" placeholder="如 CBS-BD / OMS-CN" />
        </NFormItem>
        <NFormItem label="项目名称" required>
          <NInput v-model:value="formModel.projectName" placeholder="项目中文或英文名称" />
        </NFormItem>
        <NFormItem label="所属国家" required>
          <NSelect v-model:value="formModel.countryCode" :options="countryOptions" filterable tag />
        </NFormItem>
        <NFormItem label="服务 IP">
          <NInput v-model:value="formModel.serviceIp" placeholder="可选，如 10.0.0.1" />
        </NFormItem>
        <NFormItem label="启用状态">
          <NSwitch v-model:value="formModel.enabled" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-8px">
          <NButton @click="formModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="formSaving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="deleteModalVisible" preset="card" title="确认删除项目" class="w-480px">
      <div v-if="deleteTarget" class="flex-col gap-10px">
        <p>
          确认删除项目
          <strong>{{ deleteTarget.projectId }}（{{ deleteTarget.projectName }}）</strong>
          吗？
        </p>
        <NAlert v-if="deleteTarget.counts.total > 0" type="warning" :bordered="false">
          该项目目前存在 {{ deleteTarget.counts.total }} 条关联配置/假期表记录。若需一并删除，请勾选级联删除。
        </NAlert>
        <NCheckbox v-if="deleteTarget.counts.total > 0" v-model:checked="deleteCascade">
          同时级联删除所有关联配置子表与项目假期表数据
        </NCheckbox>
      </div>
      <template #footer>
        <div class="flex justify-end gap-8px">
          <NButton @click="deleteModalVisible = false">取消</NButton>
          <NButton
            type="error"
            :loading="deleteLoading"
            :disabled="Boolean(deleteTarget && deleteTarget.counts.total > 0 && !deleteCascade)"
            @click="confirmDelete"
          >
            确认删除
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>
