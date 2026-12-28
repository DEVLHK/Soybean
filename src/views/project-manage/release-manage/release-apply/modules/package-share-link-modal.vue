<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchSavePackageShareLink } from '@/service/api/release-manage';

defineOptions({ name: 'PackageShareLinkModal' });

const props = defineProps<{
  releaseId: number | null;
  reqNo?: string;
  /** 已保存的地址（修改时回填） */
  current?: string;
  /** first：首次打开邮件模板前填写；edit：邮件模板内修改 */
  mode?: 'first' | 'edit';
}>();
const emit = defineEmits<{ (e: 'saved', link: string): void; (e: 'cancel'): void }>();
const visible = defineModel<boolean>('visible', { default: false });

const message = useMessage();
const link = ref('');
const saving = ref(false);
let saved = false;

watch(visible, show => {
  if (show) {
    link.value = (props.current || '').trim();
    saved = false;
  }
});

const isEdit = computed(() => props.mode === 'edit');

function validate(value: string): string {
  const v = value.trim();
  if (!v) return '请填写共享给银行的资源包地址';
  if (v.length > 2000) return '共享给银行的资源包地址不能超过 2000 个字符';
  if (!/^https?:\/\/\S+$/i.test(v)) return '资源包地址须以 http:// 或 https:// 开头，且不能包含空白';
  return '';
}

async function save() {
  if (!props.releaseId) return;
  const err = validate(link.value);
  if (err) {
    message.warning(err);
    return;
  }
  saving.value = true;
  const { data, error } = await fetchSavePackageShareLink(props.releaseId, link.value.trim());
  saving.value = false;
  if (error || !data) return;
  saved = true;
  message.success(isEdit.value ? '银行资源包地址已更新，邮件模板已重新生成' : '银行资源包地址已保存');
  visible.value = false;
  emit('saved', data.packageShareLink);
}

function onUpdateShow(show: boolean) {
  visible.value = show;
  if (!show && !saved) emit('cancel');
}

function cancel() {
  onUpdateShow(false);
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="isEdit ? '修改共享给银行的资源包地址' : '填写共享给银行的资源包地址'"
    style="width: min(560px, 92vw)"
    :mask-closable="false"
    @update:show="onUpdateShow"
  >
    <div v-if="reqNo" class="mb-8px text-13px text-#64748b">
      发版单号：{{ reqNo }}。该地址将作为邮件模板「Packages / 发版资源包」中以发版单号命名的超链接。
    </div>
    <NInput
      v-model:value="link"
      :maxlength="2000"
      clearable
      placeholder="请输入共享给银行的资源包地址（http:// 或 https:// 开头）"
      @keyup.enter="save"
    />
    <template #footer>
      <NSpace justify="end">
        <NButton @click="cancel">取消</NButton>
        <NButton type="primary" :loading="saving" @click="save">
          {{ isEdit ? '保存并重新生成邮件模板' : '保存并生成邮件模板' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>
