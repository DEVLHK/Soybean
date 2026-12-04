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

const updaterDeployed = computed(() => props.overview?.updater.deployed ?? null);
const updaterRepo = computed(() => props.overview?.updater.repo ?? null);
const updaterShaSame = computed(() => {
  const d = updaterDeployed.value;
  const r = updaterRepo.value;
  if (!d?.sha256 || !r?.sha256) return null;
  return d.sha256 === r.sha256;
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

    <NGrid responsive="screen" item-responsive cols="1 s:2" :x-gap="16">
      <NGi>
        <NDescriptions
          label-placement="left"
          :column="1"
          size="small"
          :title="$t('page.manage.onlineUpdate.mutex.typeFrontend')"
        >
          <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.frontTarget')">
            /app/hbs/oms/dist
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.distKind')">
            {{ overview?.frontend.isSymlink ? `软链接 → ${overview.frontend.realPath}` : '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.frontVersion')">
            {{ overview?.frontend.releases.find(r => r.isCurrent)?.id ?? '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.staticService')">
            <NTag type="success" size="small">{{ $t('page.manage.onlineUpdate.overview.running') }}</NTag>
          </NDescriptionsItem>
        </NDescriptions>
      </NGi>
      <NGi>
        <NDescriptions
          label-placement="left"
          :column="1"
          size="small"
          :title="$t('page.manage.onlineUpdate.mutex.typeBackend')"
        >
          <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.backDir')">
            {{ overview?.backend.repoPath }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.backCommit')">
            {{
              overview?.backend.headSha
                ? `${overview.backend.headSha.slice(0, 7)} ${overview.backend.headSubject ?? ''}`
                : '—'
            }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.omsService')">
            <NTag :type="overview?.backend.serviceActive ? 'success' : 'error'" size="small">
              {{ overview?.backend.serviceActive ? 'active' : 'inactive' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.updaterUnit')">
            <!--
              oneshot 单元 systemctl is-active 几乎恒为 inactive，
              "已配置"须看 unitConfigured（systemctl cat 探测），active 仅表示正在执行
            -->
            {{
              overview?.updater.unitConfigured === false
                ? $t('page.manage.onlineUpdate.overview.notConfigured')
                : $t('page.manage.onlineUpdate.overview.standby')
            }}
          </NDescriptionsItem>
        </NDescriptions>
      </NGi>
    </NGrid>

    <NDescriptions
      label-placement="left"
      :column="2"
      size="small"
      class="mt-8px"
      :title="$t('page.manage.onlineUpdate.manual.title')"
    >
      <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.updaterDeployed')">
        <template v-if="updaterDeployed">
          {{ updaterDeployed.version }}（{{ overview?.updater.deployed?.protocol }}） {{ updaterDeployed.path }}
        </template>
        <template v-else>{{ $t('page.manage.onlineUpdate.overview.noCopy') }}</template>
      </NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.updaterRepo')">
        {{
          updaterRepo
            ? `${updaterRepo.version}（${updaterRepo.protocol}） ${updaterRepo.path}`
            : $t('page.manage.onlineUpdate.error.E6108')
        }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.updaterSha')">
        <template v-if="updaterShaSame === null">—</template>
        <template v-else-if="updaterShaSame">{{ $t('page.manage.onlineUpdate.status.pass') }}</template>
        <template v-else>
          {{ $t('page.manage.onlineUpdate.overview.updaterSha') }}{{ $t('page.manage.onlineUpdate.status.warn') }}
        </template>
      </NDescriptionsItem>
      <NDescriptionsItem :label="$t('page.manage.onlineUpdate.overview.updaterMin')">
        {{ overview?.updater.minRequiredVersion ?? '—' }}
      </NDescriptionsItem>
    </NDescriptions>
  </NCard>
</template>

<style scoped></style>
