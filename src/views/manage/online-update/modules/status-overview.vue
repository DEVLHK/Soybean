<script setup lang="ts">
import { computed } from 'vue';

defineOptions({ name: 'StatusOverview' });

interface Props {
  overview: Api.OnlineUpdate.Overview | null;
}

const props = defineProps<Props>();

const mutexI18n = computed(() => {
  const busy = props.overview?.busy;
  if (busy) {
    return {
      type: 'warning' as const,
      title: props.overview ? '互斥锁已被占用' : '',
      body: `{operator} 正在执行「{type}」，开始于 {startedAt}。另一类更新按钮已禁用，避免两边同时动文件。`
        .replace('{operator}', busy.operator)
        .replace('{type}', busy.type === 'frontend' || busy.type === 'rollback_frontend' ? '前端发布' : '后端更新')
        .replace('{startedAt}', busy.startedAt ?? '—')
    };
  }
  return {
    type: 'info' as const,
    title: '互斥锁空闲',
    body: '前端发布与后端更新共用一把全局锁；任何一方运行时，另一方的按钮会被禁用。'
  };
});
</script>

<template>
  <NCard :title="$t('page.manage.onlineUpdate.overview.title')" :bordered="false" size="small" class="card-wrapper">
    <NAlert :type="mutexI18n.type" class="mb-12px">
      <template #header>{{ mutexI18n.title }}</template>
      {{ mutexI18n.body }}
    </NAlert>
    <NAlert
      v-if="overview && overview.layoutOk === false"
      type="error"
      class="mb-12px"
      :title="$t('page.manage.onlineUpdate.error.E6201')"
    >
      {{ overview.layoutError?.msg }}
    </NAlert>

    <!-- 两个独立小卡：前端 / 后端（对应原型 Grid 单元：圆角边框卡 + 键值行 + 状态胶囊） -->
    <div class="grid grid-cols-2 gap-16px lt-md:grid-cols-1">
      <div
        class="rd-16px b-1 b-solid b-[rgba(0,0,0,0.15)] dark:b-[rgba(255,255,255,0.15)] p-20px flex flex-col gap-16px min-w-0"
      >
        <div class="divide-y divide-[rgba(128,128,128,0.12)] flex flex-col">
          <div class="flex items-start gap-16px py-8px text-14px lh-20px">
            <span class="w-132px shrink-0 op-60">{{ $t('page.manage.onlineUpdate.overview.frontTarget') }}</span>
            <span class="min-w-0 flex-1 break-all">/app/hbs/oms/dist</span>
          </div>
          <div class="flex items-start gap-16px py-8px text-14px lh-20px">
            <span class="w-132px shrink-0 op-60">{{ $t('page.manage.onlineUpdate.overview.distKind') }}</span>
            <span class="min-w-0 flex-1 break-all">
              {{ overview?.frontend.isSymlink ? `软链接 → ${overview.frontend.realPath}` : '—' }}
            </span>
          </div>
          <div class="flex items-start gap-16px py-8px text-14px lh-20px">
            <span class="w-132px shrink-0 op-60">{{ $t('page.manage.onlineUpdate.overview.frontVersion') }}</span>
            <span class="min-w-0 flex-1 break-all">
              {{ overview?.frontend.releases.find(r => r.isCurrent)?.id ?? '—' }}
            </span>
          </div>
          <div class="flex items-start gap-16px py-8px text-14px lh-20px">
            <span class="w-132px shrink-0 op-60">{{ $t('page.manage.onlineUpdate.overview.staticService') }}</span>
            <span class="min-w-0 flex-1">
              <NTag round :bordered="false" size="small" type="success">
                <template #icon>
                  <span class="inline-block w-6px h-6px rd-full bg-current" />
                </template>
                {{ $t('page.manage.onlineUpdate.overview.running') }}
              </NTag>
            </span>
          </div>
        </div>
      </div>

      <div
        class="rd-16px b-1 b-solid b-[rgba(0,0,0,0.15)] dark:b-[rgba(255,255,255,0.15)] p-20px flex flex-col gap-16px min-w-0"
      >
        <div class="divide-y divide-[rgba(128,128,128,0.12)] flex flex-col">
          <div class="flex items-start gap-16px py-8px text-14px lh-20px">
            <span class="w-132px shrink-0 op-60">{{ $t('page.manage.onlineUpdate.overview.backDir') }}</span>
            <span class="min-w-0 flex-1 break-all">{{ overview?.backend.repoPath ?? '—' }}</span>
          </div>
          <div class="flex items-start gap-16px py-8px text-14px lh-20px">
            <span class="w-132px shrink-0 op-60">{{ $t('page.manage.onlineUpdate.overview.backCommit') }}</span>
            <span class="min-w-0 flex-1 break-all">
              {{
                overview?.backend.headSha
                  ? `${overview.backend.headSha.slice(0, 7)} ${overview.backend.headSubject ?? ''}`
                  : '—'
              }}
            </span>
          </div>
          <div class="flex items-start gap-16px py-8px text-14px lh-20px">
            <span class="w-132px shrink-0 op-60">{{ $t('page.manage.onlineUpdate.overview.omsService') }}</span>
            <span class="min-w-0 flex-1">
              <NTag round :bordered="false" size="small" :type="overview?.backend.serviceActive ? 'success' : 'error'">
                <template #icon>
                  <span class="inline-block w-6px h-6px rd-full bg-current" />
                </template>
                {{
                  overview?.backend.serviceActive
                    ? `active${overview.backend.port ? `，端口 ${overview.backend.port}` : ''}`
                    : 'inactive'
                }}
              </NTag>
            </span>
          </div>
          <div class="flex items-start gap-16px py-8px text-14px lh-20px">
            <span class="w-132px shrink-0 op-60">{{ $t('page.manage.onlineUpdate.overview.updaterUnit') }}</span>
            <span class="min-w-0 flex-1">
              <!-- oneshot 单元 is-active 几乎恒为 inactive，"已配置"看 unitConfigured（systemctl cat） -->
              <NTag
                round
                :bordered="false"
                size="small"
                :type="overview?.updater.unitConfigured === false ? 'error' : 'default'"
              >
                <template #icon>
                  <span class="inline-block w-6px h-6px rd-full bg-current" />
                </template>
                {{
                  overview?.updater.unitConfigured === false
                    ? $t('page.manage.onlineUpdate.overview.notConfigured')
                    : $t('page.manage.onlineUpdate.overview.standby')
                }}
              </NTag>
            </span>
          </div>
        </div>
      </div>
    </div>
  </NCard>
</template>

<style scoped></style>
