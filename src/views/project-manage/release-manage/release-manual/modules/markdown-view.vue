<script setup lang="ts">
import { computed } from 'vue';
import { renderMarkdown } from '../shared/markdown';

defineOptions({ name: 'ReleaseMarkdownView' });

const props = defineProps<{ source: string }>();
const html = computed(() => renderMarkdown(props.source));
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div class="md-view" v-html="html" />
</template>

<style scoped>
.md-view {
  font-size: 13px;
  line-height: 1.75;
  word-break: break-word;
}
.md-view :deep(h1) {
  font-size: 22px;
  font-weight: 600;
  margin: 0 0 12px;
}
.md-view :deep(h2) {
  font-size: 18px;
  font-weight: 600;
  margin: 18px 0 8px;
  padding-bottom: 4px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.3);
}
.md-view :deep(h3),
.md-view :deep(h4),
.md-view :deep(h5),
.md-view :deep(h6) {
  font-size: 15px;
  font-weight: 600;
  margin: 14px 0 6px;
}
.md-view :deep(p) {
  margin: 6px 0;
}
.md-view :deep(ul),
.md-view :deep(ol) {
  padding-left: 22px;
  margin: 6px 0;
}
.md-view :deep(ul) {
  list-style: disc;
}
.md-view :deep(ol) {
  list-style: decimal;
}
.md-view :deep(code) {
  padding: 1px 4px;
  border-radius: 3px;
  background: rgba(148, 163, 184, 0.18);
  font-family: Menlo, Consolas, monospace;
  font-size: 12px;
}
.md-view :deep(pre) {
  padding: 10px 12px;
  margin: 8px 0;
  overflow-x: auto;
  border-radius: 6px;
  background: rgba(148, 163, 184, 0.14);
}
.md-view :deep(pre code) {
  padding: 0;
  background: transparent;
}
.md-view :deep(table) {
  border-collapse: collapse;
  margin: 8px 0;
  width: 100%;
}
.md-view :deep(th),
.md-view :deep(td) {
  border: 1px solid rgba(148, 163, 184, 0.4);
  padding: 5px 8px;
  text-align: left;
}
.md-view :deep(th) {
  background: rgba(148, 163, 184, 0.14);
  font-weight: 600;
}
.md-view :deep(blockquote) {
  margin: 8px 0;
  padding: 4px 12px;
  border-left: 3px solid #646cff;
  background: rgba(100, 108, 255, 0.06);
}
.md-view :deep(a) {
  color: #646cff;
}
.md-view :deep(img) {
  max-width: 100%;
}
.md-view :deep(hr) {
  margin: 12px 0;
  border: none;
  border-top: 1px solid rgba(148, 163, 184, 0.4);
}
</style>
