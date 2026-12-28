<script setup lang="ts">
defineOptions({ name: 'ReleaseFormSection' });

defineProps<{ no: number; title: string; desc?: string }>();
</script>

<template>
  <NCard size="small" class="form-section" content-style="padding: 14px 16px;">
    <div class="mb-12px flex-y-center gap-8px">
      <span class="section-no">{{ no }}</span>
      <span class="text-14px font-600">{{ title }}</span>
      <span class="text-12px text-#94a3b8">{{ desc }}</span>
      <div class="flex-1" />
      <slot name="extra" />
    </div>
    <slot />
  </NCard>
</template>

<style scoped>
.section-no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #646cff;
  color: #fff;
  font-size: 12px;
}
</style>
