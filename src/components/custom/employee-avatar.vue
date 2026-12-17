<script setup lang="ts">
/**
 * 共用员工头像（需求《dept-employee-avatar-部门员工头像》UI-SPEC 第 1 节）：
 * NAvatar round；有图显示图片（1px #efeff5 描边，V3），无图或加载失败显示首字头像
 * （工号定色、按规则取首字，白字 500）；previewable 且有图时点击打开 256 大图预览（截图 03）。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { NAvatar } from 'naive-ui';
import { avatarColor, avatarFontSize, avatarInitial, resolveAvatarUrl } from '@/utils/avatar';

defineOptions({
  name: 'EmployeeAvatar'
});

interface Props {
  /** 接口返回的 avatarUrl（相对地址）或本地裁剪结果（blob / data URL）；为空显示首字头像 */
  src?: string | null;
  /** 生成首字 */
  name: string;
  /** 生成底色 */
  empNo: string;
  /** 标称尺寸（px） */
  size: number;
  /** 为真且有图时，鼠标 zoom-in，点击打开大图预览 */
  previewable?: boolean;
  /** 有图时悬停显示的遮罩文案（如「查看大图」；信息卡用，其他场景不传） */
  hoverLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  src: null,
  previewable: false,
  hoverLabel: ''
});

const resolved = computed(() => resolveAvatarUrl(props.src));
const failed = ref(false);

watch(resolved, () => {
  failed.value = false;
});

const hasImage = computed(() => Boolean(resolved.value) && !failed.value);
const initial = computed(() => avatarInitial(props.name));
const bg = computed(() => avatarColor(props.empNo));
const fontSize = computed(() => avatarFontSize(props.size));

// ---------- 大图预览（256×256 圆角 8；遮罩 rgba(0,0,0,.65)；点任意处或 Esc 关闭） ----------

const previewVisible = ref(false);

function onClick(event: MouseEvent) {
  if (!props.previewable || !hasImage.value) return;
  // 阻断外层点击（热力图行跳转、分布格编辑等）
  event.stopPropagation();
  previewVisible.value = true;
}

function onPreviewKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') previewVisible.value = false;
}

watch(previewVisible, visible => {
  if (visible) {
    document.addEventListener('keydown', onPreviewKeydown);
  } else {
    document.removeEventListener('keydown', onPreviewKeydown);
  }
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onPreviewKeydown);
});
</script>

<template>
  <span
    class="emp-avatar relative inline-flex align-middle"
    :class="{ 'emp-avatar-clickable': previewable && hasImage }"
    @click="onClick"
  >
    <NAvatar
      v-if="hasImage && resolved"
      round
      :size="props.size"
      :src="resolved"
      class="emp-avatar-img"
      @error="failed = true"
    />
    <NAvatar
      v-else
      round
      :size="props.size"
      :style="{ backgroundColor: bg, fontSize: `${fontSize}px`, fontWeight: 500, color: '#fff' }"
    >
      {{ initial }}
    </NAvatar>
    <!-- 悬停遮罩（信息卡「查看大图」） -->
    <span v-if="hoverLabel && hasImage" class="emp-avatar-mask" :style="{ borderRadius: `${props.size / 2}px` }">
      {{ hoverLabel }}
    </span>
  </span>

  <!-- 大图预览：Teleport 到 body -->
  <Teleport to="body">
    <div v-if="previewVisible" class="emp-avatar-preview" @click="previewVisible = false">
      <div class="emp-avatar-preview-body" @click.stop>
        <img :src="resolved ?? ''" alt="" />
        <div class="emp-avatar-preview-caption">
          <span class="emp-avatar-preview-name">{{ props.name }}</span>
          <span class="emp-avatar-preview-no">{{ props.empNo }}</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.emp-avatar {
  line-height: 1;
  flex-shrink: 0;
}
.emp-avatar-clickable {
  cursor: zoom-in;
}
.emp-avatar-img {
  /* V3：图片头像描边 1px #efeff5 */
  border: 1px solid #efeff5;
}
.emp-avatar-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #fff;
  background: rgba(0, 0, 0, 0.45);
  opacity: 0;
  transition: opacity 0.2s;
  pointer-events: none;
}
.emp-avatar:hover .emp-avatar-mask {
  opacity: 1;
}
.emp-avatar-preview {
  position: fixed;
  inset: 0;
  z-index: 5000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.65);
}
.emp-avatar-preview-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.emp-avatar-preview-body img {
  width: 256px;
  height: 256px;
  border-radius: 8px;
  object-fit: cover;
}
.emp-avatar-preview-caption {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #fff;
  font-size: 14px;
}
.emp-avatar-preview-no {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.72);
}
</style>
