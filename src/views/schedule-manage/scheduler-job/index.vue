<script setup lang="tsx">
import { computed, h, onMounted, reactive, ref, toRaw } from 'vue';
import type { Component } from 'vue';
import { NButton, NTag, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useNDataTable } from 'pro-naive-ui';
import type { ProDataTableColumns } from 'pro-naive-ui';
import IconIcRoundArticle from '~icons/ic/round-article';
import IconIcRoundDelete from '~icons/ic/round-delete';
import IconIcRoundEdit from '~icons/ic/round-edit';
import IconIcRoundPlayArrow from '~icons/ic/round-play-arrow';
import IconIcRoundStop from '~icons/ic/round-stop-circle';
import IconIcRoundVisibility from '~icons/ic/round-visibility';
import {
  fetchAddSchedulerJob,
  fetchDeleteSchedulerJob,
  fetchGetSchedulerJobDetail,
  fetchGetSchedulerJobList,
  fetchGetSchedulerJobRunLog,
  fetchGetScriptInfoDetail,
  fetchGetScriptInfoList,
  fetchStartSchedulerJob,
  fetchStopSchedulerJob,
  fetchUpdateSchedulerJob
} from '@/service/api';
import { $t } from '@/locales';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import ConfigProvider from '@/views/pro-naive/ConfigProvider.vue';
import RunLogContentModal from './modules/run-log-content-modal.vue';

defineOptions({
  name: 'ScheduleManageSchedulerJob'
});

interface SchedulerJobSearchValues {
  jobName: string | null;
  scriptName: string | null;
}

async function fetchList(params: any, values: SchedulerJobSearchValues | Record<string, any>) {
  const { data, error } = await fetchGetSchedulerJobList({
    current: params.current,
    pageSize: params.pageSize,
    // qs serializes null/'' as empty string which fails fastapi str parsing, use undefined to skip them
    jobName: values.jobName || undefined,
    scriptName: values.scriptName || undefined
  });

  if (error) {
    return { total: 0, list: [] };
  }

  return { total: data.total, list: data.records };
}

/** normalize backend timedelta string like "0 days 06:30:00" to "06:30:00" */
function normalizeTime(value: string | null | undefined): string {
  if (!value) {
    return '';
  }
  return value.includes(' ') ? value.split(' ').pop()! : value;
}

const periodTypeOptions = computed(() =>
  (['second', 'minute', 'hour', 'day', 'week', 'month', 'quarter', 'year'] as const).map(type => ({
    label: $t(`page.scheduleManage.schedulerJob.periodUnit.${type}`),
    value: type
  }))
);

function periodTypeLabel(type: string) {
  return periodTypeOptions.value.find(option => option.value === type)?.label ?? type;
}

const columns = computed<ProDataTableColumns<Api.ScheduleManage.SchedulerJobRecord>>(() => {
  return [
    {
      key: 'index',
      title: $t('common.index'),
      align: 'center',
      width: 64,
      render: (_, index) => index + 1
    },
    {
      key: 'jobName',
      title: $t('page.scheduleManage.schedulerJob.jobName'),
      align: 'center',
      width: 300
    },
    {
      key: 'scriptName',
      title: $t('page.scheduleManage.schedulerJob.scriptName'),
      align: 'left',
      minWidth: 220,
      ellipsis: { tooltip: true }
    },
    {
      key: 'period',
      title: $t('page.scheduleManage.schedulerJob.period'),
      align: 'center',
      width: 130,
      render: row => `${row.periodInterval} ${periodTypeLabel(row.periodType)}`
    },
    {
      key: 'logLevel',
      title: $t('page.scheduleManage.schedulerJob.logLevel'),
      align: 'center',
      width: 100,
      render: row => renderLogLevelTag(row.logLevel)
    },
    {
      key: 'firstRun',
      title: $t('page.scheduleManage.schedulerJob.firstRun'),
      align: 'center',
      width: 170,
      render: row => {
        const date = row.firstRunDate ?? '-';
        const time = row.firstRunTime ? normalizeTime(row.firstRunTime) : '';
        return time ? `${date} ${time}` : date;
      }
    },
    {
      key: 'lastRun',
      title: $t('page.scheduleManage.schedulerJob.lastRun'),
      align: 'center',
      width: 170,
      render: row => {
        if (!row.lastRunDate) {
          return '-';
        }
        const time = row.lastRunTime ? normalizeTime(row.lastRunTime) : '';
        return time ? `${row.lastRunDate} ${time}` : row.lastRunDate;
      }
    },
    {
      key: 'updateTime',
      title: $t('page.scheduleManage.schedulerJob.updateTime'),
      align: 'center',
      width: 170
    },
    {
      key: 'lastRunStatus',
      title: $t('page.scheduleManage.schedulerJob.lastRunStatus'),
      align: 'center',
      width: 100,
      render: row => renderRunStatusTag(row.lastRunStatus)
    },
    {
      key: 'enabled',
      title: $t('page.scheduleManage.schedulerJob.enabled'),
      align: 'center',
      width: 90,
      render: row =>
        row.enabled === '1' ? (
          <NTag type="success">{$t('page.scheduleManage.schedulerJob.enabledOn')}</NTag>
        ) : (
          <NTag type="warning">{$t('page.scheduleManage.schedulerJob.enabledOff')}</NTag>
        )
    },
    {
      key: 'running',
      title: $t('page.scheduleManage.schedulerJob.running'),
      align: 'center',
      width: 90,
      render: row =>
        row.running ? (
          <NTag type="success">{$t('page.scheduleManage.schedulerJob.runningTrue')}</NTag>
        ) : (
          <NTag>
            {row.enabled === '1'
              ? $t('page.scheduleManage.schedulerJob.runningFalse')
              : $t('page.scheduleManage.schedulerJob.enabledOff')}
          </NTag>
        )
    },
    {
      key: 'operate',
      title: $t('common.operate'),
      align: 'center',
      width: 200,
      fixed: 'right',
      render: row => (
        <div class="flex-center justify-center gap-2px">
          {renderIconBtn($t('page.scheduleManage.schedulerJob.detail'), IconIcRoundVisibility, () => handleDetail(row))}
          {renderIconBtn($t('common.edit'), IconIcRoundEdit, () => handleEdit(row))}
          {row.enabled === '1'
            ? renderIconBtn(
                $t('page.scheduleManage.schedulerJob.stop'),
                IconIcRoundStop,
                () => handleStop(row),
                'warning'
              )
            : renderIconBtn(
                $t('page.scheduleManage.schedulerJob.start'),
                IconIcRoundPlayArrow,
                () => handleStart(row),
                'success'
              )}
          {renderIconBtn(
            $t('page.scheduleManage.schedulerJob.runLog'),
            IconIcRoundArticle,
            () => handleOpenRunLog(row),
            'info'
          )}
          {renderIconBtn($t('common.delete'), IconIcRoundDelete, () => handleDelete(row), 'error')}
        </div>
      )
    }
  ];
});

type IconBtnType = 'primary' | 'success' | 'warning' | 'error' | 'info';

/** icon-only button with tooltip (quaternary: borderless) */
function renderIconBtn(tooltip: string, icon: Component, onClick: () => void, type: IconBtnType = 'primary') {
  return (
    <NTooltip>
      {{
        default: () => tooltip,
        trigger: () => (
          <NButton size="tiny" quaternary type={type} style="padding: 0 6px" onClick={onClick}>
            {{ icon: () => h(icon, { style: 'font-size: 18px' }) }}
          </NButton>
        )
      }}
    </NTooltip>
  );
}

function renderRunStatusTag(status: string) {
  if (status === '1') {
    return <NTag type="success">{$t('page.scheduleManage.schedulerJob.statusSuccess')}</NTag>;
  }
  if (status === '2') {
    return <NTag type="error">{$t('page.scheduleManage.schedulerJob.statusFailed')}</NTag>;
  }
  return <NTag>{$t('page.scheduleManage.schedulerJob.statusNone')}</NTag>;
}

const defaultSearchValues: SchedulerJobSearchValues = {
  jobName: null,
  scriptName: null
};

const searchValues = ref<SchedulerJobSearchValues>({ ...defaultSearchValues });

// script name options for the search dropdown (from script_info)
onMounted(() => {
  loadScriptNameOptions();
});

const {
  table: { tableProps },
  pagination,
  run,
  refresh
} = useNDataTable(({ current, pageSize, filters, sorter }, values) =>
  fetchList({ current, pageSize, filters, sorter }, values)
);

/** query with current search values (page 1, keep page size) */
function handleSearch() {
  run({ current: 1, pageSize: pagination.pageSize.value, sorter: null, filters: {} }, { ...toRaw(searchValues.value) });
}

function resetSearch() {
  Object.assign(searchValues.value, { ...defaultSearchValues });
  handleSearch();
}

/** ---------- detail modal ---------- */
const detailModalVisible = ref(false);
const detailLoading = ref(false);
const detailRecord = ref<Api.ScheduleManage.SchedulerJobRecord>();

/** job script params (key/value pairs) for the detail display */
const detailParams = computed(() => {
  const entries = Object.entries(detailRecord.value?.params ?? {});
  return entries.map(([name, value]) => ({ name, value: value === '' ? '-' : String(value) }));
});

async function handleDetail(row: Api.ScheduleManage.SchedulerJobRecord) {
  detailModalVisible.value = true;
  detailLoading.value = true;

  const { error, data } = await fetchGetSchedulerJobDetail(row.id);
  detailLoading.value = false;

  if (!error) {
    detailRecord.value = data;
  }
}

/** ---------- add/edit modal ---------- */
interface JobFormModel {
  jobName: string;
  scriptName: string;
  description: string;
  periodType: Api.ScheduleManage.SchedulerJobPeriodType | null;
  periodInterval: number | null;
  logLevel: Api.ScheduleManage.SchedulerJobLogLevel;
  /** "YYYY-MM-DD HH:mm:ss"; split into date/time for the api on submit */
  firstRun: string | null;
}

/** original logLevel of the row being edited; add = null. Unchanged values are omitted on update */
const originalLogLevel = ref<Api.ScheduleManage.SchedulerJobLogLevel | null>(null);

const logLevelOptions = computed(() =>
  (['DEBUG', 'INFO', 'WARNING', 'ERROR', 'CRITICAL'] as const).map(level => ({ label: level, value: level }))
);

/** script name options for the job form, from script_info list */
const scriptNameOptions = ref<{ label: string; value: string }[]>([]);

async function loadScriptNameOptions() {
  const { error, data } = await fetchGetScriptInfoList({ current: 1, pageSize: 500 });
  if (!error && data) {
    scriptNameOptions.value = data.records.map(r => ({ label: r.scriptName, value: r.scriptName }));
  }
}

/** ---------- script input params (initialized from script_info.params) ---------- */
interface JobParamRow {
  param_name: string;
  description: string;
  param_type: string;
  /** true = must be filled before submit */
  mandatory: boolean;
  value: string;
}

const jobParamRows = ref<JobParamRow[]>([]);

/** whether the script param rows are being fetched (modal shows loading meanwhile) */
const scriptParamLoading = ref(false);

/** when the picked script changes, initialize the param input rows from its definition */
async function handleScriptChange(scriptName: string | null) {
  jobParamRows.value = [];
  if (!scriptName) {
    return;
  }
  scriptParamLoading.value = true;
  try {
    const { error, data } = await fetchGetScriptInfoDetail(scriptName);
    if (!error && data) {
      jobParamRows.value = (data.params ?? []).map(param => ({
        param_name: param.param_name,
        description: param.description,
        param_type: param.param_type,
        mandatory: param.mandatory,
        value: param.default === null || param.default === undefined ? '' : String(param.default)
      }));
    }
  } finally {
    scriptParamLoading.value = false;
  }
}

/** mandatory script params must be filled before submit */
function validateJobParams(): boolean {
  const missing = jobParamRows.value.find(row => row.mandatory && row.value.trim() === '');
  if (missing) {
    window.$message?.error(`${missing.param_name} ${$t('form.required')}`);
    return false;
  }
  return true;
}

function collectJobParams(): Record<string, string> {
  return Object.fromEntries(jobParamRows.value.map(row => [row.param_name, row.value.trim()]));
}

function renderLogLevelTag(level: Api.ScheduleManage.SchedulerJobLogLevel) {
  const tagMap: Record<Api.ScheduleManage.SchedulerJobLogLevel, NaiveUI.ThemeColor> = {
    DEBUG: 'default',
    INFO: 'info',
    WARNING: 'warning',
    ERROR: 'error',
    CRITICAL: 'error'
  };
  return <NTag type={tagMap[level]}>{level}</NTag>;
}

const operateModalVisible = ref(false);
const submitLoading = ref(false);
/** null = add, number = edit id */
const editingId = ref<number | null>(null);
/** false = add, true = edit (derived from editingId) */
const isEdit = computed(() => editingId.value !== null);

const operateModalTitle = computed(() =>
  editingId.value === null
    ? $t('page.scheduleManage.schedulerJob.addJob')
    : $t('page.scheduleManage.schedulerJob.editJob')
);

const { formRef, validate, restoreValidation } = useNaiveForm();
const { defaultRequiredRule } = useFormRules();

type JobRuleKey = 'jobName' | 'scriptName' | 'periodType';

const jobRules: Record<JobRuleKey, App.Global.FormRule> = {
  jobName: defaultRequiredRule,
  scriptName: defaultRequiredRule,
  periodType: defaultRequiredRule
};

const jobModel = reactive<JobFormModel>(createDefaultJobModel());

function createDefaultJobModel(): JobFormModel {
  return {
    jobName: '',
    scriptName: '',
    description: '',
    periodType: 'day',
    periodInterval: 1,
    logLevel: 'INFO',
    firstRun: null
  };
}

function handleAdd() {
  editingId.value = null;
  originalLogLevel.value = null;
  Object.assign(jobModel, createDefaultJobModel());
  // fresh add: no script picked yet, so no param rows until the script is chosen
  jobParamRows.value = [];
  loadScriptNameOptions();
  restoreValidation();
  operateModalVisible.value = true;
}

function handleEdit(row: Api.ScheduleManage.SchedulerJobRecord) {
  editingId.value = row.id;
  originalLogLevel.value = row.logLevel;
  Object.assign(jobModel, createDefaultJobModel(), {
    jobName: row.jobName,
    scriptName: row.scriptName,
    description: row.description ?? '',
    periodType: row.periodType,
    periodInterval: row.periodInterval,
    logLevel: row.logLevel,
    firstRun: row.firstRunDate
      ? `${row.firstRunDate}${row.firstRunTime ? ` ${normalizeTime(row.firstRunTime)}` : ''}`
      : null
  });
  loadScriptNameOptions();
  // initialize the param rows right away so they show when the modal opens
  handleScriptChange(row.scriptName);
  restoreValidation();
  operateModalVisible.value = true;
}

async function handleSubmit() {
  await validate();

  if (!validateJobParams()) {
    return;
  }

  submitLoading.value = true;

  // split the datetime picker value back into the api's date + time fields
  const [firstRunDate, firstRunTime] = jobModel.firstRun ? jobModel.firstRun.split(' ') : [null, null];

  const payload = {
    jobName: jobModel.jobName,
    scriptName: jobModel.scriptName,
    description: jobModel.description,
    periodType: jobModel.periodType!,
    periodInterval: jobModel.periodInterval ?? 1,
    // add always sends logLevel (defaults INFO); edit sends it only when changed (omit = keep unchanged)
    logLevel: jobModel.logLevel,
    firstRunDate,
    firstRunTime,
    // script input param values (key = param_name); backend persists and injects at run time
    params: collectJobParams()
  };

  let request: Promise<{ error: unknown }>;

  if (editingId.value === null) {
    request = fetchAddSchedulerJob(payload);
  } else {
    const { logLevel: _formLogLevel, ...rest } = payload;
    const updateData: Api.ScheduleManage.SchedulerJobUpdateParams = {
      ...rest,
      id: editingId.value,
      // omit = keep unchanged (backend null = no modification)
      ...(jobModel.logLevel !== originalLogLevel.value ? { logLevel: jobModel.logLevel } : {})
    };
    request = fetchUpdateSchedulerJob(updateData);
  }

  const { error } = await request;

  submitLoading.value = false;

  if (!error) {
    window.$message?.success(editingId.value === null ? $t('common.addSuccess') : $t('common.updateSuccess'));
    operateModalVisible.value = false;
    refresh();
  }
}

async function handleDelete(row: Api.ScheduleManage.SchedulerJobRecord) {
  window.$dialog?.warning({
    title: $t('common.delete'),
    content: `${$t('page.scheduleManage.schedulerJob.deleteConfirm')}: ${row.jobName}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchDeleteSchedulerJob(row.id);
      if (!error) {
        window.$message?.success($t('common.deleteSuccess'));
        refresh();
      }
    }
  });
}

/** ---------- start / stop ---------- */
async function handleStart(row: Api.ScheduleManage.SchedulerJobRecord) {
  const { error } = await fetchStartSchedulerJob(row.id);
  if (!error) {
    window.$message?.success(`${$t('page.scheduleManage.schedulerJob.start')}: ${row.jobName}`);
    refresh();
  }
}

async function handleStop(row: Api.ScheduleManage.SchedulerJobRecord) {
  const { error } = await fetchStopSchedulerJob(row.id);
  if (!error) {
    window.$message?.success(`${$t('page.scheduleManage.schedulerJob.stop')}: ${row.jobName}`);
    refresh();
  }
}

/** ---------- run log modal ---------- */
const runLogModalVisible = ref(false);
const runLogJobName = ref('');
const runLogJobId = ref<number | null>(null);
const runLogStatusFilter = ref<string | null>(null);

const runLogStatusOptions = computed(() => [
  { label: $t('page.scheduleManage.schedulerJob.statusSuccess'), value: '1' },
  { label: $t('page.scheduleManage.schedulerJob.statusFailed'), value: '2' }
]);

function renderLogStatusTag(status: string) {
  if (status === '1') {
    return <NTag type="success">{$t('page.scheduleManage.schedulerJob.statusSuccess')}</NTag>;
  }
  if (status === '2') {
    return <NTag type="error">{$t('page.scheduleManage.schedulerJob.statusFailed')}</NTag>;
  }
  return <NTag>{status}</NTag>;
}

const runLogColumns = computed<DataTableColumns<Api.ScheduleManage.SchedulerJobRunLogRecord>>(() => [
  {
    key: 'startTime',
    title: $t('page.scheduleManage.schedulerJob.startTime'),
    align: 'center',
    width: 170
  },
  {
    key: 'endTime',
    title: $t('page.scheduleManage.schedulerJob.endTime'),
    align: 'center',
    width: 170,
    render: row => row.endTime ?? '-'
  },
  {
    key: 'triggerType',
    title: $t('page.scheduleManage.schedulerJob.triggerType'),
    align: 'center',
    width: 90,
    render: row =>
      row.triggerType === 'manual'
        ? $t('page.scheduleManage.schedulerJob.triggerManual')
        : $t('page.scheduleManage.schedulerJob.triggerScheduled')
  },
  {
    key: 'status',
    title: $t('page.scheduleManage.schedulerJob.logStatus'),
    align: 'center',
    width: 90,
    render: row => renderLogStatusTag(row.status)
  },
  {
    key: 'pid',
    title: 'PID',
    align: 'center',
    width: 90,
    render: row => row.pid ?? '-'
  },
  {
    key: 'output',
    title: $t('page.scheduleManage.schedulerJob.output'),
    align: 'left',
    minWidth: 260,
    ellipsis: { tooltip: true }
  },
  {
    key: 'operate',
    title: $t('common.operate'),
    align: 'center',
    width: 80,
    render: row => (
      <NTooltip>
        {{
          default: () => $t('page.scheduleManage.schedulerJob.runLog'),
          trigger: () => (
            <NButton size="small" ghost type="info" onClick={() => handleViewRunLogContent(row)}>
              {{ icon: () => h(IconIcRoundArticle) }}
            </NButton>
          )
        }}
      </NTooltip>
    )
  }
]);

/** ---------- run log content drawer ---------- */
const runLogContentVisible = ref(false);
const currentRunLog = ref<Api.ScheduleManage.SchedulerJobRunLogRecord | null>(null);

function handleViewRunLogContent(row: Api.ScheduleManage.SchedulerJobRunLogRecord) {
  currentRunLog.value = row;
  runLogContentVisible.value = true;
}

const runLogPagination = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    runLogPagination.page = page;
    reloadRunLog();
  },
  onUpdatePageSize: (pageSize: number) => {
    runLogPagination.pageSize = pageSize;
    runLogPagination.page = 1;
    reloadRunLog();
  }
});

async function fetchRunLog(params: any, _values?: Record<string, any>) {
  const { data, error } = await fetchGetSchedulerJobRunLog({
    current: params.current,
    pageSize: params.pageSize,
    jobId: runLogJobId.value ?? undefined,
    status: runLogStatusFilter.value || undefined
  });

  if (error) {
    runLogPagination.itemCount = 0;
    return { total: 0, list: [] };
  }

  runLogPagination.itemCount = data.total;
  return { total: data.total, list: data.records };
}

// manual: do not auto query on page mount, query when the modal opens
const {
  table: { tableProps: runLogTableProps },
  run: runLogSearch
} = useNDataTable(fetchRunLog, { manual: true });

/** re-query run log with the current pagination state (hoisted use keeps pagination callbacks rule-clean) */
function reloadRunLog() {
  runLogSearch({ current: runLogPagination.page, pageSize: runLogPagination.pageSize, filters: {}, sorter: null }, {});
}

function handleOpenRunLog(row: Api.ScheduleManage.SchedulerJobRecord) {
  runLogJobId.value = row.id;
  runLogJobName.value = row.jobName;
  runLogStatusFilter.value = null;
  runLogPagination.page = 1;
  runLogPagination.pageSize = 10;
  runLogModalVisible.value = true;
  runLogSearch({ current: 1, pageSize: runLogPagination.pageSize, filters: {}, sorter: null }, {});
}

function handleRunLogFilterChange() {
  runLogPagination.page = 1;
  runLogSearch({ current: 1, pageSize: runLogPagination.pageSize, filters: {}, sorter: null }, {});
}
</script>

<template>
  <ConfigProvider>
    <div class="h-full flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
      <NCard :bordered="false" size="small" class="card-wrapper">
        <NCollapse :default-expanded-names="['scheduler-job-search']">
          <NCollapseItem :title="$t('common.search')" name="scheduler-job-search">
            <NForm :model="searchValues" label-placement="left" :label-width="100">
              <NGrid responsive="screen" item-responsive>
                <NFormItemGi
                  span="24 s:12 m:8"
                  :label="$t('page.scheduleManage.schedulerJob.jobName')"
                  path="jobName"
                  class="pr-24px"
                >
                  <NInput
                    v-model:value="searchValues.jobName"
                    clearable
                    :placeholder="$t('page.scheduleManage.schedulerJob.jobName')"
                  />
                </NFormItemGi>
                <NFormItemGi
                  span="24 s:12 m:8"
                  :label="$t('page.scheduleManage.schedulerJob.scriptName')"
                  path="scriptName"
                  class="pr-24px"
                >
                  <NSelect
                    v-model:value="searchValues.scriptName"
                    filterable
                    clearable
                    :options="scriptNameOptions"
                    :placeholder="$t('page.scheduleManage.schedulerJob.scriptName')"
                  />
                </NFormItemGi>
                <NFormItemGi span="24" class="pr-24px">
                  <NSpace class="w-full" justify="end">
                    <NButton @click="resetSearch">
                      <template #icon>
                        <icon-ic-round-refresh class="text-icon" />
                      </template>
                      {{ $t('common.reset') }}
                    </NButton>
                    <NButton type="primary" ghost @click="handleSearch()">
                      <template #icon>
                        <icon-ic-round-search class="text-icon" />
                      </template>
                      {{ $t('common.search') }}
                    </NButton>
                  </NSpace>
                </NFormItemGi>
              </NGrid>
            </NForm>
          </NCollapseItem>
        </NCollapse>
      </NCard>
      <ProDataTable
        :title="$t('route.schedule-manage_scheduler-job')"
        size="small"
        flex-height
        :columns="columns"
        :row-key="(row: Api.ScheduleManage.SchedulerJobRecord) => row.id"
        class="flex-1"
        v-bind="tableProps"
      >
        <template #toolbar>
          <NButton type="primary" ghost size="small" @click="handleAdd">
            <template #icon>
              <icon-ic-round-plus class="text-icon" />
            </template>
            {{ $t('common.add') }}
          </NButton>
        </template>
      </ProDataTable>
    </div>

    <NModal
      v-model:show="detailModalVisible"
      :title="$t('page.scheduleManage.schedulerJob.detail')"
      preset="card"
      class="w-680px"
    >
      <NSpin :show="detailLoading">
        <NDescriptions v-if="detailRecord" label-placement="left" bordered :column="2" size="small" class="mb-12px">
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.jobName')" :span="2">
            {{ detailRecord.jobName }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.scriptName')" :span="2">
            {{ detailRecord.scriptName }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.description')" :span="2">
            {{ detailRecord.description || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.period')">
            {{ detailRecord.periodInterval }} {{ periodTypeLabel(detailRecord.periodType) }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.logLevel')">
            {{ detailRecord.logLevel }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.firstRun')">
            {{ detailRecord.firstRunDate ?? '-' }}
            {{ detailRecord.firstRunTime ? normalizeTime(detailRecord.firstRunTime) : '' }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.lastRun')">
            {{ detailRecord.lastRunDate ?? '-' }}
            {{ detailRecord.lastRunTime ? normalizeTime(detailRecord.lastRunTime) : '' }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.lastRunStatus')">
            {{ detailRecord.lastRunStatus }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.createBy')">
            {{ detailRecord.createBy }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.createTime')">
            {{ detailRecord.createTime }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.updateBy')">
            {{ detailRecord.updateBy }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.scheduleManage.schedulerJob.updateTime')" :span="2">
            {{ detailRecord.updateTime }}
          </NDescriptionsItem>
        </NDescriptions>
        <template v-if="detailParams.length">
          <div class="mb-8px text-14px font-medium">脚本入参</div>
          <NDescriptions bordered :column="1" size="small" label-placement="left">
            <NDescriptionsItem v-for="p in detailParams" :key="p.name" :label="p.name">
              {{ p.value }}
            </NDescriptionsItem>
          </NDescriptions>
        </template>
      </NSpin>
    </NModal>

    <NModal
      v-model:show="operateModalVisible"
      :title="operateModalTitle"
      preset="card"
      class="w-800px"
      display-directive="show"
    >
      <NSpin :show="scriptParamLoading">
        <NForm ref="formRef" :model="jobModel" :rules="jobRules" label-placement="left" :label-width="110">
          <NFormItem :label="$t('page.scheduleManage.schedulerJob.jobName')" path="jobName">
            <NInput
              v-model:value="jobModel.jobName"
              :disabled="isEdit"
              :placeholder="$t('page.scheduleManage.schedulerJob.jobName')"
            />
          </NFormItem>
          <NFormItem :label="$t('page.scheduleManage.schedulerJob.scriptName')" path="scriptName">
            <NInput
              v-if="isEdit"
              v-model:value="jobModel.scriptName"
              disabled
              :placeholder="$t('page.scheduleManage.schedulerJob.scriptName')"
            />
            <NSelect
              v-else
              v-model:value="jobModel.scriptName"
              filterable
              clearable
              :options="scriptNameOptions"
              :placeholder="$t('page.scheduleManage.schedulerJob.scriptName')"
              @update:value="handleScriptChange"
            />
          </NFormItem>
          <NGrid :cols="2" :x-gap="12">
            <NFormItemGi :label="$t('page.scheduleManage.schedulerJob.frequency')" path="periodInterval">
              <NInputNumber v-model:value="jobModel.periodInterval" :min="1" class="w-full">
                <template #prefix>每</template>
              </NInputNumber>
            </NFormItemGi>
            <NFormItemGi path="periodType" :show-label="false">
              <NSelect
                v-model:value="jobModel.periodType"
                :options="periodTypeOptions"
                :placeholder="$t('page.scheduleManage.schedulerJob.periodType')"
              />
            </NFormItemGi>
          </NGrid>
          <NFormItem :label="$t('page.scheduleManage.schedulerJob.firstRunDate')" path="firstRun">
            <NDatePicker
              v-model:formatted-value="jobModel.firstRun"
              type="datetime"
              clearable
              class="w-full"
              value-format="yyyy-MM-dd HH:mm:ss"
              :placeholder="$t('page.scheduleManage.schedulerJob.firstRunDate')"
            />
          </NFormItem>
          <NFormItem :label="$t('page.scheduleManage.schedulerJob.logLevel')" path="logLevel" :show-feedback="false">
            <NSelect
              v-model:value="jobModel.logLevel"
              :options="logLevelOptions"
              :placeholder="$t('page.scheduleManage.schedulerJob.logLevel')"
            />
          </NFormItem>
          <NDivider
            v-if="jobParamRows.length"
            title-placement="center"
            class="text-12px text-gray-400"
            style="margin: 2px 0"
          >
            脚本入参
          </NDivider>
          <NFormItem
            v-for="(row, index) in jobParamRows"
            :key="row.param_name"
            :path="`param_${row.param_name}`"
            :required="row.mandatory"
            :label="row.param_name"
            :show-feedback="index !== jobParamRows.length - 1"
          >
            <div class="w-full flex-y-center gap-8px">
              <NInput
                v-model:value="row.value"
                clearable
                class="flex-1"
                :placeholder="`${row.param_type}${row.mandatory ? '' : ' / ' + $t('page.scheduleManage.scriptManage.optional')}`"
              />
              <NTooltip v-if="row.description">
                <template #trigger>
                  <icon-ic-round-help class="flex-none text-16px" style="color: #f0a020" />
                </template>
                {{ row.description }}
              </NTooltip>
            </div>
          </NFormItem>
          <NDivider
            v-if="jobParamRows.length"
            title-placement="center"
            class="text-12px text-gray-400"
            style="margin: 2px 0"
          >
            脚本入参
          </NDivider>
          <NFormItem :label="$t('page.scheduleManage.schedulerJob.description')" path="description">
            <NInput
              v-model:value="jobModel.description"
              type="textarea"
              :rows="2"
              :placeholder="$t('page.scheduleManage.schedulerJob.description')"
            />
          </NFormItem>
        </NForm>
      </NSpin>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="operateModalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="submitLoading" @click="handleSubmit">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      v-model:show="runLogModalVisible"
      :title="`${$t('page.scheduleManage.schedulerJob.runLog')}: ${runLogJobName}`"
      preset="card"
      class="w-1100px"
      display-directive="show"
    >
      <div class="flex-y-center justify-end gap-12px pb-12px">
        <span class="text-14px">{{ $t('page.scheduleManage.schedulerJob.logStatus') }}</span>
        <NSelect
          v-model:value="runLogStatusFilter"
          clearable
          :options="runLogStatusOptions"
          class="w-140px"
          :placeholder="$t('page.scheduleManage.schedulerJob.logStatus')"
          @update:value="handleRunLogFilterChange"
        />
      </div>
      <NDataTable
        :columns="runLogColumns"
        :data="runLogTableProps.data"
        :loading="runLogTableProps.loading"
        :pagination="runLogPagination"
        remote
        :row-key="(row: Api.ScheduleManage.SchedulerJobRunLogRecord) => row.id"
        size="small"
        max-height="480"
      />
    </NModal>

    <RunLogContentModal
      :id="currentRunLog?.id ?? null"
      v-model:show="runLogContentVisible"
      :script-name="currentRunLog?.scriptName ?? ''"
      :output="currentRunLog?.output ?? ''"
      :status="currentRunLog?.status ?? ''"
    />
  </ConfigProvider>
</template>
