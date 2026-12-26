<script setup lang="ts">
import { computed, h, reactive, ref, watch } from 'vue';
import { NButton, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import { fetchGetCommonCodeOptions } from '@/service/api/common-code';
import {
  fetchDeleteCbs,
  fetchDeleteDbParam,
  fetchDeleteLegacyService,
  fetchDeleteLogPath,
  fetchDeletePmsParam,
  fetchDeleteProjectEnv,
  fetchDeleteProjectGit,
  fetchDeleteProjectServer,
  fetchDeleteProjectService,
  fetchGetCbsList,
  fetchGetDbParam,
  fetchGetLegacyServiceList,
  fetchGetLogPathList,
  fetchGetPmsParam,
  fetchGetProjectEnvList,
  fetchGetProjectGitList,
  fetchGetProjectServerList,
  fetchGetProjectServiceList,
  fetchSaveCbs,
  fetchSaveDbParam,
  fetchSaveLegacyService,
  fetchSaveLogPath,
  fetchSavePmsParam,
  fetchSaveProjectEnv,
  fetchSaveProjectGit,
  fetchSaveProjectServer,
  fetchSaveProjectService
} from '@/service/api/project-list';
import type {
  CbsItem,
  DbParamItem,
  EnvItem,
  GitItem,
  LegacyServiceItem,
  LogPathItem,
  PmsParamItem,
  ServerItem,
  ServiceItem
} from '@/service/api/project-list';
import { getCountryLabel, useProjectContextStore } from '@/store/modules/project-context';

defineOptions({ name: 'ProjectConfigWorkspace' });

const serviceTypeOptions = ref<SelectOption[]>([
  { label: '01 - CBS', value: '01' },
  { label: '02 - Branch', value: '02' },
  { label: '03 - Report', value: '03' },
  { label: '04 - Peripheral', value: '04' },
  { label: '05 - EBanking', value: '05' }
]);

const serviceMethodOptions = ref<SelectOption[]>([
  { label: '01 - socket', value: '01' },
  { label: '02 - ssh', value: '02' }
]);

async function loadCommonCodeEnums() {
  const [stRes, smRes] = await Promise.all([
    fetchGetCommonCodeOptions('SERVICE_TYPE'),
    fetchGetCommonCodeOptions('SERVICE_METHOD')
  ]);
  if (stRes.data.length > 0) {
    serviceTypeOptions.value = stRes.data.map(x => ({
      label: `${x.code} - ${x.cnDescription || x.enDescription || x.code}`,
      value: x.code
    }));
  }
  if (smRes.data.length > 0) {
    serviceMethodOptions.value = smRes.data.map(x => ({
      label: `${x.code} - ${x.cnDescription || x.enDescription || x.code}`,
      value: x.code
    }));
  }
}
loadCommonCodeEnums();

const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'changed'): void;
}>();

const message = useMessage();
const projectContext = useProjectContextStore();

const currentProjectId = computed(() => projectContext.activeProject?.projectId || '');
const activeTab = ref('env');
const loading = ref(false);

// Data lists
const envList = ref<EnvItem[]>([]);
const serverList = ref<ServerItem[]>([]);
const serviceList = ref<ServiceItem[]>([]);
const gitList = ref<GitItem[]>([]);
const legacyList = ref<LegacyServiceItem[]>([]);
const logPathList = ref<LogPathItem[]>([]);
const cbsList = ref<CbsItem[]>([]);

// Filters
const serverEnvFilter = ref<string | null>(null);
const serviceEnvFilter = ref<string | null>(null);
const cbsEnvFilter = ref<string | null>(null);

// Reveal toggles for sensitive data
const gitReveal = ref(false);
const dbReveal = ref(false);
const pmsReveal = ref(false);

// Single-record forms
const dbForm = reactive<DbParamItem>({
  projectId: '',
  databaseIp: '',
  databasePort: 3306,
  databaseName: '',
  databaseUser: '',
  databasePassword: ''
});

const pmsForm = reactive<PmsParamItem>({
  projectId: '',
  pmsUrl: '',
  pmsAccount: '',
  pmsPassword: '',
  pmsKey: '',
  pmsCode: '',
  pmsProjectId: '',
  notifyEmailHost: '',
  notifyEmailPort: 465,
  notifyEmailUser: '',
  notifyEmailPassword: '',
  notifyEmailTo: '',
  notifyWecomUrl: ''
});

const envOptions = computed<SelectOption[]>(() =>
  envList.value.map(e => ({ label: `${e.envId}（${e.envName || e.envType}）`, value: e.envId }))
);

async function loadTab(tab: string) {
  const pid = currentProjectId.value;
  if (!pid) return;
  loading.value = true;
  try {
    if (tab === 'env') {
      const { data } = await fetchGetProjectEnvList(pid);
      envList.value = data;
    } else if (tab === 'server') {
      if (!envList.value.length) {
        const envRes = await fetchGetProjectEnvList(pid);
        envList.value = envRes.data;
      }
      const { data } = await fetchGetProjectServerList(pid, serverEnvFilter.value || undefined);
      serverList.value = data;
    } else if (tab === 'service') {
      if (!envList.value.length) {
        const envRes = await fetchGetProjectEnvList(pid);
        envList.value = envRes.data;
      }
      const { data } = await fetchGetProjectServiceList(pid, serviceEnvFilter.value || undefined);
      serviceList.value = data;
    } else if (tab === 'git') {
      const { data } = await fetchGetProjectGitList(pid, gitReveal.value);
      gitList.value = data;
    } else if (tab === 'legacy') {
      const { data } = await fetchGetLegacyServiceList(pid);
      legacyList.value = data;
    } else if (tab === 'logPath') {
      const { data } = await fetchGetLogPathList(pid);
      logPathList.value = data;
    } else if (tab === 'cbs') {
      if (!envList.value.length) {
        const envRes = await fetchGetProjectEnvList(pid);
        envList.value = envRes.data;
      }
      const { data } = await fetchGetCbsList(pid, cbsEnvFilter.value || undefined);
      cbsList.value = data;
    } else if (tab === 'dbParam') {
      const { data } = await fetchGetDbParam(pid, dbReveal.value);
      Object.assign(dbForm, {
        id: data?.id,
        projectId: pid,
        databaseIp: data?.databaseIp || '',
        databasePort: data?.databasePort ?? 3306,
        databaseName: data?.databaseName || '',
        databaseUser: data?.databaseUser || '',
        databasePassword: data?.databasePassword || '',
        hasDatabasePassword: data?.hasDatabasePassword
      });
    } else if (tab === 'pmsParam') {
      const { data } = await fetchGetPmsParam(pid, pmsReveal.value);
      Object.assign(pmsForm, {
        id: data?.id,
        projectId: pid,
        pmsUrl: data?.pmsUrl || '',
        pmsAccount: data?.pmsAccount || '',
        pmsPassword: data?.pmsPassword || '',
        hasPmsPassword: data?.hasPmsPassword,
        pmsKey: data?.pmsKey || '',
        hasPmsKey: data?.hasPmsKey,
        pmsCode: data?.pmsCode || '',
        hasPmsCode: data?.hasPmsCode,
        pmsProjectId: data?.pmsProjectId || '',
        notifyEmailHost: data?.notifyEmailHost || '',
        notifyEmailPort: data?.notifyEmailPort ?? 465,
        notifyEmailUser: data?.notifyEmailUser || '',
        notifyEmailPassword: data?.notifyEmailPassword || '',
        hasNotifyEmailPassword: data?.hasNotifyEmailPassword,
        notifyEmailTo: data?.notifyEmailTo || '',
        notifyWecomUrl: data?.notifyWecomUrl || '',
        hasNotifyWecomUrl: data?.hasNotifyWecomUrl
      });
    }
  } finally {
    loading.value = false;
  }
}

watch(
  [currentProjectId, activeTab],
  () => {
    envList.value = [];
    loadTab(activeTab.value);
  },
  { immediate: true }
);

// Generic modal state for table tabs
const modalVisible = ref(false);
const modalKind = ref<'env' | 'server' | 'service' | 'git' | 'legacy' | 'logPath' | 'cbs'>('env');
const modalSaving = ref(false);
const editRow = ref<Record<string, any>>({});

function openModal(kind: typeof modalKind.value, row?: Record<string, any>) {
  modalKind.value = kind;
  const pid = currentProjectId.value;
  if (row) {
    editRow.value = { ...row, projectId: pid };
  } else if (kind === 'env') {
    editRow.value = { projectId: pid, envId: '', envName: '', envType: 'TEST', envDesc: '' };
  } else if (kind === 'server') {
    editRow.value = {
      projectId: pid,
      envId: envList.value[0]?.envId || '',
      serverId: '',
      serverName: '',
      serverHost: '',
      serverPort: 22,
      sshUser: 'root',
      sshAuthType: 'KEY',
      sshKeyPath: '',
      isGateway: 0,
      gatewayServerId: '',
      serverDesc: '',
      status: 1
    };
  } else if (kind === 'service') {
    editRow.value = {
      projectId: pid,
      envId: envList.value[0]?.envId || '',
      serverId: '',
      serviceCode: '',
      serviceName: '',
      serviceType: 'JAVA',
      gitCode: '',
      deployPath: '',
      logPath: '',
      logFilePattern: '*.log',
      logFormat: 'TEXT',
      healthCheckUrl: '',
      healthCheckCmd: '',
      startCmd: '',
      stopCmd: '',
      restartCmd: '',
      servicePort: null,
      status: 1,
      serviceDesc: ''
    };
  } else if (kind === 'git') {
    editRow.value = {
      projectId: pid,
      gitCode: '',
      gitName: '',
      gitType: 'GITLAB',
      gitUrl: '',
      defaultBranch: 'master',
      authType: 'TOKEN',
      accessToken: '',
      sshKeyPath: '',
      localCachePath: '',
      gitDesc: '',
      status: 1
    };
  } else if (kind === 'legacy') {
    editRow.value = { projectId: pid, serviceName: '', gitUrl: '', serviceLogPath: '', serviceType: '' };
  } else if (kind === 'logPath') {
    editRow.value = { projectId: pid, env: envList.value[0]?.envId || '', serviceType: '', logPath: '' };
  } else if (kind === 'cbs') {
    editRow.value = { projectId: pid, env: envList.value[0]?.envId || '', paramKey: '', paramValue: '', paramDesc: '' };
  }
  modalVisible.value = true;
}

async function saveModal() {
  modalSaving.value = true;
  try {
    const payload = { ...editRow.value, projectId: currentProjectId.value };
    let res: { error: unknown };
    if (modalKind.value === 'env') res = await fetchSaveProjectEnv(payload as EnvItem);
    else if (modalKind.value === 'server') res = await fetchSaveProjectServer(payload as ServerItem);
    else if (modalKind.value === 'service') res = await fetchSaveProjectService(payload as ServiceItem);
    else if (modalKind.value === 'git') res = await fetchSaveProjectGit(payload as GitItem);
    else if (modalKind.value === 'legacy') res = await fetchSaveLegacyService(payload as LegacyServiceItem);
    else if (modalKind.value === 'logPath') res = await fetchSaveLogPath(payload as LogPathItem);
    else res = await fetchSaveCbs(payload as CbsItem);

    if (!res.error) {
      message.success('保存成功');
      modalVisible.value = false;
      await loadTab(activeTab.value);
      emit('changed');
    }
  } finally {
    modalSaving.value = false;
  }
}

async function handleDelete(kind: typeof modalKind.value, id: number) {
  let res: { data?: any; error: unknown };
  if (kind === 'env') res = await fetchDeleteProjectEnv({ id });
  else if (kind === 'server') res = await fetchDeleteProjectServer({ id });
  else if (kind === 'service') res = await fetchDeleteProjectService({ id });
  else if (kind === 'git') res = await fetchDeleteProjectGit({ id });
  else if (kind === 'legacy') res = await fetchDeleteLegacyService({ id });
  else if (kind === 'logPath') res = await fetchDeleteLogPath({ id });
  else res = await fetchDeleteCbs({ id });

  if (!res.error) {
    message.success('删除成功');
    await loadTab(activeTab.value);
    emit('changed');
  }
}

async function saveDbParam() {
  loading.value = true;
  try {
    const { error } = await fetchSaveDbParam({ ...dbForm, projectId: currentProjectId.value });
    if (!error) {
      message.success('数据库参数已保存');
      await loadTab('dbParam');
      emit('changed');
    }
  } finally {
    loading.value = false;
  }
}

async function deleteDbParam() {
  if (!dbForm.id) return;
  const { error } = await fetchDeleteDbParam({ id: dbForm.id });
  if (!error) {
    message.success('已清除数据库参数');
    await loadTab('dbParam');
    emit('changed');
  }
}

async function savePmsParam() {
  loading.value = true;
  try {
    const { error } = await fetchSavePmsParam({ ...pmsForm, projectId: currentProjectId.value });
    if (!error) {
      message.success('PMS 与通知参数已保存');
      await loadTab('pmsParam');
      emit('changed');
    }
  } finally {
    loading.value = false;
  }
}

async function deletePmsParam() {
  if (!pmsForm.id) return;
  const { error } = await fetchDeletePmsParam({ id: pmsForm.id });
  if (!error) {
    message.success('已清除 PMS 参数');
    await loadTab('pmsParam');
    emit('changed');
  }
}

function actionCol<T extends { id?: number }>(kind: typeof modalKind.value): DataTableColumns<T>[number] {
  return {
    title: '操作',
    key: 'actions',
    width: 130,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 6 }, () => [
        h(
          NButton,
          { size: 'tiny', type: 'primary', quaternary: true, onClick: () => openModal(kind, row) },
          () => '编辑'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => row.id && handleDelete(kind, row.id) },
          {
            trigger: () => h(NButton, { size: 'tiny', type: 'error', quaternary: true }, () => '删除'),
            default: () => '确认删除该配置记录吗？'
          }
        )
      ])
  };
}

const envCols: DataTableColumns<EnvItem> = [
  { title: '环境ID', key: 'envId', width: 120 },
  { title: '环境名称', key: 'envName', width: 160 },
  {
    title: '类型',
    key: 'envType',
    width: 100,
    render: r => h(NTag, { size: 'small', bordered: false }, () => r.envType)
  },
  {
    title: '关联引用',
    key: 'refs',
    width: 210,
    render: r =>
      h(NSpace, { size: 4 }, () => [
        h(NTag, { size: 'small', type: 'info', bordered: false }, () => `服务器 ${r.serverCount ?? 0}`),
        h(NTag, { size: 'small', type: 'success', bordered: false }, () => `服务 ${r.serviceCount ?? 0}`),
        h(NTag, { size: 'small', type: 'warning', bordered: false }, () => `CBS ${r.cbsCount ?? 0}`)
      ])
  },
  { title: '说明', key: 'envDesc', ellipsis: { tooltip: true } },
  actionCol<EnvItem>('env')
];

const serverCols: DataTableColumns<ServerItem> = [
  { title: '环境', key: 'envId', width: 100 },
  { title: '服务器ID', key: 'serverId', width: 140 },
  { title: '名称', key: 'serverName', width: 150 },
  { title: '主机:端口', key: 'host', width: 170, render: r => `${r.serverHost}:${r.serverPort}` },
  { title: 'SSH用户', key: 'sshUser', width: 100 },
  { title: '认证', key: 'sshAuthType', width: 90 },
  { title: '网关', key: 'isGateway', width: 70, render: r => (r.isGateway ? '是' : '否') },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: r => h(NTag, { size: 'small', type: r.status ? 'success' : 'default' }, () => (r.status ? '启用' : '停用'))
  },
  actionCol<ServerItem>('server')
];

const serviceCols: DataTableColumns<ServiceItem> = [
  { title: '环境', key: 'envId', width: 90 },
  { title: '服务器', key: 'serverId', width: 120 },
  { title: '服务编码', key: 'serviceCode', width: 140 },
  { title: '服务名', key: 'serviceName', width: 150 },
  { title: '类型', key: 'serviceType', width: 90 },
  { title: '端口', key: 'servicePort', width: 80 },
  { title: '部署路径', key: 'deployPath', ellipsis: { tooltip: true } },
  { title: '日志路径', key: 'logPath', ellipsis: { tooltip: true } },
  actionCol<ServiceItem>('service')
];

const gitCols: DataTableColumns<GitItem> = [
  { title: '仓库编码', key: 'gitCode', width: 130 },
  { title: '仓库名', key: 'gitName', width: 150 },
  { title: '类型', key: 'gitType', width: 90 },
  { title: '仓库地址', key: 'gitUrl', ellipsis: { tooltip: true } },
  { title: '默认分支', key: 'defaultBranch', width: 110 },
  { title: 'Token', key: 'accessToken', width: 130, ellipsis: { tooltip: true } },
  actionCol<GitItem>('git')
];

const legacyCols: DataTableColumns<LegacyServiceItem> = [
  { title: '服务名', key: 'serviceName', width: 180 },
  { title: '服务类型', key: 'serviceType', width: 120 },
  { title: 'Git URL', key: 'gitUrl', ellipsis: { tooltip: true } },
  { title: '日志路径', key: 'serviceLogPath', ellipsis: { tooltip: true } },
  actionCol<LegacyServiceItem>('legacy')
];

const logPathCols: DataTableColumns<LogPathItem> = [
  { title: '环境', key: 'env', width: 120 },
  { title: '服务类型', key: 'serviceType', width: 150 },
  { title: '日志路径', key: 'logPath', ellipsis: { tooltip: true } },
  actionCol<LogPathItem>('logPath')
];

const cbsCols: DataTableColumns<CbsItem> = [
  { title: '环境', key: 'env', width: 110 },
  { title: '参数键', key: 'paramKey', width: 200 },
  { title: '参数值', key: 'paramValue', ellipsis: { tooltip: true } },
  { title: '说明', key: 'paramDesc', ellipsis: { tooltip: true } },
  actionCol<CbsItem>('cbs')
];

const modalTitleMap: Record<typeof modalKind.value, string> = {
  env: '环境配置',
  server: '服务器配置',
  service: '服务配置',
  git: 'Git 仓库配置',
  legacy: '旧版服务清单',
  logPath: '服务日志路径',
  cbs: 'CBS 参数配置'
};
</script>

<template>
  <NCard :bordered="false" class="h-full card-wrapper">
    <template #header>
      <div class="flex-y-center gap-12px">
        <NButton size="small" quaternary @click="emit('back')">← 返回项目清单</NButton>
        <span class="text-16px font-600">
          项目配置管理：{{ projectContext.activeProject?.projectId }}（{{ projectContext.activeProject?.projectName }}）
        </span>
        <NTag size="small" type="info" :bordered="false">
          {{ getCountryLabel(projectContext.activeProject?.countryCode) }}
        </NTag>
      </div>
    </template>
    <template #header-extra>
      <span class="text-12px text-#64748b">切换顶部「当前项目」可即时切换此处 9 张配置子表</span>
    </template>

    <NTabs v-model:value="activeTab" type="line" animated>
      <NTabPane name="env" tab="1. 环境配置">
        <div class="mb-12px flex justify-end">
          <NButton type="primary" size="small" @click="openModal('env')">+ 新增环境</NButton>
        </div>
        <NDataTable :columns="envCols" :data="envList" :loading="loading" :row-key="r => r.id" size="small" />
      </NTabPane>

      <NTabPane name="server" tab="2. 服务器">
        <div class="mb-12px flex-y-center justify-between">
          <NSelect
            v-model:value="serverEnvFilter"
            :options="envOptions"
            clearable
            placeholder="按环境筛选"
            size="small"
            class="w-220px"
            @update:value="loadTab('server')"
          />
          <NButton type="primary" size="small" @click="openModal('server')">+ 新增服务器</NButton>
        </div>
        <NDataTable
          :columns="serverCols"
          :data="serverList"
          :loading="loading"
          :row-key="r => r.id"
          size="small"
          :scroll-x="960"
        />
      </NTabPane>

      <NTabPane name="service" tab="3. 服务配置">
        <div class="mb-12px flex-y-center justify-between">
          <NSelect
            v-model:value="serviceEnvFilter"
            :options="envOptions"
            clearable
            placeholder="按环境筛选"
            size="small"
            class="w-220px"
            @update:value="loadTab('service')"
          />
          <NButton type="primary" size="small" @click="openModal('service')">+ 新增服务</NButton>
        </div>
        <NDataTable
          :columns="serviceCols"
          :data="serviceList"
          :loading="loading"
          :row-key="r => r.id"
          size="small"
          :scroll-x="1100"
        />
      </NTabPane>

      <NTabPane name="git" tab="4. Git 仓库">
        <div class="mb-12px flex-y-center justify-between">
          <NSpace align="center">
            <NSwitch v-model:value="gitReveal" size="small" @update:value="loadTab('git')" />
            <span class="text-12px text-#64748b">显示敏感 Token（编辑时留空或保留掩码将保持原值不变）</span>
          </NSpace>
          <NButton type="primary" size="small" @click="openModal('git')">+ 新增仓库</NButton>
        </div>
        <NDataTable :columns="gitCols" :data="gitList" :loading="loading" :row-key="r => r.id" size="small" />
      </NTabPane>

      <NTabPane name="legacy" tab="5. 旧版服务清单">
        <div class="mb-12px flex justify-end">
          <NButton type="primary" size="small" @click="openModal('legacy')">+ 新增记录</NButton>
        </div>
        <NDataTable :columns="legacyCols" :data="legacyList" :loading="loading" :row-key="r => r.id" size="small" />
      </NTabPane>

      <NTabPane name="logPath" tab="6. 日志路径">
        <div class="mb-12px flex justify-end">
          <NButton type="primary" size="small" @click="openModal('logPath')">+ 新增日志路径</NButton>
        </div>
        <NDataTable :columns="logPathCols" :data="logPathList" :loading="loading" :row-key="r => r.id" size="small" />
      </NTabPane>

      <NTabPane name="cbs" tab="7. CBS 参数">
        <div class="mb-12px flex-y-center justify-between">
          <NSelect
            v-model:value="cbsEnvFilter"
            :options="envOptions"
            clearable
            placeholder="按环境筛选"
            size="small"
            class="w-220px"
            @update:value="loadTab('cbs')"
          />
          <NButton type="primary" size="small" @click="openModal('cbs')">+ 新增参数</NButton>
        </div>
        <NDataTable :columns="cbsCols" :data="cbsList" :loading="loading" :row-key="r => r.id" size="small" />
      </NTabPane>

      <NTabPane name="dbParam" tab="8. 数据库参数">
        <div class="max-w-680px">
          <div class="mb-12px flex-y-center justify-between">
            <NSpace align="center">
              <NSwitch v-model:value="dbReveal" size="small" @update:value="loadTab('dbParam')" />
              <span class="text-12px text-#64748b">显示密码明文（留空或保留掩码 •••••••• 保存时不覆盖原密码）</span>
            </NSpace>
            <NPopconfirm v-if="dbForm.id" @positive-click="deleteDbParam">
              <template #trigger>
                <NButton size="small" type="error" quaternary>清除配置</NButton>
              </template>
              确认清除当前项目的数据库参数配置？
            </NPopconfirm>
          </div>
          <NForm :model="dbForm" label-placement="left" label-width="110">
            <NFormItem label="数据库 IP">
              <NInput v-model:value="dbForm.databaseIp" placeholder="例如 10.0.0.10" />
            </NFormItem>
            <NFormItem label="端口">
              <NInputNumber v-model:value="dbForm.databasePort" :min="1" :max="65535" class="w-full" />
            </NFormItem>
            <NFormItem label="库名"><NInput v-model:value="dbForm.databaseName" /></NFormItem>
            <NFormItem label="用户名"><NInput v-model:value="dbForm.databaseUser" /></NFormItem>
            <NFormItem label="密码">
              <NInput
                v-model:value="dbForm.databasePassword"
                :type="dbReveal ? 'text' : 'password'"
                show-password-on="click"
                placeholder="留空或保留掩码则不修改原密码"
              />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" :loading="loading" @click="saveDbParam">保存数据库参数</NButton>
            </NFormItem>
          </NForm>
        </div>
      </NTabPane>

      <NTabPane name="pmsParam" tab="9. PMS 与通知参数">
        <div class="max-w-760px">
          <div class="mb-12px flex-y-center justify-between">
            <NSpace align="center">
              <NSwitch v-model:value="pmsReveal" size="small" @update:value="loadTab('pmsParam')" />
              <span class="text-12px text-#64748b">显示敏感凭据（留空或保留掩码保存时不覆盖原值）</span>
            </NSpace>
            <NPopconfirm v-if="pmsForm.id" @positive-click="deletePmsParam">
              <template #trigger>
                <NButton size="small" type="error" quaternary>清除配置</NButton>
              </template>
              确认清除当前项目的 PMS 与通知参数？
            </NPopconfirm>
          </div>
          <NForm :model="pmsForm" label-placement="left" label-width="130">
            <NGrid :cols="2" :x-gap="16">
              <NFormItemGi label="PMS URL"><NInput v-model:value="pmsForm.pmsUrl" /></NFormItemGi>
              <NFormItemGi label="PMS 项目 ID"><NInput v-model:value="pmsForm.pmsProjectId" /></NFormItemGi>
              <NFormItemGi label="PMS 账号"><NInput v-model:value="pmsForm.pmsAccount" /></NFormItemGi>
              <NFormItemGi label="PMS 密码">
                <NInput
                  v-model:value="pmsForm.pmsPassword"
                  :type="pmsReveal ? 'text' : 'password'"
                  show-password-on="click"
                />
              </NFormItemGi>
              <NFormItemGi label="PMS Key">
                <NInput
                  v-model:value="pmsForm.pmsKey"
                  :type="pmsReveal ? 'text' : 'password'"
                  show-password-on="click"
                />
              </NFormItemGi>
              <NFormItemGi label="PMS Code">
                <NInput
                  v-model:value="pmsForm.pmsCode"
                  :type="pmsReveal ? 'text' : 'password'"
                  show-password-on="click"
                />
              </NFormItemGi>
              <NFormItemGi label="SMTP 主机"><NInput v-model:value="pmsForm.notifyEmailHost" /></NFormItemGi>
              <NFormItemGi label="SMTP 端口">
                <NInputNumber v-model:value="pmsForm.notifyEmailPort" class="w-full" />
              </NFormItemGi>
              <NFormItemGi label="发件邮箱"><NInput v-model:value="pmsForm.notifyEmailUser" /></NFormItemGi>
              <NFormItemGi label="邮箱授权码">
                <NInput
                  v-model:value="pmsForm.notifyEmailPassword"
                  :type="pmsReveal ? 'text' : 'password'"
                  show-password-on="click"
                />
              </NFormItemGi>
              <NFormItemGi :span="2" label="收件人列表">
                <NInput v-model:value="pmsForm.notifyEmailTo" placeholder="多个邮箱用逗号分隔" />
              </NFormItemGi>
              <NFormItemGi :span="2" label="企微 Webhook">
                <NInput
                  v-model:value="pmsForm.notifyWecomUrl"
                  :type="pmsReveal ? 'text' : 'password'"
                  show-password-on="click"
                />
              </NFormItemGi>
            </NGrid>
            <NButton type="primary" :loading="loading" @click="savePmsParam">保存 PMS 与通知参数</NButton>
          </NForm>
        </div>
      </NTabPane>
    </NTabs>

    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="(editRow.id ? '编辑' : '新增') + modalTitleMap[modalKind]"
      class="w-620px"
    >
      <NForm :model="editRow" label-placement="left" label-width="110">
        <template v-if="modalKind === 'env'">
          <NFormItem label="环境 ID" required>
            <NInput v-model:value="editRow.envId" placeholder="如 SIT / UAT / PROD" />
          </NFormItem>
          <NFormItem label="环境名称"><NInput v-model:value="editRow.envName" /></NFormItem>
          <NFormItem label="环境类型">
            <NSelect
              v-model:value="editRow.envType"
              :options="[
                { label: 'DEV', value: 'DEV' },
                { label: 'TEST', value: 'TEST' },
                { label: 'UAT', value: 'UAT' },
                { label: 'PROD', value: 'PROD' }
              ]"
            />
          </NFormItem>
          <NFormItem label="说明"><NInput v-model:value="editRow.envDesc" type="textarea" /></NFormItem>
        </template>

        <template v-else-if="modalKind === 'server'">
          <NFormItem label="环境 ID" required><NInput v-model:value="editRow.envId" /></NFormItem>
          <NFormItem label="服务器 ID" required><NInput v-model:value="editRow.serverId" /></NFormItem>
          <NFormItem label="服务器名称"><NInput v-model:value="editRow.serverName" /></NFormItem>
          <NFormItem label="主机 IP" required><NInput v-model:value="editRow.serverHost" /></NFormItem>
          <NFormItem label="SSH 端口"><NInputNumber v-model:value="editRow.serverPort" class="w-full" /></NFormItem>
          <NFormItem label="SSH 用户"><NInput v-model:value="editRow.sshUser" /></NFormItem>
          <NFormItem label="认证方式">
            <NSelect
              v-model:value="editRow.sshAuthType"
              :options="[
                { label: 'KEY', value: 'KEY' },
                { label: 'PASSWORD', value: 'PASSWORD' }
              ]"
            />
          </NFormItem>
          <NFormItem label="密钥路径"><NInput v-model:value="editRow.sshKeyPath" /></NFormItem>
          <NFormItem label="状态">
            <NSwitch :value="Boolean(editRow.status)" @update:value="v => (editRow.status = v ? 1 : 0)" />
          </NFormItem>
          <NFormItem label="说明"><NInput v-model:value="editRow.serverDesc" type="textarea" /></NFormItem>
        </template>

        <template v-else-if="modalKind === 'service'">
          <NFormItem label="环境 ID" required><NInput v-model:value="editRow.envId" /></NFormItem>
          <NFormItem label="服务器 ID"><NInput v-model:value="editRow.serverId" /></NFormItem>
          <NFormItem label="服务编码" required><NInput v-model:value="editRow.serviceCode" /></NFormItem>
          <NFormItem label="服务名称"><NInput v-model:value="editRow.serviceName" /></NFormItem>
          <NFormItem label="服务类型">
            <NSelect v-model:value="editRow.serviceType" :options="serviceTypeOptions" filterable tag clearable />
          </NFormItem>
          <NFormItem label="端口"><NInputNumber v-model:value="editRow.servicePort" class="w-full" /></NFormItem>
          <NFormItem label="部署路径"><NInput v-model:value="editRow.deployPath" /></NFormItem>
          <NFormItem label="日志路径"><NInput v-model:value="editRow.logPath" /></NFormItem>
          <NFormItem label="说明"><NInput v-model:value="editRow.serviceDesc" type="textarea" /></NFormItem>
        </template>

        <template v-else-if="modalKind === 'git'">
          <NFormItem label="仓库编码" required><NInput v-model:value="editRow.gitCode" /></NFormItem>
          <NFormItem label="仓库名称"><NInput v-model:value="editRow.gitName" /></NFormItem>
          <NFormItem label="类型">
            <NSelect
              v-model:value="editRow.gitType"
              :options="[
                { label: 'GITLAB', value: 'GITLAB' },
                { label: 'GITHUB', value: 'GITHUB' },
                { label: 'GITEA', value: 'GITEA' }
              ]"
            />
          </NFormItem>
          <NFormItem label="仓库 URL" required><NInput v-model:value="editRow.gitUrl" /></NFormItem>
          <NFormItem label="默认分支"><NInput v-model:value="editRow.defaultBranch" /></NFormItem>
          <NFormItem label="Access Token">
            <NInput
              v-model:value="editRow.accessToken"
              type="password"
              show-password-on="click"
              placeholder="留空或保留掩码不覆盖原值"
            />
          </NFormItem>
          <NFormItem label="说明"><NInput v-model:value="editRow.gitDesc" type="textarea" /></NFormItem>
        </template>

        <template v-else-if="modalKind === 'legacy'">
          <NFormItem label="服务名" required><NInput v-model:value="editRow.serviceName" /></NFormItem>
          <NFormItem label="服务类型">
            <NSelect v-model:value="editRow.serviceType" :options="serviceTypeOptions" filterable tag clearable />
          </NFormItem>
          <NFormItem label="Git URL"><NInput v-model:value="editRow.gitUrl" /></NFormItem>
          <NFormItem label="日志路径"><NInput v-model:value="editRow.serviceLogPath" /></NFormItem>
        </template>

        <template v-else-if="modalKind === 'logPath'">
          <NFormItem label="环境" required><NInput v-model:value="editRow.env" /></NFormItem>
          <NFormItem label="服务类型" required>
            <NSelect v-model:value="editRow.serviceType" :options="serviceTypeOptions" filterable tag />
          </NFormItem>
          <NFormItem label="日志路径" required><NInput v-model:value="editRow.logPath" /></NFormItem>
        </template>

        <template v-else-if="modalKind === 'cbs'">
          <NFormItem label="环境" required><NInput v-model:value="editRow.env" /></NFormItem>
          <NFormItem label="参数键" required><NInput v-model:value="editRow.paramKey" /></NFormItem>
          <NFormItem label="参数值"><NInput v-model:value="editRow.paramValue" type="textarea" /></NFormItem>
          <NFormItem label="说明"><NInput v-model:value="editRow.paramDesc" /></NFormItem>
        </template>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-8px">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" :loading="modalSaving" @click="saveModal">保存</NButton>
        </div>
      </template>
    </NModal>
  </NCard>
</template>
