<script lang="ts">
/** 预览形状在本次会话内记住（截图 12 沿用上次选择） */
const cropShapeSession: { value: 'circle' | 'square' } = { value: 'circle' };
</script>

<script setup lang="ts">
/**
 * 头像裁剪弹窗（需求《dept-employee-avatar-部门员工头像》UI-SPEC 2.4 / 截图 08、09、12）：
 * 原生 <canvas> 300×300，中间 240 裁剪框；拖动平移（不能拖出留白）、缩放 100%–400%；
 * 输出 256×256 WEBP（quality .85，浏览器不支持时 JPEG .88），白底方图。
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { $t } from '@/locales';

defineOptions({
  name: 'EmployeeAvatarCropper'
});

interface Props {
  /** 待裁剪图片（本地 File 的 object URL） */
  src: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'confirm', blob: Blob): void;
}>();

const visible = defineModel<boolean>('show', { default: false });

const CANVAS_SIZE = 300;
const BOX = 240;
const BOX0 = (CANVAS_SIZE - BOX) / 2; // 30
const CENTER = CANVAS_SIZE / 2;

const canvasRef = ref<HTMLCanvasElement | null>(null);

const zoom = ref(100);
const shape = ref<'circle' | 'square'>(cropShapeSession.value);

watch(shape, value => {
  cropShapeSession.value = value;
});

let image: HTMLImageElement | null = null;
let imgW = 0;
let imgH = 0;
let baseScale = 1; // 100% 时短边恰好铺满裁剪框
let offsetX = BOX0;
let offsetY = BOX0;
let dragging = false;
let lastX = 0;
let lastY = 0;

const dpr = Math.min(window.devicePixelRatio || 1, 2);

const dispScale = computed(() => (baseScale * zoom.value) / 100);

const previewUrl = ref('');

function clampOffset() {
  const dispW = imgW * dispScale.value;
  const dispH = imgH * dispScale.value;
  offsetX = Math.min(BOX0, Math.max(BOX0 + BOX - dispW, offsetX));
  offsetY = Math.min(BOX0, Math.max(BOX0 + BOX - dispH, offsetY));
}

function draw() {
  const canvas = canvasRef.value;
  if (!canvas || !image) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.drawImage(image, offsetX, offsetY, imgW * dispScale.value, imgH * dispScale.value);

  // 框外半透明遮罩（挖掉 240 裁剪框）
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.rect(BOX0, BOX0, BOX, BOX);
  ctx.fill('evenodd');

  // 白色虚线框（圆形 / 方形随预览形状）
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  if (shape.value === 'circle') {
    ctx.arc(CENTER, CENTER, BOX / 2, 0, Math.PI * 2);
  } else {
    ctx.rect(BOX0, BOX0, BOX, BOX);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

/** 渲染 256×256 输出（预览与确定共用） */
function renderOutput(target: CanvasRenderingContext2D): boolean {
  if (!image) return false;
  target.fillStyle = '#fff';
  target.fillRect(0, 0, 256, 256);
  const s = 1 / dispScale.value;
  target.drawImage(image, (BOX0 - offsetX) * s, (BOX0 - offsetY) * s, BOX * s, BOX * s, 0, 0, 256, 256);
  return true;
}

function repaint() {
  clampOffset();
  draw();
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx || !renderOutput(ctx)) return;
  previewUrl.value = canvas.toDataURL('image/png');
}

function loadImage() {
  image = null;
  previewUrl.value = '';
  const img = new Image();
  img.addEventListener('load', () => {
    image = img;
    imgW = img.naturalWidth;
    imgH = img.naturalHeight;
    baseScale = BOX / Math.min(imgW, imgH);
    resetView();
  });
  img.src = props.src;
}

function resetView() {
  zoom.value = 100;
  const dispW = imgW * dispScale.value;
  const dispH = imgH * dispScale.value;
  offsetX = CENTER - dispW / 2;
  offsetY = CENTER - dispH / 2;
  repaint();
}

function reset() {
  resetView();
}

function setZoom(next: number) {
  const clamped = Math.min(400, Math.max(100, next));
  if (clamped === zoom.value) return;
  // 缩放时保持裁剪框中心对应的图像点不动
  const srcPointX = (CENTER - offsetX) / dispScale.value;
  const srcPointY = (CENTER - offsetY) / dispScale.value;
  zoom.value = clamped;
  offsetX = CENTER - srcPointX * dispScale.value;
  offsetY = CENTER - srcPointY * dispScale.value;
  repaint();
}

function zoomOut() {
  setZoom(zoom.value - 20);
}

function zoomIn() {
  setZoom(zoom.value + 20);
}

// ---------- 拖动平移 ----------

function onPointerDown(event: PointerEvent) {
  if (!image) return;
  dragging = true;
  lastX = event.clientX;
  lastY = event.clientY;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent) {
  if (!dragging) return;
  offsetX += event.clientX - lastX;
  offsetY += event.clientY - lastY;
  lastX = event.clientX;
  lastY = event.clientY;
  repaint();
}

function onPointerUp(event: PointerEvent) {
  dragging = false;
  (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
}

// ---------- 输出 ----------

function handleConfirm() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx || !renderOutput(ctx)) return;
  const supportsWebp = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  const type = supportsWebp ? 'image/webp' : 'image/jpeg';
  const quality = supportsWebp ? 0.85 : 0.88;
  canvas.toBlob(
    blob => {
      if (!blob) return;
      emit('confirm', blob);
      visible.value = false;
    },
    type,
    quality
  );
}

watch(
  () => [visible.value, props.src],
  async () => {
    if (!visible.value) return;
    await nextTick();
    loadImage();
  }
);

onBeforeUnmount(() => {
  image = null;
});
</script>

<template>
  <NModal v-model:show="visible" preset="card" :title="$t('page.deptSkill.maintain.avatar.cropTitle')" class="w-600px">
    <div class="flex items-start gap-16px">
      <canvas
        ref="canvasRef"
        class="crop-canvas"
        :width="CANVAS_SIZE * dpr"
        :height="CANVAS_SIZE * dpr"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      />
      <div class="flex min-w-0 flex-1 flex-col gap-14px">
        <div class="flex items-center gap-8px">
          <NButton text size="small" @click="zoomOut">－</NButton>
          <NSlider
            :value="zoom"
            :min="100"
            :max="400"
            :step="5"
            class="flex-1"
            :format-tooltip="(value: number) => `${value}%`"
            @update:value="(value: number) => setZoom(value)"
          />
          <NButton text size="small" @click="zoomIn">＋</NButton>
          <span class="w-44px shrink-0 text-right text-13px op-60">{{ zoom }}%</span>
        </div>
        <div class="flex items-center gap-8px">
          <span class="text-13px op-60">{{ $t('page.deptSkill.maintain.avatar.shape') }}</span>
          <NRadioGroup v-model:value="shape" size="small">
            <NRadioButton value="circle">{{ $t('page.deptSkill.maintain.avatar.shapeCircle') }}</NRadioButton>
            <NRadioButton value="square">{{ $t('page.deptSkill.maintain.avatar.shapeSquare') }}</NRadioButton>
          </NRadioGroup>
        </div>
        <div class="flex items-end gap-14px">
          <div v-for="size in [96, 48, 32, 20] as const" :key="size" class="flex flex-col items-center gap-6px">
            <img
              :src="previewUrl"
              alt=""
              class="crop-preview"
              :style="{
                width: `${size}px`,
                height: `${size}px`,
                borderRadius: shape === 'circle' ? '50%' : `${size * 0.18}px`
              }"
            />
            <span class="text-12px op-60">{{ size }}</span>
          </div>
        </div>
        <span v-if="!previewUrl" class="text-12px op-60">{{ $t('page.deptSkill.maintain.avatar.cropLoading') }}</span>
      </div>
    </div>
    <template #footer>
      <div class="flex items-center justify-end gap-12px">
        <NButton size="small" @click="reset">{{ $t('page.deptSkill.maintain.avatar.reset') }}</NButton>
        <NButton size="small" @click="visible = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" size="small" @click="handleConfirm">{{ $t('common.confirm') }}</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.crop-canvas {
  width: 300px;
  height: 300px;
  border-radius: 4px;
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.crop-canvas:active {
  cursor: grabbing;
}
.crop-preview {
  object-fit: cover;
  background: #f3f5f9;
}
</style>
