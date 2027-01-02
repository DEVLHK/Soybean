<script setup lang="tsx">
import { computed, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NConfigProvider,
  NDataTable,
  NPopconfirm,
  NTag,
  NModal,
  NForm,
  NFormItem,
  NInput,
  NRadio,
  NRadioGroup,
  NSpace
} from 'naive-ui';
import { enableStatusRecord, userGenderRecord } from '@/constants/business';
import {
  fetchBatchDeleteUser,
  fetchDeleteUser,
  fetchGetUserList,
  fetchResetUserPassword,
  fetchSetUserEmailAndResetPassword
} from '@/service/api';
import { $t } from '@/locales';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import { useUserManageThemeOverrides } from './modules/theme-overrides';
import UserOperateDrawer from './modules/user-operate-drawer.vue';
import UserSearch from './modules/user-search.vue';

const appStore = useAppStore();
const { hasAuth } = useAuth();
const themeOverrides = useUserManageThemeOverrides();

const searchParams = ref<Api.SystemManage.UserSearchParams>({
  current: 1,
  size: 10,
  status: null,
  userName: null,
  userGender: null,
  nickName: null,
  userPhone: null,
  userEmail: null
});

type ResetMode = 'manual' | 'email';

const resetConfirmVisible = ref(false);
const resetTarget = ref<Api.SystemManage.User | null>(null);
const resetting = ref(false);
const resetMode = ref<ResetMode>('manual');
const resetForm = ref({ password: '', confirmPassword: '' });
const {
  formRef: resetFormRef,
  validate: validateResetForm,
  restoreValidation: restoreResetValidation
} = useNaiveForm();
const { formRules, createConfirmPwdRule } = useFormRules();

const emailSaving = ref(false);
const emailForm = ref({ userEmail: '' });
const { formRef: emailFormRef, validate: validateEmailForm } = useNaiveForm();

const resetTargetHasEmail = computed(() => Boolean((resetTarget.value?.userEmail || '').trim()));
const resetRules = computed<Record<'password' | 'confirmPassword', App.Global.FormRule[]>>(() => ({
  password: formRules.pwd,
  confirmPassword: createConfirmPwdRule(computed(() => resetForm.value.password))
}));
const emailRules: Record<string, App.Global.FormRule[]> = {
  userEmail: [
    { required: true, message: $t('page.manage.user.form.userEmail'), trigger: ['input', 'blur'] },
    {
      pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      message: $t('page.manage.user.reset.emailInvalid'),
      trigger: ['input', 'blur']
    }
  ]
};

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination } = useNaivePaginatedTable({
  api: () => fetchGetUserList(searchParams.value),
  transform: response => defaultTransform(response),
  onPaginationParamsChange: params => {
    searchParams.value.current = params.page;
    searchParams.value.size = params.pageSize;
  },
  columns: () => [
    {
      type: 'selection',
      align: 'center',
      width: 48
    },
    {
      key: 'index',
      title: $t('common.index'),
      align: 'center',
      width: 64,
      render: (_, index) => index + 1
    },
    {
      key: 'userName',
      title: $t('page.manage.user.userName'),
      align: 'center',
      minWidth: 100
    },
    {
      key: 'userGender',
      title: $t('page.manage.user.userGender'),
      align: 'center',
      width: 100,
      render: row => {
        if (row.userGender === null) {
          return null;
        }
        const tagMap: Record<Api.SystemManage.UserGender, NaiveUI.ThemeColor> = {
          1: 'primary',
          2: 'error'
        };
        return (
          <NTag round bordered={false} type={tagMap[row.userGender]} size="small">
            {$t(userGenderRecord[row.userGender])}
          </NTag>
        );
      }
    },
    {
      key: 'nickName',
      title: $t('page.manage.user.nickName'),
      align: 'center',
      minWidth: 100
    },
    {
      key: 'userPhone',
      title: $t('page.manage.user.userPhone'),
      align: 'center',
      width: 120
    },
    {
      key: 'userEmail',
      title: $t('page.manage.user.userEmail'),
      align: 'center',
      minWidth: 200
    },
    {
      key: 'status',
      title: $t('page.manage.user.userStatus'),
      align: 'center',
      width: 100,
      render: row => {
        if (row.status === null) {
          return null;
        }
        const tagMap: Record<Api.Common.EnableStatus, NaiveUI.ThemeColor> = {
          1: 'success',
          2: 'warning'
        };
        return (
          <NTag round bordered={false} type={tagMap[row.status]} size="small">
            {$t(enableStatusRecord[row.status])}
          </NTag>
        );
      }
    },
    {
      key: 'operate',
      title: $t('common.operate'),
      align: 'center',
      width: 220,
      render: row => (
        <div class="flex-center gap-8px flex-wrap">
          {hasAuth('B_USER::BTN_EDIT') && (
            <NButton text type="primary" size="small" onClick={() => edit(row.id)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasAuth('B_USER::BTN_RESET_PASSWORD') && (
            <NButton text type="primary" size="small" onClick={() => openReset(row)}>
              {$t('page.manage.user.reset.action')}
            </NButton>
          )}
          {hasAuth('B_USER::BTN_DELETE') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row.id)}>
              {{
                default: () => $t('common.confirmDelete'),
                trigger: () => (
                  <NButton text type="error" size="small">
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

const { drawerVisible, operateType, editingData, handleAdd, handleEdit, checkedRowKeys, onBatchDeleted, onDeleted } =
  useTableOperate(data, 'id', getData);

async function handleBatchDelete() {
  const { error } = await fetchBatchDeleteUser(checkedRowKeys.value.map(Number));
  if (!error) {
    onBatchDeleted();
  }
}

async function handleDelete(id: number) {
  const { error } = await fetchDeleteUser(id);
  if (!error) {
    onDeleted();
  }
}

function edit(id: number) {
  handleEdit(id);
}

function openReset(row: Api.SystemManage.User) {
  resetTarget.value = row;
  resetMode.value = 'manual';
  resetForm.value = { password: '', confirmPassword: '' };
  emailForm.value.userEmail = '';
  restoreResetValidation();
  resetConfirmVisible.value = true;
}

async function confirmReset() {
  if (!resetTarget.value) return;
  if (resetMode.value === 'manual') {
    await validateResetForm();
    resetting.value = true;
    const { error } = await fetchResetUserPassword({
      id: Number(resetTarget.value.id),
      resetMode: 'manual',
      password: resetForm.value.password,
      confirmPassword: resetForm.value.confirmPassword
    });
    resetting.value = false;
    resetForm.value = { password: '', confirmPassword: '' };
    if (!error) {
      resetConfirmVisible.value = false;
      window.$message?.success($t('page.manage.user.reset.manualSuccess'));
      getData();
    }
    return;
  }

  resetting.value = true;
  const { data: resp, error } = await fetchResetUserPassword({
    id: Number(resetTarget.value.id),
    resetMode: 'email'
  });
  resetting.value = false;
  if (!error) {
    resetConfirmVisible.value = false;
    window.$message?.success($t('page.manage.user.reset.success', { email: resp?.maskedEmail || '' }));
    getData();
  }
}

async function saveEmailAndReset() {
  await validateEmailForm();
  if (!resetTarget.value) return;
  emailSaving.value = true;
  const { data: resp, error } = await fetchSetUserEmailAndResetPassword({
    id: Number(resetTarget.value.id),
    userEmail: emailForm.value.userEmail.trim()
  });
  emailSaving.value = false;
  if (!error) {
    resetConfirmVisible.value = false;
    window.$message?.success($t('page.manage.user.reset.success', { email: resp?.maskedEmail || '' }));
    getData();
  }
}
</script>

<template>
  <NConfigProvider :theme-overrides="themeOverrides" class="h-full">
    <div
      class="user-manage-page h-full min-h-500px flex-col-stretch gap-12px overflow-hidden px-8px lt-sm:overflow-auto"
    >
      <UserSearch v-model:model="searchParams" @search="getDataByPage" />
      <NCard
        :title="$t('page.manage.user.title')"
        :bordered="true"
        size="small"
        class="user-table-card sm:flex-1-hidden"
      >
        <template #header-extra>
          <TableHeaderOperation v-model:columns="columnChecks" :loading="loading" @refresh="getData">
            <NButton v-if="hasAuth('B_USER::BTN_ADD')" round size="small" type="primary" @click="handleAdd">
              <template #icon>
                <icon-ic-round-plus class="text-icon" />
              </template>
              {{ $t('common.add') }}
            </NButton>
            <NPopconfirm v-if="hasAuth('B_USER::BTN_BATCH_DELETE')" @positive-click="handleBatchDelete">
              <template #trigger>
                <NButton round size="small" secondary type="error" :disabled="checkedRowKeys.length === 0">
                  <template #icon>
                    <icon-ic-round-delete class="text-icon" />
                  </template>
                  {{ $t('common.batchDelete') }}
                </NButton>
              </template>
              {{ $t('common.confirmDelete') }}
            </NPopconfirm>
          </TableHeaderOperation>
        </template>
        <NDataTable
          v-model:checked-row-keys="checkedRowKeys"
          :columns="columns"
          :data="data"
          size="small"
          :flex-height="!appStore.isMobile"
          :scroll-x="1100"
          :loading="loading"
          remote
          :row-key="row => row.id"
          :pagination="mobilePagination"
          class="sm:h-full"
        />
        <UserOperateDrawer
          v-model:visible="drawerVisible"
          :operate-type="operateType"
          :row-data="editingData"
          @submitted="getDataByPage"
        />
      </NCard>

      <NModal
        v-model:show="resetConfirmVisible"
        preset="card"
        :title="$t('page.manage.user.reset.action')"
        class="w-480px max-w-92vw"
        :mask-closable="false"
        :bordered="false"
      >
        <div class="mb-12px text-13px text-#515155">
          {{ resetTarget?.userName || '' }}
        </div>
        <NForm label-placement="top">
          <NFormItem :label="$t('page.manage.user.reset.modeLabel')">
            <NRadioGroup v-model:value="resetMode">
              <NRadio value="manual" :label="$t('page.manage.user.reset.manual')" />
              <NRadio value="email" :label="$t('page.manage.user.reset.email')" />
            </NRadioGroup>
          </NFormItem>
        </NForm>
        <NForm
          v-if="resetMode === 'manual'"
          ref="resetFormRef"
          :model="resetForm"
          :rules="resetRules"
          label-placement="top"
        >
          <NFormItem :label="$t('page.manage.user.reset.newPassword')" path="password">
            <NInput
              v-model:value="resetForm.password"
              type="password"
              show-password-on="click"
              :placeholder="$t('page.manage.user.reset.newPassword')"
            />
          </NFormItem>
          <NFormItem :label="$t('page.manage.user.reset.confirmPassword')" path="confirmPassword">
            <NInput
              v-model:value="resetForm.confirmPassword"
              type="password"
              show-password-on="click"
              :placeholder="$t('page.manage.user.reset.confirmPassword')"
            />
          </NFormItem>
        </NForm>
        <template v-else>
          <NAlert v-if="resetTargetHasEmail" type="info" :bordered="false" class="mb-12px">
            {{ $t('page.manage.user.reset.confirmContent', { name: resetTarget?.userName || '' }) }}
          </NAlert>
          <template v-else>
            <NAlert type="warning" :bordered="false" class="mb-12px">
              {{ $t('page.manage.user.reset.emailMissingHint') }}
            </NAlert>
            <NForm ref="emailFormRef" :model="emailForm" :rules="emailRules" label-placement="top">
              <NFormItem :label="$t('page.manage.user.userEmail')" path="userEmail">
                <NInput v-model:value="emailForm.userEmail" :placeholder="$t('page.manage.user.form.userEmail')" />
              </NFormItem>
            </NForm>
          </template>
        </template>
        <template #footer>
          <NSpace justify="end">
            <NButton round size="small" @click="resetConfirmVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton
              v-if="resetMode === 'manual' || resetTargetHasEmail"
              round
              size="small"
              type="primary"
              :loading="resetting"
              @click="confirmReset"
            >
              {{
                resetMode === 'manual'
                  ? $t('page.manage.user.reset.submitManual')
                  : $t('page.manage.user.reset.confirmOk')
              }}
            </NButton>
            <NButton
              v-else-if="hasAuth('B_USER::BTN_SET_EMAIL')"
              round
              size="small"
              type="primary"
              :loading="emailSaving"
              @click="saveEmailAndReset"
            >
              {{ $t('page.manage.user.reset.saveAndReset') }}
            </NButton>
          </NSpace>
        </template>
      </NModal>
    </div>
  </NConfigProvider>
</template>

<style scoped>
.user-manage-page {
  box-sizing: border-box;
}
.user-table-card {
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
</style>
