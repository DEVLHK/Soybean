<script setup lang="ts">
import { computed } from 'vue';
import type { KmsState } from '../shared/kms';

defineOptions({ name: 'KmsInfoPanel' });

/** KMS Secret 交付物：选择 K8s Namespace 后自动生成其余字段；打开「手动修改」后申请人才能改（快捷添加在卡片标题行） */
const props = withDefaults(
  defineProps<{
    value: KmsState;
    /** 目标环境没有预设值，需要手动填写 */
    manual?: boolean;
    namespaceOptions?: { label: string; value: string }[];
    readonly?: boolean;
    /** 「手动修改」开关；关闭时自动生成的内容不可改动 */
    editable?: boolean;
    /** 同一发版单内与其他 KMS Secret 交付物重复 */
    duplicated?: boolean;
  }>(),
  {
    manual: false,
    namespaceOptions: () => [],
    readonly: false,
    editable: false,
    duplicated: false
  }
);

const emit = defineEmits<{
  (e: 'change', patch: Partial<KmsState>): void;
  (e: 'toggleEdit', value: boolean): void;
}>();

const options = computed(() => {
  const opts = [...props.namespaceOptions];
  const cur = (props.value.namespace || '').trim();
  if (cur && !opts.some(o => o.value === cur)) opts.unshift({ label: cur, value: cur });
  return opts;
});

const fields: { key: keyof KmsState; label: string; placeholder: string; max: number; full?: boolean }[] = [
  { key: 'cluster', label: 'KMS 集群', placeholder: '如 default', max: 128 },
  { key: 'secretPath', label: '目标 Secret 路径', placeholder: '选择 Namespace 后自动生成', max: 255 },
  { key: 'fileName', label: '文件名', placeholder: '选择 Namespace 后自动生成', max: 128, full: true },
  {
    key: 'gitlabPath',
    label: 'GitLab 完整路径',
    placeholder: 'https://.../目录/文件名',
    max: 1000,
    full: true
  }
];
</script>

<template>
  <div class="kms-panel">
    <NAlert v-if="manual && !readonly" type="info" :show-icon="false" class="mb-8px">
      当前发版单的目标环境没有预设 KMS 信息，请打开「手动修改」后填写。
    </NAlert>
    <div class="kms-grid">
      <div class="kms-field">
        <span class="kms-label">
          <span class="text-#d03050">*</span>
          K8s Namespace
        </span>
        <NSelect
          :value="value.namespace || null"
          :options="options"
          size="small"
          filterable
          clearable
          placeholder="选择 K8s Namespace"
          :consistent-menu-width="false"
          :disabled="readonly"
          :status="duplicated ? 'error' : undefined"
          @update:value="(v: string | null) => emit('change', { namespace: v || '' })"
        />
        <span v-if="duplicated" class="text-12px text-#d03050">同一发版单内 Namespace 不能重复</span>
      </div>
      <div class="kms-field">
        <span class="kms-label">手动修改</span>
        <div class="h-28px flex-y-center gap-8px">
          <NSwitch
            size="small"
            :value="editable"
            :disabled="readonly"
            @update:value="(v: boolean) => emit('toggleEdit', v)"
          />
          <span v-if="!readonly" class="kms-label">
            {{ editable ? '关闭后恢复为自动生成的内容' : '以下内容自动生成，打开后可修改' }}
          </span>
        </div>
      </div>
      <div v-for="f in fields" :key="f.key" class="kms-field" :class="{ 'kms-field--full': f.full }">
        <span class="kms-label">
          <span class="text-#d03050">*</span>
          {{ f.label }}
        </span>
        <NInput
          :value="value[f.key]"
          size="small"
          :maxlength="f.max"
          :placeholder="f.placeholder"
          :disabled="readonly || !editable"
          @update:value="(v: string) => emit('change', { [f.key]: v.trim() })"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.kms-panel {
  margin-bottom: 8px;
}
.kms-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 10px;
}
.kms-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.kms-field--full {
  grid-column: 1 / -1;
}
.kms-label {
  font-size: 12px;
  line-height: 1.2;
  color: #64748b;
}
@media (max-width: 760px) {
  .kms-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
