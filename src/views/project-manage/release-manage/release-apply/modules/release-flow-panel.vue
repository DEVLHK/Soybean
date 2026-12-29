<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { TimelineItemProps } from 'naive-ui';
import { fetchApproveRelease } from '@/service/api/release-manage';
import { useAuth } from '@/hooks/business/auth';
import { RELEASE_PERMS } from '../shared/constants';
import type { ReleaseDict } from '../shared/constants';

defineOptions({ name: 'ReleaseFlowPanel' });

const props = defineProps<{ detail: Api.ReleaseManage.ReleaseDetail; dict: ReleaseDict }>();
const emit = defineEmits<{ (e: 'changed'): void; (e: 'openMail'): void; (e: 'openWorkflow'): void }>();

const message = useMessage();
const comment = ref('');
const acting = ref(false);
const { hasAuth } = useAuth();
const canMailTemplate = computed(() => hasAuth(RELEASE_PERMS.MAIL_TEMPLATE));

watch(
  () => [props.detail.id, props.detail.workflowInstance?.currentNodeOrder, props.detail.status],
  () => {
    comment.value = '';
  }
);

const rounds = computed(() =>
  props.detail.workflowInstances.map(inst => ({
    inst,
    nodes: props.detail.nodes.filter(n => n.instanceId === inst.id)
  }))
);
const currentNode = computed(() =>
  props.detail.nodes.find(n => n.instanceId === props.detail.workflowInstanceId && n.status === 'pending')
);

const TYPE: Record<string, TimelineItemProps['type']> = {
  approved: 'success',
  pending: 'info',
  rejected: 'error',
  skipped: 'default',
  waiting: 'default'
};

function approverText(n: Api.ReleaseManage.WfInstanceNode) {
  return `${props.dict.label('WF_APPROVER_TYPE', n.approverType)}：${n.approverLabels.join('、') || '—'} · ${props.dict.label('WF_PASS_MODE', n.passMode)}`;
}

async function act(action: 'approve' | 'reject') {
  const text = comment.value.trim();
  if (action === 'reject' && !text) {
    message.warning('驳回时请填写驳回原因');
    return;
  }
  acting.value = true;
  const { data, error } = await fetchApproveRelease({ id: props.detail.id, action, comment: text });
  acting.value = false;
  if (error || !data) return;
  if (data.status === 'approved') message.success('审核全部通过，甲方邮件模板已生成');
  else if (data.status === 'rejected') message.success('已驳回');
  else message.success('已通过');
  comment.value = '';
  emit('changed');
}
</script>

<template>
  <div class="flex gap-12px max-lg:flex-col">
    <div class="min-w-0 flex-col flex-1 gap-12px">
      <NCard
        v-if="detail.status === 'draft' || detail.status === 'rejected'"
        size="small"
        :title="detail.status === 'draft' ? '预生成审批节点' : '重新提交后的审批节点'"
      >
        <template v-if="detail.matchedTemplate">
          <div class="mb-10px text-12px text-#94a3b8">
            匹配模板：{{ detail.matchedTemplate.name }}（v{{ detail.matchedTemplate.version }}）
          </div>
          <NTimeline>
            <NTimelineItem
              v-for="n in detail.previewNodes"
              :key="n.id"
              :title="n.nodeName"
              :type="TYPE[n.status]"
              :line-type="n.conditionMatched ? 'default' : 'dashed'"
            >
              <div class="text-12px text-#64748b">{{ approverText(n) }}</div>
              <NTag v-if="dict.conditionText(n.conditionExpr)" size="tiny" type="warning" class="mt-4px">
                条件：{{ dict.conditionText(n.conditionExpr) }}
              </NTag>
              <div v-if="n.comment" class="text-12px text-#94a3b8">{{ n.comment }}</div>
            </NTimelineItem>
          </NTimeline>
        </template>
        <NAlert v-else type="warning">未找到适用于该项目和环境的已启用审批流程模板</NAlert>
      </NCard>

      <NCard v-for="r in rounds" :key="r.inst.id" size="small">
        <template #header>
          <div class="flex-y-center gap-8px">
            <span>第 {{ r.inst.roundNo }} 轮审批</span>
            <NTag size="small" :bordered="false">{{ dict.label('WF_INSTANCE_STATUS', r.inst.status) }}</NTag>
          </div>
        </template>
        <template #header-extra>
          <span class="text-12px text-#94a3b8">{{ r.inst.templateName }} v{{ r.inst.templateVersion }}</span>
        </template>
        <NTimeline>
          <NTimelineItem type="success" title="发起人提交" :time="r.inst.startedAt">
            <div class="text-12px text-#64748b">{{ r.inst.startedBy }}</div>
          </NTimelineItem>
          <NTimelineItem
            v-for="n in r.nodes"
            :key="n.id"
            :type="TYPE[n.status]"
            :time="n.actedAt || undefined"
            :line-type="n.status === 'skipped' ? 'dashed' : 'default'"
          >
            <template #header>
              <div class="flex-y-center flex-wrap gap-6px">
                <span class="font-500">{{ n.nodeName }}</span>
                <NTag size="tiny" :type="TYPE[n.status]">{{ dict.label('WF_NODE_STATUS', n.status) }}</NTag>
                <NTag v-if="dict.conditionText(n.conditionExpr)" size="tiny" type="warning" :bordered="false">
                  条件：{{ dict.conditionText(n.conditionExpr) }}
                </NTag>
              </div>
            </template>
            <div class="text-12px text-#64748b">{{ approverText(n) }}</div>
            <div v-if="n.status === 'pending'" class="text-12px text-#64748b">
              候选审批人：{{ n.candidates.length ? n.candidates.join('、') : '未匹配到系统用户，可由超级管理员处理' }}
            </div>
            <template v-if="n.actions.length">
              <div v-for="(a, i) in n.actions" :key="i" class="comment">
                <b>{{ a.userName }}</b>
                {{ a.action === 'reject' ? '驳回' : '通过' }}
                <span v-if="n.actions.length > 1" class="text-#94a3b8">· {{ a.time }}</span>
                <div v-if="a.comment">审核意见：{{ a.comment }}</div>
              </div>
            </template>
            <div v-else-if="n.comment" class="text-12px text-#94a3b8">{{ n.comment }}</div>
          </NTimelineItem>
        </NTimeline>
      </NCard>
    </div>

    <div class="w-320px flex-col shrink-0 gap-12px max-lg:w-full">
      <NCard size="small" title="审核操作">
        <template v-if="detail.status === 'reviewing' && currentNode">
          <div class="mb-8px text-13px">
            当前待审节点：
            <b>{{ currentNode.nodeName }}</b>
          </div>
          <template v-if="detail.canCurrentUserApprove">
            <NInput
              v-model:value="comment"
              type="textarea"
              maxlength="1000"
              :autosize="{ minRows: 3, maxRows: 6 }"
              placeholder="审核意见（通过时可不填，驳回时必填）"
            />
            <NSpace class="mt-10px">
              <NButton type="success" :loading="acting" @click="act('approve')">审核通过</NButton>
              <NButton type="error" ghost :loading="acting" @click="act('reject')">驳回</NButton>
            </NSpace>
          </template>
          <NAlert v-else type="info" :show-icon="false">当前账号不是本节点审批人，或没有审批按钮权限。</NAlert>
        </template>
        <div v-else class="text-13px text-#64748b">
          <template v-if="detail.status === 'draft'">草稿状态，提交后进入审核。</template>
          <template v-else-if="detail.status === 'rejected'">
            已驳回，修改后可重新提交，流程从第一个审核节点重新开始，历史审批记录保留。
          </template>
          <template v-else>审核已全部完成，甲方邮件模板已生成。</template>
        </div>
        <NButton
          v-if="canMailTemplate && ['approved', 'releasing', 'released'].includes(detail.status)"
          class="mt-10px"
          type="primary"
          size="small"
          @click="emit('openMail')"
        >
          查看甲方邮件模板
        </NButton>
      </NCard>
      <NCard size="small" title="流程模板">
        <div class="text-12px text-#64748b leading-20px">
          按项目 + 目标环境匹配已启用的审批流程模板；条件节点仅在满足条件时加入，否则自动跳过。
        </div>
        <NButton text type="primary" size="small" class="mt-6px" @click="emit('openWorkflow')">查看流程配置 →</NButton>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.comment {
  margin-top: 6px;
  padding: 6px 10px;
  border-radius: 4px;
  background: rgba(148, 163, 184, 0.12);
  font-size: 12px;
  white-space: pre-wrap;
}
</style>
