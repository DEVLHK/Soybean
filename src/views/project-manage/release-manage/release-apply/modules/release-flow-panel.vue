<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchApproveRelease } from '@/service/api/release-manage';
import { useAuth } from '@/hooks/business/auth';
import { RELEASE_PERMS } from '../shared/constants';
import type { ReleaseDict } from '../shared/constants';
import { lastReleaseRejection } from '../shared/rejection';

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

const lastRejection = computed(() => {
  const d = props.detail;
  if (d.status !== 'draft' && d.status !== 'rejected') return null;
  const latest = d.workflowInstances[0] || d.workflowInstance;
  if (latest?.status === 'rejected') {
    const node = d.nodes.find(n => n.instanceId === latest.id && n.status === 'rejected');
    const action = node?.actions
      .slice()
      .reverse()
      .find(a => a.action === 'reject');
    return {
      kind: 'approval' as const,
      by: node?.actedByName || action?.userName || '—',
      node: node
        ? ['第 ', latest.roundNo, ' 轮 · ', node.nodeName].join('')
        : ['第 ', latest.roundNo, ' 轮审批'].join(''),
      time: node?.actedAt || action?.time || latest.finishedAt || '—',
      reason: node?.comment || action?.comment || '—'
    };
  }
  if (latest?.status === 'approved' || d.status === 'rejected') {
    return (
      lastReleaseRejection(d.remarks) || {
        kind: 'release' as const,
        by: '—',
        node: latest?.status === 'approved' ? '发版阶段' : '—',
        time: '—',
        reason: '备注中未找到驳回原因，请查看发版单备注及审批历史。'
      }
    );
  }
  return null;
});

const currentNode = computed(() =>
  props.detail.nodes.find(n => n.instanceId === props.detail.workflowInstanceId && n.status === 'pending')
);

type NodeKind = 'done' | 'current' | 'todo' | 'reject';

function nodeKind(status?: string | null): NodeKind {
  if (status === 'approved') return 'done';
  if (status === 'pending') return 'current';
  if (status === 'rejected') return 'reject';
  return 'todo';
}

function badgeTone(kind: NodeKind) {
  if (kind === 'done') return { color: '#166534', background: 'rgba(52,199,89,0.14)' };
  if (kind === 'current') return { color: '#005BB5', background: 'rgba(0,122,255,0.12)' };
  if (kind === 'reject') return { color: '#C41D1D', background: 'rgba(255,59,48,0.12)' };
  return { color: '#52525B', background: 'rgba(113,113,122,0.12)' };
}

function instanceTone(status?: string | null) {
  if (status === 'approved') return badgeTone('done');
  if (status === 'rejected') return badgeTone('reject');
  if (status === 'running' || status === 'reviewing' || status === 'pending')
    return { color: '#8F5000', background: 'rgba(255,159,10,0.15)' };
  return badgeTone('todo');
}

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
  if (action === 'reject') {
    message.success(data.status === 'draft' ? '已驳回，发版单已退回未提交' : '已驳回');
  } else if (data.status === 'approved') message.success('审核全部通过，甲方邮件模板已生成');
  else message.success('已通过');
  comment.value = '';
  emit('changed');
}
</script>

<template>
  <div class="rd-flow">
    <div class="rd-flow__main">
      <div v-if="lastRejection" class="rd-flow-card rd-flow-card--reject">
        <div class="rd-flow-card__title">
          {{ lastRejection.kind === 'approval' ? '最近一次审批驳回' : '最近一次发版驳回' }}
        </div>
        <div class="rd-flow-reject-grid">
          <span class="rd-muted">驳回人</span>
          <span>{{ lastRejection.by || '—' }}</span>
          <span class="rd-muted">驳回节点</span>
          <span>{{ lastRejection.node }}</span>
          <span class="rd-muted">驳回时间</span>
          <span>{{ lastRejection.time || '—' }}</span>
          <span class="rd-muted">驳回原因</span>
          <span class="rd-flow-reject-reason">{{ lastRejection.reason || '—' }}</span>
        </div>
        <div class="rd-flow-warn">
          {{
            detail.status === 'draft' ? '发版单已退回未提交，' : ''
          }}可编辑后重新提交，流程从第一个审核节点重新开始，历史审批记录保留。
        </div>
      </div>

      <div v-if="detail.status === 'draft' || detail.status === 'rejected'" class="rd-flow-card">
        <div class="rd-flow-card__title">
          {{ lastRejection || detail.status === 'rejected' ? '重新提交后的审批节点' : '预生成审批节点' }}
        </div>
        <template v-if="detail.matchedTemplate">
          <div class="rd-flow-card__hint mb-10px">
            匹配模板：{{ detail.matchedTemplate.name }}（v{{ detail.matchedTemplate.version }}）
          </div>
          <div class="rd-tl">
            <div v-for="(n, idx) in detail.previewNodes" :key="n.id" class="rd-tl__item">
              <div class="rd-tl__rail">
                <span class="rd-tl__dot todo" />
                <span v-if="idx < detail.previewNodes.length - 1" class="rd-tl__line" />
              </div>
              <div class="rd-tl__body" :class="{ 'is-last': idx === detail.previewNodes.length - 1 }">
                <div class="rd-tl__title-row">
                  <span class="rd-tl__title">{{ n.nodeName }}</span>
                </div>
                <div class="rd-tl__sub">{{ approverText(n) }}</div>
                <div v-if="dict.conditionText(n.conditionExpr)" class="rd-tl__sub">
                  条件：{{ dict.conditionText(n.conditionExpr) }}
                </div>
                <div v-if="n.comment" class="rd-tl__time">{{ n.comment }}</div>
              </div>
            </div>
          </div>
        </template>
        <NAlert v-else type="warning" :show-icon="false">未找到适用于该项目和环境的已启用审批流程模板</NAlert>
      </div>

      <div v-for="r in rounds" :key="r.inst.id" class="rd-flow-card">
        <div class="rd-flow-card__head">
          <span class="rd-flow-card__title mb-0">第 {{ r.inst.roundNo }} 轮审批</span>
          <span class="rd-pill" :style="instanceTone(r.inst.status)">
            {{ dict.label('WF_INSTANCE_STATUS', r.inst.status) }}
          </span>
          <span class="rd-flow-card__extra">{{ r.inst.templateName }} v{{ r.inst.templateVersion }}</span>
        </div>

        <div class="rd-tl">
          <div class="rd-tl__item">
            <div class="rd-tl__rail">
              <span class="rd-tl__dot done" />
              <span class="rd-tl__line" />
            </div>
            <div class="rd-tl__body">
              <div class="rd-tl__title-row">
                <span class="rd-tl__title">发起人提交</span>
              </div>
              <div class="rd-tl__sub">{{ r.inst.startedBy || '—' }}</div>
              <div v-if="r.inst.startedAt" class="rd-tl__time">{{ r.inst.startedAt }}</div>
            </div>
          </div>

          <div v-for="(n, idx) in r.nodes" :key="n.id" class="rd-tl__item">
            <div class="rd-tl__rail">
              <span class="rd-tl__dot" :class="[nodeKind(n.status), { dashed: n.status === 'skipped' }]" />
              <span v-if="idx < r.nodes.length - 1" class="rd-tl__line" :class="{ dashed: n.status === 'skipped' }" />
            </div>
            <div class="rd-tl__body" :class="{ 'is-last': idx === r.nodes.length - 1 }">
              <div class="rd-tl__title-row">
                <span class="rd-tl__title">{{ n.nodeName }}</span>
                <span class="rd-pill" :style="badgeTone(nodeKind(n.status))">
                  {{ dict.label('WF_NODE_STATUS', n.status) }}
                </span>
              </div>
              <div v-if="dict.conditionText(n.conditionExpr)" class="rd-tl__sub">
                条件：{{ dict.conditionText(n.conditionExpr) }}
              </div>
              <div class="rd-tl__sub">{{ approverText(n) }}</div>
              <div v-if="n.status === 'pending'" class="rd-tl__sub">
                候选审批人：{{ n.candidates.length ? n.candidates.join('、') : '未匹配到系统用户，可由超级管理员处理' }}
              </div>
              <template v-if="n.actions.length">
                <div v-for="(a, i) in n.actions" :key="i" class="rd-tl__comment">
                  <b>{{ a.userName }}</b>
                  {{ a.action === 'reject' ? '驳回' : '通过' }}
                  <span v-if="n.actions.length > 1" class="rd-muted">· {{ a.time }}</span>
                  <div v-if="a.comment">审核意见：{{ a.comment }}</div>
                </div>
              </template>
              <div v-else-if="n.comment" class="rd-tl__sub">{{ n.comment }}</div>
              <div v-if="n.actedAt" class="rd-tl__time">{{ n.actedAt }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="rd-flow__side">
      <div class="rd-flow-card">
        <div class="rd-flow-card__title">审核操作</div>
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
            <div class="rd-flow-actions">
              <NButton round size="small" class="rd-btn-success" :loading="acting" @click="act('approve')">
                审核通过
              </NButton>
              <NButton round size="small" class="rd-btn-danger" :loading="acting" @click="act('reject')">驳回</NButton>
            </div>
          </template>
          <div v-else class="rd-flow-info">当前账号不是本节点审批人，或没有审批按钮权限。</div>
        </template>
        <div v-else class="text-13px rd-text2">
          <template v-if="lastRejection">
            {{
              detail.status === 'draft' ? '已驳回，发版单已退回未提交。' : '已驳回。'
            }}可编辑后重新提交，流程从第一个审核节点重新开始，历史审批记录保留。
          </template>
          <template v-else-if="detail.status === 'draft'">草稿状态，提交后进入审核。</template>
          <template v-else-if="detail.status === 'rejected'">
            已驳回，修改后可重新提交，流程从第一个审核节点重新开始，历史审批记录保留。
          </template>
          <template v-else>审核已全部完成，甲方邮件模板已生成。</template>
        </div>
        <NButton
          v-if="canMailTemplate && ['approved', 'releasing', 'released'].includes(detail.status)"
          class="mt-10px"
          round
          size="small"
          type="primary"
          @click="emit('openMail')"
        >
          查看甲方邮件模板
        </NButton>
      </div>

      <div class="rd-flow-card">
        <div class="rd-flow-card__title">流程模板</div>
        <div class="rd-flow-card__desc">
          按项目 + 目标环境匹配已启用的审批流程模板；条件节点仅在满足条件时加入，否则自动跳过。
        </div>
        <button type="button" class="rd-flow-link" @click="emit('openWorkflow')">查看流程配置 →</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rd-flow {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  flex-wrap: wrap;
  color: var(--rd-text, #1d1d1f);
}
.rd-flow__main {
  flex: 1 1 520px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.rd-flow__side {
  flex: 0 1 320px;
  min-width: 280px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.rd-flow-card {
  background: var(--rd-surface, #fff);
  border: 1px solid var(--rd-border, rgba(0, 0, 0, 0.08));
  border-radius: 12px;
  padding: 14px 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.rd-flow-card--reject {
  border-color: rgba(255, 59, 48, 0.18);
}
.rd-flow-card__title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 10px;
}
.rd-flow-card__title.mb-0 {
  margin-bottom: 0;
}
.rd-flow-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.rd-flow-card__extra {
  margin-left: auto;
  font-size: 12px;
  color: var(--rd-text-3, #636366);
}
.rd-flow-card__hint,
.rd-flow-card__desc {
  font-size: 12px;
  color: var(--rd-text-3, #636366);
  line-height: 1.7;
}
.rd-flow-reject-grid {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  row-gap: 6px;
  column-gap: 10px;
  font-size: 13px;
}
.rd-flow-reject-reason {
  color: #c41d1d;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.rd-flow-warn {
  margin-top: 10px;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(255, 159, 10, 0.15);
  color: #8f5000;
  font-size: 12.5px;
}
.rd-flow-info {
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(0, 122, 255, 0.12);
  color: #005bb5;
  font-size: 12.5px;
}
.rd-flow-actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.rd-btn-success {
  --n-color: rgba(52, 199, 89, 0.14) !important;
  --n-color-hover: rgba(52, 199, 89, 0.2) !important;
  --n-color-pressed: rgba(52, 199, 89, 0.24) !important;
  --n-color-focus: rgba(52, 199, 89, 0.2) !important;
  --n-text-color: #166534 !important;
  --n-border: 0 !important;
  --n-border-hover: 0 !important;
  --n-border-pressed: 0 !important;
  --n-border-focus: 0 !important;
  font-weight: 600;
}
.rd-btn-danger {
  --n-color: transparent !important;
  --n-color-hover: rgba(255, 59, 48, 0.08) !important;
  --n-color-pressed: rgba(255, 59, 48, 0.12) !important;
  --n-color-focus: rgba(255, 59, 48, 0.08) !important;
  --n-text-color: #c41d1d !important;
  --n-border: 1px solid rgba(255, 59, 48, 0.35) !important;
  --n-border-hover: 1px solid rgba(255, 59, 48, 0.45) !important;
  --n-border-pressed: 1px solid rgba(255, 59, 48, 0.45) !important;
  --n-border-focus: 1px solid rgba(255, 59, 48, 0.45) !important;
  font-weight: 600;
}
.rd-flow-link {
  margin-top: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--rd-accent-text, #0066cc);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
}
.rd-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}
.rd-muted {
  color: var(--rd-text-3, #636366);
}
.rd-text2 {
  color: var(--rd-text-2, #515155);
}
.rd-tl {
  display: flex;
  flex-direction: column;
}
.rd-tl__item {
  display: flex;
  gap: 10px;
}
.rd-tl__rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 12px;
  flex: none;
}
.rd-tl__dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  margin-top: 4px;
  box-sizing: border-box;
  border: 2px solid rgba(0, 0, 0, 0.14);
  background: transparent;
  flex: none;
}
.rd-tl__dot.done {
  border-color: #166534;
  background: #166534;
}
.rd-tl__dot.current {
  border-color: #0066cc;
  background: transparent;
}
.rd-tl__dot.reject {
  border-color: #c41d1d;
  background: #c41d1d;
}
.rd-tl__dot.todo {
  border-color: rgba(0, 0, 0, 0.14);
  background: transparent;
}
.rd-tl__line {
  width: 2px;
  flex: 1;
  margin: 4px 0;
  background: var(--rd-border, rgba(0, 0, 0, 0.08));
}
.rd-tl__line.dashed {
  background: repeating-linear-gradient(to bottom, var(--rd-border, rgba(0, 0, 0, 0.08)) 0 3px, transparent 3px 6px);
}
.rd-tl__body {
  padding-bottom: 16px;
  min-width: 0;
}
.rd-tl__body.is-last {
  padding-bottom: 0;
}
.rd-tl__title-row {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-wrap: wrap;
}
.rd-tl__title {
  font-size: 13px;
  font-weight: 500;
}
.rd-tl__sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--rd-text-2, #515155);
}
.rd-tl__time {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--rd-text-3, #636366);
  font-variant-numeric: tabular-nums;
}
.rd-tl__comment {
  margin-top: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--rd-surface-2, #f5f5f7);
  font-size: 12px;
  white-space: pre-wrap;
}
.mb-8px {
  margin-bottom: 8px;
}
.mb-10px {
  margin-bottom: 10px;
}
.mt-10px {
  margin-top: 10px;
}
.text-13px {
  font-size: 13px;
}

html.dark .rd-flow-card {
  box-shadow: none;
}
html.dark .rd-tl__dot.done {
  border-color: #5ce07e;
  background: #5ce07e;
}
html.dark .rd-tl__dot.current {
  border-color: #4da3ff;
}
html.dark .rd-tl__dot.reject {
  border-color: #ff7a73;
  background: #ff7a73;
}
html.dark .rd-tl__dot.todo {
  border-color: rgba(255, 255, 255, 0.16);
}
html.dark .rd-flow-reject-reason {
  color: #ff7a73;
}
html.dark .rd-flow-warn {
  background: rgba(255, 214, 10, 0.16);
  color: #ffd60a;
}
html.dark .rd-flow-info {
  background: rgba(10, 132, 255, 0.2);
  color: #64b5f6;
}
html.dark .rd-btn-success {
  --n-text-color: #5ce07e !important;
}
html.dark .rd-btn-danger {
  --n-text-color: #ff7a73 !important;
  --n-border: 1px solid rgba(255, 69, 58, 0.45) !important;
}
@media (max-width: 1024px) {
  .rd-flow__side {
    flex: 1 1 100%;
    min-width: 0;
  }
}
</style>
