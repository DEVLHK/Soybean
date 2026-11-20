<script setup lang="ts">
import { $t } from '@/locales';

defineOptions({
  name: 'SkillGapList'
});

interface Props {
  items: Api.DeptSkill.SkillGapItem[];
}

defineProps<Props>();
</script>

<template>
  <NList v-if="items.length" :show-divider="false" hoverable clickable>
    <NListItem v-for="item in items" :key="item.skillId">
      <div class="flex items-center justify-between gap-12px">
        <div class="flex flex-col">
          <span class="font-medium">{{ item.skillName }}</span>
          <span class="text-12px text-gray-400">{{ item.categoryName }}</span>
        </div>
        <div class="flex items-center gap-12px">
          <span class="text-12px text-gray-500">
            {{
              $t('page.deptSkill.dashboard.expertInfo', { expertCount: item.expertCount, minExperts: item.minExperts })
            }}
          </span>
          <NTag :type="item.expertCount === 0 ? 'error' : 'warning'" size="small">
            {{
              $t(
                item.expertCount === 0
                  ? 'page.deptSkill.dashboard.needTraining'
                  : 'page.deptSkill.dashboard.suggestTraining'
              )
            }}
          </NTag>
        </div>
      </div>
    </NListItem>
  </NList>
  <NEmpty v-else class="h-200px flex-center" />
</template>

<style scoped></style>
