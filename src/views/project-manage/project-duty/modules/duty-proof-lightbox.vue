<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue';
import { NButton } from 'naive-ui';
import { resolveProofUrl } from '../shared/duty';

defineOptions({ name: 'DutyProofLightbox' });

interface Props {
  show: boolean;
  proofs: Api.ProjectDuty.ProofItem[];
  index: number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  'update:index': [value: number];
}>();

const current = computed(() => props.proofs[props.index] ?? null);

function prev() {
  if (props.proofs.length <= 1) return;
  emit('update:index', (props.index - 1 + props.proofs.length) % props.proofs.length);
}

function next() {
  if (props.proofs.length <= 1) return;
  emit('update:index', (props.index + 1) % props.proofs.length);
}

function onKeydown(e: KeyboardEvent) {
  if (!props.show) return;
  if (e.key === 'Escape') emit('update:show', false);
  else if (e.key === 'ArrowLeft') prev();
  else if (e.key === 'ArrowRight') next();
}

watch(
  () => props.show,
  val => {
    if (val) document.addEventListener('keydown', onKeydown);
    else document.removeEventListener('keydown', onKeydown);
  }
);

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div v-if="show && current" class="lightbox-mask" @click="emit('update:show', false)">
      <div class="lightbox-card" @click.stop>
        <div class="lightbox-head">
          <span class="text-14px font-700 text-#1f2937">
            {{ current.fileName }} （{{ index + 1 }} / {{ proofs.length }}）
          </span>
          <button type="button" class="lightbox-close" @click="emit('update:show', false)">✕</button>
        </div>

        <div class="lightbox-body">
          <img :src="resolveProofUrl(current.url)" :alt="current.fileName" class="lightbox-img" />
        </div>

        <div class="lightbox-foot">
          <span class="text-12px text-#6b7280">上传时间：{{ current.uploadedAt || '—' }}</span>
          <div class="flex items-center gap-8px">
            <NButton size="small" :disabled="proofs.length <= 1" @click="prev">上一张</NButton>
            <NButton size="small" :disabled="proofs.length <= 1" @click="next">下一张</NButton>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.lightbox-mask {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.65);
}

.lightbox-card {
  width: min(760px, 92vw);
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
}

.lightbox-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid #f0f0f4;
}

.lightbox-close {
  border: none;
  background: transparent;
  color: #6b7280;
  font-size: 16px;
  cursor: pointer;
}

.lightbox-body {
  padding: 16px 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f9fafb;
  overflow: auto;
}

.lightbox-img {
  max-width: 100%;
  max-height: 65vh;
  border-radius: 8px;
  object-fit: contain;
}

.lightbox-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  border-top: 1px solid #f0f0f4;
}
</style>
