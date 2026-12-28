<script setup lang="ts">
import { computed } from 'vue';
import type { SelectOption } from 'naive-ui';
import type { ReleaseDict } from '../../release-apply/shared/constants';

defineOptions({ name: 'ReleaseWorkflowNodeRow' });

const props = defineProps<{ index: number; total: number; dict: ReleaseDict; readonly: boolean }>();
const emit = defineEmits<{ (e: 'move', dir: -1 | 1): void; (e: 'remove'): void }>();
const node = defineModel<Api.ReleaseManage.WfNode>('node', { required: true });

function patch(p: Partial<Api.ReleaseManage.WfNode>) {
  node.value = { ...node.value, ...p };
}

const targetOptions = computed<SelectOption[]>(() => {
  const b = props.dict.base.value;
  if (!b) return [];
  if (node.value.approverType === 'role')
    return b.roles.map(r => ({ label: `${r.roleName}（${r.roleCode}）`, value: r.roleCode }));
  if (node.value.approverType === 'user')
    return b.users.map(u => ({ label: `${u.nickName}（${u.userName}）`, value: String(u.id) }));
  return b.posts.map(p => ({ label: `${p.postName}（${p.projects.length} 个项目）`, value: p.postName }));
});

const conditionOptions = computed<SelectOption[]>(() => {
  const base = props.dict.items('WF_CONDITION').map(x => ({ label: x.label, value: x.code }));
  const extra = props.dict
    .items('RELEASE_DELIVERABLE_TYPE')
    .filter(t => !base.some(b => b.value === `type:${t.code}`))
    .map(t => ({ label: `含 ${t.label}`, value: `type:${t.code}` }));
  return [...base, ...extra];
});

const logic = computed(() => (node.value.conditionExpr.all ? 'all' : 'any'));
const conditions = computed(() => node.value.conditionExpr.any || node.value.conditionExpr.all || []);

function setConditions(values: string[], mode: 'any' | 'all' = logic.value) {
  patch({ conditionExpr: values.length ? { [mode]: values } : { always: true } });
}
</script>

<template>
  <div class="node-row" :class="{ 'node-row--cond': conditions.length }">
    <div class="flex-y-center gap-8px">
      <span class="no">{{ index + 1 }}</span>
      <NInput
        :value="node.nodeName"
        :disabled="readonly"
        size="small"
        maxlength="100"
        placeholder="节点名称"
        class="!w-220px"
        @update:value="v => patch({ nodeName: v })"
      />
      <NTag v-if="conditions.length" size="small" type="warning" :bordered="false">条件节点</NTag>
      <div class="flex-1" />
      <template v-if="!readonly">
        <NButton size="tiny" quaternary :disabled="index === 0" @click="emit('move', -1)">上移</NButton>
        <NButton size="tiny" quaternary :disabled="index === total - 1" @click="emit('move', 1)">下移</NButton>
        <NButton size="tiny" quaternary type="error" @click="emit('remove')">删除</NButton>
      </template>
    </div>
    <div class="fields">
      <label>
        <span>审批人类型</span>
        <NSelect
          :value="node.approverType"
          :disabled="readonly"
          size="small"
          :options="dict.options('WF_APPROVER_TYPE')"
          @update:value="v => patch({ approverType: v, approverTargets: [] })"
        />
      </label>
      <label class="wide">
        <span>审批对象</span>
        <NSelect
          :value="node.approverTargets"
          :disabled="readonly"
          size="small"
          multiple
          filterable
          :max-tag-count="3"
          :options="targetOptions"
          placeholder="请选择"
          @update:value="v => patch({ approverTargets: v })"
        />
      </label>
      <label>
        <span>通过方式</span>
        <NSelect
          :value="node.passMode"
          :disabled="readonly"
          size="small"
          :options="dict.options('WF_PASS_MODE')"
          @update:value="v => patch({ passMode: v })"
        />
      </label>
      <label class="full">
        <span>触发条件</span>
        <div class="flex gap-8px">
          <NSelect
            v-if="conditions.length > 1"
            :value="logic"
            :disabled="readonly"
            size="small"
            class="!w-130px shrink-0"
            :options="[
              { label: '满足任一', value: 'any' },
              { label: '全部满足', value: 'all' }
            ]"
            @update:value="v => setConditions(conditions, v)"
          />
          <NSelect
            :value="conditions"
            :disabled="readonly"
            size="small"
            multiple
            filterable
            clearable
            :options="conditionOptions"
            placeholder="始终触发（不选条件）"
            @update:value="v => setConditions(v)"
          />
        </div>
      </label>
    </div>
    <div v-if="node.approverType === 'post'" class="mt-6px text-12px text-#94a3b8">
      按发版申请所属项目的同名岗位解析成员；系统账号需与员工工号、邮箱或姓名一致才能匹配。
    </div>
  </div>
</template>

<style scoped>
.node-row {
  padding: 12px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 8px;
}
.node-row--cond {
  border-style: dashed;
  border-color: #f0a020;
}
.no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #646cff;
  color: #fff;
  font-size: 12px;
}
.fields {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr) 180px;
  gap: 10px 12px;
  margin-top: 10px;
}
.fields label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #64748b;
}
.full {
  grid-column: 1 / -1;
}
@media (max-width: 900px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
