<script setup lang="ts">
import { computed, h, onBeforeUnmount, onMounted, ref } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';
import { NButton, NSpin } from 'naive-ui';
import { $t } from '@/locales';
import { useDeptProjectDistStore } from '@/store/modules/dept-project-dist';
import { useAuth } from '@/hooks/business/auth';
import { exportProjectDistXlsx } from './shared/export-xlsx';
import ChangeLogDrawer from './modules/change-log-drawer.vue';
import DistGrid from './modules/dist-grid.vue';
import DistToolbar from './modules/dist-toolbar.vue';
import SaveIssues from './modules/save-issues.vue';

defineOptions({ name: 'DeptProjectDist' });

const { hasAuth } = useAuth();
const router = useRouter();
const store = useDeptProjectDistStore();

const canEdit = computed(() => hasAuth('B_DEPT_DIST::BTN_EDIT'));

const today = new Date().toISOString().slice(0, 10);

// ---------- 变更记录抽屉 ----------
const changeLogVisible = ref(false);
const changeLogRef = ref<InstanceType<typeof ChangeLogDrawer> | null>(null);

function openChangeLog() {
  changeLogVisible.value = true;
}

// ---------- 保存 ----------

const saving = ref(false);

async function handleSave(silent = false): Promise<boolean> {
  if (!store.dirty || saving.value) return !(store.dirty && saving.value);
  saving.value = true;
  const result = await store.save();
  saving.value = false;

  if (result.ok) {
    if (!silent) window.$message?.success($t('page.deptProjectDist.saved'));
    // 变更记录抽屉打开时刷新
    if (changeLogVisible.value) {
      changeLogRef.value?.loadLogs();
    }
    return true;
  }
  if (!silent && result.blocked) {
    window.$message?.error($t('page.deptProjectDist.saveBlockedTitle'));
  }
  return false;
}

// ---------- 导出（默认已保存值） ----------

const exporting = ref(false);
const exportConfirmed = ref(false);

async function handleExport() {
  if (store.dirty && !exportConfirmed.value) {
    window.$dialog?.warning({
      title: $t('page.deptProjectDist.exportExcel'),
      content: $t('page.deptProjectDist.exportSavedTip'),
      positiveText: $t('common.confirm'),
      negativeText: $t('common.cancel'),
      onPositiveClick: () => {
        exportConfirmed.value = true;
        void handleExport();
      }
    });
    return;
  }
  exporting.value = true;
  try {
    await exportProjectDistXlsx({
      employees: store.visibleEmployees,
      projects: store.visibleProjects,
      savedMap: store.savedMap,
      today
    });
  } finally {
    exporting.value = false;
    exportConfirmed.value = false;
  }
}

// ---------- 离开提示（三选：保存并离开 / 放弃并离开 / 继续编辑；确认后跳转原目标路由） ----------

const leavingConfirmed = ref(false);
let pendingTo: { fullPath: string } | null = null;

function confirmLeave(targetFullPath: string) {
  const dialog = window.$dialog?.warning({
    title: $t('page.deptProjectDist.leaveConfirmTitle'),
    content: () =>
      h('div', { class: 'flex flex-col gap-12px' }, [
        h('span', null, $t('page.deptProjectDist.leaveConfirm')),
        h('div', { class: 'flex flex-wrap gap-12px' }, [
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              onClick: async () => {
                const ok = await handleSave(true);
                if (ok) {
                  leavingConfirmed.value = true;
                  dialog?.destroy();
                  void router.push(targetFullPath);
                }
              }
            },
            { default: () => $t('page.deptProjectDist.saveAndLeave') }
          ),
          h(
            NButton,
            {
              size: 'small',
              type: 'warning',
              onClick: () => {
                store.discardChanges();
                leavingConfirmed.value = true;
                dialog?.destroy();
                void router.push(targetFullPath);
              }
            },
            { default: () => $t('page.deptProjectDist.discardAndLeave') }
          ),
          h(
            NButton,
            {
              size: 'small',
              quaternary: true,
              onClick: () => {
                // 继续编辑：关闭提示，留在当前页
                dialog?.destroy();
              }
            },
            { default: () => $t('page.deptProjectDist.continueEdit') }
          )
        ])
      ]),
    // 底部默认按钮不使用（三个操作都在 content 内）
    positiveText: '',
    negativeText: '',
    maskClosable: false,
    closable: false
  });
  void dialog;
}

onBeforeRouteLeave(to => {
  if (store.dirty && !leavingConfirmed.value) {
    pendingTo = { fullPath: to.fullPath };
    confirmLeave(pendingTo.fullPath);
    return false;
  }
  return true;
});

function onBeforeUnload(ev: BeforeUnloadEvent) {
  if (store.dirty) {
    ev.preventDefault();
    ev.returnValue = '';
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', onBeforeUnload);
  // 有编辑权限的用户进入页面即直接编辑（与原型一致）
  if (canEdit.value) {
    store.enterEdit();
  }
  store.loadMatrix();
});

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload);
});
</script>

<template>
  <div class="h-full min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <DistToolbar @export="handleExport" @open-change-log="openChangeLog" @save="() => handleSave()" />
    <SaveIssues />
    <NCard :bordered="false" size="small" class="card-wrapper dist-page-card flex-1 min-h-0 overflow-hidden">
      <NSpin
        :show="store.loading"
        class="h-full flex-col-stretch"
        :content-style="{ height: '100%', display: 'flex', flexDirection: 'column' }"
      >
        <DistGrid />
      </NSpin>
    </NCard>
    <ChangeLogDrawer ref="changeLogRef" v-model:visible="changeLogVisible" />
  </div>
</template>

<style>
/* 分布页高度链：卡片内容 relative，NSpin 容器 absolute inset-0，给网格滚动容器确定高度 */
.dist-page-card .n-card__content {
  height: 100%;
  position: relative;
  overflow: hidden;
}
.dist-page-card .n-spin-container {
  position: absolute;
  inset: 0;
}
.dist-page-card .n-spin-content {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
</style>
