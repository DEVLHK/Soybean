<script setup lang="ts">
import { ref, watch } from 'vue';
import { $t } from '@/locales';
import { useProjectPlanStore } from '@/store/modules/project-plan';
import { statusText } from '../shared/use-status-flow';

defineOptions({ name: 'PlanAuditLogList' });

const props = defineProps<{ taskId: number }>();

const store = useProjectPlanStore();

const logs = ref<Api.ProjectPlan.AuditLog[]>([]);
const loading = ref(false);

async function load() {
  if (!props.taskId) return;
  loading.value = true;
  const { data } = await store.loadTaskAuditLogs(props.taskId);
  logs.value = data ?? [];
  loading.value = false;
}

watch(() => props.taskId, load, { immediate: true });

function fmtStatus(s?: string | null) {
  if (!s) return '—';
  return statusText(s as Api.ProjectPlan.TaskStatus);
}
</script>

<template>
  <div class="flex flex-col gap-8px">
    <NSpin :show="loading" size="small">
      <NEmpty
        v-if="!logs.length"
        :description="$t('page.projectManage.projectPlan.log.empty')"
        size="small"
        class="py-8px"
      />
      <div v-for="log in logs" :key="log.logId" class="flex flex-col gap-2px rd-4px px-8px py-6px">
        <div class="flex items-center gap-8px text-13px">
          <span class="op-60">{{ log.createdAt }}</span>
          <span>{{ log.actorName }}</span>
          <NTag v-if="log.override" size="small" type="warning">
            {{ $t('page.projectManage.projectPlan.log.overrideTag') }}
          </NTag>
        </div>
        <div class="text-13px">{{ fmtStatus(log.fromStatus) }} → {{ fmtStatus(log.toStatus) }}</div>
        <div v-if="log.reason" class="text-12px text-warning">{{ log.reason }}</div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped></style>
