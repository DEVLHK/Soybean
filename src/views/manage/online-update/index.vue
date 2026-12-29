<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { fetchOnlineUpdateFrontendPublish, fetchOnlineUpdateOverview } from '@/service/api';
import { $t } from '@/locales';
import { useAuthStore } from '@/store/modules/auth';
import BackendUpdateCard from './modules/backend-update-card.vue';
import ConfirmPasswordModal from './modules/confirm-password-modal.vue';
import FrontendUpdateCard from './modules/frontend-update-card.vue';
import StatusOverview from './modules/status-overview.vue';
import TaskHistory from './modules/task-history.vue';
import { useOnlineUpdateThemeOverrides } from './modules/theme-overrides';

defineOptions({ name: 'ManageOnlineUpdate' });

// ==================== 超管守卫 ====================

const authStore = useAuthStore();
const isSuper = computed(() => authStore.userInfo.roles.includes('R_SUPER'));

// ==================== 状态总览 ====================

const overview = ref<Api.OnlineUpdate.Overview | null>(null);

async function loadOverview() {
  const { data } = await fetchOnlineUpdateOverview();
  if (data) {
    overview.value = data;
  }
}

// ==================== 刷新/重新进入页面后续看进行中的任务（按 getOverview.busy.taskId） ====================

const frontendTaskId = ref<string | null>(null);
const resumedBackendTaskId = ref<string | null>(null);
const resumedRollbackTask = ref<{ taskId: string; type: string } | null>(null);

watch(
  () => overview.value?.busy,
  busy => {
    if (!busy?.taskId) return;
    if (busy.type === 'frontend') {
      if (!frontendTaskId.value) frontendTaskId.value = busy.taskId;
    } else if (busy.type === 'backend') {
      if (!resumedBackendTaskId.value) resumedBackendTaskId.value = busy.taskId;
    } else if (busy.type === 'rollback_frontend' || busy.type === 'rollback_backend') {
      if (!resumedRollbackTask.value) resumedRollbackTask.value = { taskId: busy.taskId, type: busy.type };
    }
  }
);

let overviewTimer: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  if (!isSuper.value) return;
  loadOverview();
  overviewTimer = setInterval(loadOverview, 30 * 1000);
});

onBeforeUnmount(() => {
  if (overviewTimer) {
    clearInterval(overviewTimer);
    overviewTimer = null;
  }
});

// ==================== 前端发布：二次确认与发布 ====================

const publishUploadId = ref('');
const publishConfirmShow = ref(false);
const publishError = ref<string | null>(null);
const publishLoading = ref(false);

function openPublishConfirm(uploadId: string) {
  publishUploadId.value = uploadId;
  publishError.value = null;
  publishConfirmShow.value = true;
}

async function handleConfirmPublish(password: string) {
  publishLoading.value = true;
  publishError.value = null;
  const { data, error } = await fetchOnlineUpdateFrontendPublish({
    uploadId: publishUploadId.value,
    confirmPassword: password
  });
  publishLoading.value = false;

  if (error || !data) {
    // E6002：密码校验失败，弹窗内提示并清空密码；其余错误拦截器已统一 toast
    publishError.value = error?.response?.data?.msg ?? $t('page.manage.onlineUpdate.error.E6002');
    return;
  }

  publishConfirmShow.value = false;
  frontendTaskId.value = data.taskId;
}

// 任务终态后刷新总览（版本列表 / 互斥锁 / updater 同步状态）
const historyRef = ref<InstanceType<typeof TaskHistory> | null>(null);

function handleAnyTerminal() {
  loadOverview();
  // 终态后刷新任务历史（结果列）
  historyRef.value?.refresh();
}

// 页面局部主题覆盖（仅本页生效，不改全站主题）
const themeOverrides = useOnlineUpdateThemeOverrides();
</script>

<template>
  <NConfigProvider :theme-overrides="themeOverrides" class="online-update-page">
    <div class="min-h-500px flex-col-stretch gap-16px overflow-y-auto overflow-x-hidden">
      <template v-if="isSuper">
        <StatusOverview :overview="overview" />
        <FrontendUpdateCard
          :overview="overview"
          :task-id="frontendTaskId"
          @publish="openPublishConfirm"
          @terminal="handleAnyTerminal"
        />
        <BackendUpdateCard :overview="overview" :resume-task-id="resumedBackendTaskId" @terminal="handleAnyTerminal" />
        <TaskHistory
          ref="historyRef"
          :overview="overview"
          :resume-task="resumedRollbackTask"
          @terminal="handleAnyTerminal"
        />

        <!-- 前端发布二次确认 -->
        <ConfirmPasswordModal
          v-model:show="publishConfirmShow"
          :body="$t('page.manage.onlineUpdate.confirm.frontBody')"
          :ok-text="$t('page.manage.onlineUpdate.confirm.frontOk')"
          :error="publishError"
          :loading="publishLoading"
          @confirm="handleConfirmPublish"
        />
      </template>
      <NCard v-else :bordered="false" class="card-wrapper">
        <NEmpty class="mt-48px mb-48px" :description="$t('page.manage.onlineUpdate.empty.noAuth')" />
      </NCard>
    </div>
  </NConfigProvider>
</template>

<style scoped></style>
