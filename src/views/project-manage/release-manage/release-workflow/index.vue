<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import {
  fetchDeleteReleaseWorkflow,
  fetchGetReleaseWorkflows,
  fetchSaveReleaseWorkflow,
  fetchToggleReleaseWorkflow
} from '@/service/api/release-manage';
import { useAuth } from '@/hooks/business/auth';
import { RELEASE_PERMS, useReleaseDict } from '../release-apply/shared/constants';
import WorkflowNodeRow from './modules/workflow-node-row.vue';

defineOptions({ name: 'ReleaseWorkflowPage' });

type Tpl = Api.ReleaseManage.WfTemplate;
type Node = Api.ReleaseManage.WfNode;

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const dict = useReleaseDict([
  'WF_APPROVER_TYPE',
  'WF_PASS_MODE',
  'WF_TEMPLATE_STATUS',
  'WF_CONDITION',
  'RELEASE_ENV',
  'RELEASE_DELIVERABLE_TYPE'
]);
const canEdit = computed(() => hasAuth(RELEASE_PERMS.WF_EDIT));

const templates = ref<Tpl[]>([]);
const loading = ref(false);
const saving = ref(false);
const form = ref<Api.ReleaseManage.WfSaveBody | null>(null);
const keys = ref<number[]>([]);
const snapshot = ref('');
let seq = 0;

const currentTpl = computed(() => templates.value.find(t => t.id === form.value?.id) || null);
const dirty = computed(() => !!form.value && JSON.stringify(form.value) !== snapshot.value);
const projectOptions = computed(() => [{ label: '全部项目', value: '*' }, ...dict.projectOptions.value]);
const envOptions = computed(() => [{ label: '全部环境', value: '*' }, ...dict.options('RELEASE_ENV')]);

function newNode(): Node {
  return {
    nodeName: '新审核节点',
    approverType: (dict.items('WF_APPROVER_TYPE')[0]?.code || 'role') as Api.ReleaseManage.ApproverType,
    approverTargets: [],
    passMode: (dict.items('WF_PASS_MODE')[0]?.code || 'any') as Api.ReleaseManage.PassMode,
    conditionExpr: { always: true }
  };
}

function setForm(body: Api.ReleaseManage.WfSaveBody | null, clean = true) {
  form.value = body;
  keys.value = body ? body.nodes.map(() => ++seq) : [];
  snapshot.value = body && clean ? JSON.stringify(body) : '';
}

function toBody(t: Tpl): Api.ReleaseManage.WfSaveBody {
  return {
    id: t.id,
    bizType: t.bizType,
    name: t.name,
    projectId: t.projectId,
    envCode: t.envCode,
    status: t.status,
    description: t.description,
    nodes: t.nodes.map(n => ({
      nodeName: n.nodeName,
      approverType: n.approverType,
      approverTargets: [...n.approverTargets],
      passMode: n.passMode,
      conditionExpr: JSON.parse(JSON.stringify(n.conditionExpr))
    }))
  };
}

async function load(selectId?: number | null) {
  loading.value = true;
  const { data, error } = await fetchGetReleaseWorkflows();
  loading.value = false;
  if (error || !data) return;
  templates.value = data.list;
  const target = templates.value.find(t => t.id === selectId) || templates.value[0];
  setForm(target ? toBody(target) : null);
}

function guard(fn: () => void) {
  if (!dirty.value) {
    fn();
    return;
  }
  dialog.warning({
    title: '放弃未保存的修改？',
    content: '当前流程模板有未保存的修改。',
    positiveText: '放弃修改',
    negativeText: '继续编辑',
    onPositiveClick: fn
  });
}

function pick(t: Tpl) {
  if (form.value?.id === t.id) return;
  guard(() => setForm(toBody(t)));
}

function create() {
  guard(() =>
    setForm(
      {
        id: null,
        bizType: 'RELEASE_APPLY',
        name: '新流程模板',
        projectId: '*',
        envCode: '*',
        status: 'enabled',
        description: '',
        nodes: [newNode()]
      },
      false
    )
  );
}

function addNode() {
  form.value?.nodes.push(newNode());
  keys.value.push(++seq);
}

function removeNode(i: number) {
  form.value?.nodes.splice(i, 1);
  keys.value.splice(i, 1);
}

function moveNode(i: number, dir: -1 | 1) {
  const nodes = form.value?.nodes;
  const j = i + dir;
  if (!nodes || j < 0 || j >= nodes.length) return;
  [nodes[i], nodes[j]] = [nodes[j], nodes[i]];
  [keys.value[i], keys.value[j]] = [keys.value[j], keys.value[i]];
}

function targetLabel(n: Node) {
  const b = dict.base.value;
  return n.approverTargets
    .map(t => {
      if (n.approverType === 'role') return b?.roles.find(r => r.roleCode === t)?.roleName || t;
      if (n.approverType === 'user') return b?.users.find(u => String(u.id) === t)?.nickName || t;
      return t;
    })
    .join('、');
}

async function save() {
  const f = form.value;
  if (!f) return;
  if (!f.name.trim()) return message.warning('请填写模板名称');
  if (!f.nodes.length) return message.warning('请至少配置一个审批节点');
  const bad = f.nodes.findIndex(n => !n.nodeName.trim() || !n.approverTargets.length);
  if (bad >= 0) return message.warning(`第 ${bad + 1} 个节点需填写名称并选择审批对象`);
  if (!f.nodes.some(n => n.conditionExpr.always)) return message.warning('至少需要一个始终触发的审批节点');
  saving.value = true;
  const { data, error } = await fetchSaveReleaseWorkflow(f);
  saving.value = false;
  if (error || !data) return;
  message.success(`流程模板已保存（v${data.version}）`);
  load(data.id);
}

async function toggle(t: Tpl, on: boolean) {
  const status = on ? 'enabled' : 'disabled';
  const { error } = await fetchToggleReleaseWorkflow({ id: t.id, status });
  if (error) return;
  t.status = status;
  if (form.value?.id === t.id) {
    const wasClean = !dirty.value;
    form.value.status = status;
    if (wasClean) snapshot.value = JSON.stringify(form.value);
    else snapshot.value = JSON.stringify({ ...JSON.parse(snapshot.value), status });
  }
  message.success(on ? '已启用' : '已停用');
}

async function remove(t: Tpl) {
  const { error } = await fetchDeleteReleaseWorkflow(t.id);
  if (error) return;
  message.success('流程模板已删除');
  load(form.value?.id === t.id ? null : form.value?.id);
}

function envText(code: string) {
  return code === '*' ? '全部环境' : dict.label('RELEASE_ENV', code);
}

onMounted(async () => {
  await dict.load();
  load();
});
</script>

<template>
  <div class="h-full min-h-560px flex gap-12px">
    <NCard
      :bordered="false"
      size="small"
      title="流程模板"
      class="card-wrapper w-300px shrink-0"
      content-style="overflow:auto;"
    >
      <template #header-extra>
        <NButton v-if="canEdit" size="small" type="primary" @click="create">+ 新建模板</NButton>
      </template>
      <NSpin :show="loading">
        <div
          v-for="t in templates"
          :key="t.id"
          class="tpl-item"
          :class="{ 'tpl-item--on': form?.id === t.id }"
          @click="pick(t)"
        >
          <div class="flex-y-center gap-6px">
            <span class="min-w-0 flex-1 truncate font-500">{{ t.name }}</span>
            <NTag size="tiny" :bordered="false">v{{ t.version }}</NTag>
          </div>
          <div class="mt-4px text-12px text-#94a3b8">
            {{ t.projectId === '*' ? '全部项目' : t.projectId }} · {{ envText(t.envCode) }} ·
            {{ t.nodes.length }} 个节点
          </div>
          <div class="mt-6px flex-y-center gap-8px" @click.stop>
            <NSwitch
              size="small"
              :value="t.status === 'enabled'"
              :disabled="!canEdit"
              @update:value="v => toggle(t, v)"
            />
            <span class="text-12px">{{ dict.label('WF_TEMPLATE_STATUS', t.status) }}</span>
            <div class="flex-1" />
            <NPopconfirm v-if="canEdit" @positive-click="remove(t)">
              <template #trigger>
                <NButton text type="error" size="tiny">删除</NButton>
              </template>
              确认删除流程模板「{{ t.name }}」？
            </NPopconfirm>
          </div>
        </div>
        <NEmpty v-if="!templates.length" description="暂无流程模板" class="py-30px" />
      </NSpin>
    </NCard>

    <NCard :bordered="false" size="small" class="card-wrapper min-w-0 flex-1" content-style="overflow:auto;">
      <template v-if="form" #header>
        <div class="flex-y-center gap-8px">
          <span>{{ form.id ? '编辑流程模板' : '新建流程模板' }}</span>
          <NTag v-if="currentTpl" size="small" :bordered="false">v{{ currentTpl.version }}</NTag>
          <NTag v-if="dirty" size="small" type="warning" :bordered="false">未保存</NTag>
        </div>
      </template>
      <template v-if="form && canEdit" #header-extra>
        <NSpace>
          <NButton size="small" :disabled="!dirty" @click="load(form.id)">放弃修改</NButton>
          <NButton size="small" type="primary" :loading="saving" @click="save">保存模板</NButton>
        </NSpace>
      </template>

      <div v-if="form" class="flex-col gap-14px">
        <NForm :model="form" label-placement="top" size="small" :show-feedback="false" :disabled="!canEdit">
          <div class="grid grid-cols-1 gap-12px lg:grid-cols-4">
            <NFormItem label="模板名称" required>
              <NInput v-model:value="form.name" maxlength="100" />
            </NFormItem>
            <NFormItem label="适用项目">
              <NSelect v-model:value="form.projectId" :options="projectOptions" filterable />
            </NFormItem>
            <NFormItem label="适用环境">
              <NSelect v-model:value="form.envCode" :options="envOptions" />
            </NFormItem>
            <NFormItem label="状态">
              <NSelect v-model:value="form.status" :options="dict.options('WF_TEMPLATE_STATUS')" />
            </NFormItem>
            <NFormItem label="说明" class="lg:col-span-4">
              <NInput v-model:value="form.description" maxlength="500" />
            </NFormItem>
          </div>
        </NForm>

        <div>
          <div class="flow">
            <div class="chip chip--end">发起人提交</div>
            <template v-for="(n, i) in form.nodes" :key="keys[i]">
              <span class="text-#94a3b8">→</span>
              <div class="chip" :class="{ 'chip--cond': !n.conditionExpr.always }">
                <div class="font-500">{{ n.nodeName || '未命名节点' }}</div>
                <div class="text-11px text-#94a3b8">
                  {{ targetLabel(n) || '未配置审批人' }}{{ n.conditionExpr.always ? '' : ' · 条件' }}
                </div>
              </div>
            </template>
            <span class="text-#94a3b8">→</span>
            <div class="chip chip--end">审核完成 → 生成甲方邮件</div>
          </div>
          <div class="mt-6px text-12px text-#94a3b8">
            虚线节点为条件分支：仅当满足条件时加入流程，否则自动跳过。修改节点后模板版本递增，审批中的单据仍按提交时的流程执行。
          </div>
        </div>

        <WorkflowNodeRow
          v-for="(n, i) in form.nodes"
          :key="keys[i]"
          v-model:node="form.nodes[i]"
          :index="i"
          :total="form.nodes.length"
          :dict="dict"
          :readonly="!canEdit"
          @move="d => moveNode(i, d)"
          @remove="removeNode(i)"
        />
        <NButton v-if="canEdit" dashed type="primary" @click="addNode">+ 新增节点</NButton>
      </div>
      <NEmpty v-else description="请选择或新建流程模板" class="py-80px" />
    </NCard>
  </div>
</template>

<style scoped>
.tpl-item {
  padding: 10px 12px;
  margin-bottom: 8px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  border-radius: 8px;
  cursor: pointer;
}
.tpl-item--on {
  border-color: #646cff;
  background: rgba(100, 108, 255, 0.08);
}
.flow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.chip {
  padding: 6px 12px;
  border: 1px solid #646cff;
  border-radius: 6px;
  font-size: 12px;
}
.chip--cond {
  border-style: dashed;
  border-color: #f0a020;
}
.chip--end {
  border-color: rgba(148, 163, 184, 0.5);
  background: rgba(148, 163, 184, 0.1);
}
</style>
