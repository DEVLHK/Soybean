<script setup lang="ts">
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import {
  fetchGetReleaseManualVersion,
  fetchGetReleaseManualVersions,
  fetchRestoreReleaseManualVersion
} from '@/service/api/release-manage';
import MarkdownView from './markdown-view.vue';

defineOptions({ name: 'ReleaseManualHistoryDrawer' });

const props = defineProps<{ manualId: number; canEdit: boolean }>();
const emit = defineEmits<{ (e: 'editFrom', v: Api.ReleaseManage.ManualVersion): void; (e: 'restored'): void }>();
const visible = defineModel<boolean>('visible', { default: false });

const message = useMessage();
const list = ref<Api.ReleaseManage.ManualVersion[]>([]);
const viewing = ref<Api.ReleaseManage.ManualVersion | null>(null);
const loading = ref(false);

watch(visible, async show => {
  if (!show) return;
  viewing.value = null;
  loading.value = true;
  const { data, error } = await fetchGetReleaseManualVersions(props.manualId);
  loading.value = false;
  list.value = error || !data ? [] : data.list;
});

async function fetchVersion(id: number) {
  const { data, error } = await fetchGetReleaseManualVersion(id);
  return error || !data ? null : data;
}

async function view(id: number) {
  viewing.value = await fetchVersion(id);
}

async function editFrom(id: number) {
  const v = await fetchVersion(id);
  if (!v) return;
  visible.value = false;
  emit('editFrom', v);
}

async function restore(id: number) {
  const { data, error } = await fetchRestoreReleaseManualVersion(id);
  if (error || !data) return;
  message.success(`已将 ${data.restoredFrom} 的内容恢复为草稿`);
  visible.value = false;
  emit('restored');
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="640" class="max-w-96vw">
    <NDrawerContent title="历史版本变更记录" closable>
      <NSpin :show="loading">
        <NEmpty v-if="!list.length" description="尚未发布过版本" class="py-40px" />
        <div v-for="(v, i) in list" :key="v.id" class="ver-row" :class="{ 'ver-row--on': viewing?.id === v.id }">
          <div class="min-w-0 flex-1">
            <div class="flex-y-center gap-6px">
              <b>{{ v.version }}</b>
              <NTag v-if="i === 0" size="tiny" type="success" :bordered="false">最新发布</NTag>
              <span class="text-12px text-#94a3b8">{{ v.createdAt }} · {{ v.createdByName }}</span>
            </div>
            <div class="mt-2px text-12px text-#64748b">{{ v.changeLog }}</div>
          </div>
          <NSpace :size="8" :wrap="false">
            <NButton text type="primary" size="small" @click="view(v.id)">查看</NButton>
            <template v-if="canEdit">
              <NButton text type="primary" size="small" @click="editFrom(v.id)">以此版本编辑</NButton>
              <NPopconfirm @positive-click="restore(v.id)">
                <template #trigger>
                  <NButton text type="warning" size="small">恢复为草稿</NButton>
                </template>
                将用 {{ v.version }} 的内容覆盖当前正文并置为草稿，确认？
              </NPopconfirm>
            </template>
          </NSpace>
        </div>
        <NCard v-if="viewing" size="small" :title="`${viewing.version} 内容`" class="mt-12px">
          <MarkdownView :source="viewing.contentMd || ''" />
        </NCard>
      </NSpin>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.ver-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.25);
}
.ver-row--on {
  background: rgba(100, 108, 255, 0.08);
}
</style>
