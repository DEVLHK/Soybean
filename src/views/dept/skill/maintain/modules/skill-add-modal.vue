<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { SelectOption } from 'naive-ui';
import { fetchAllSkills } from '@/service/api';
import { $t } from '@/locales';

defineOptions({
  name: 'SkillAddModal'
});

interface Props {
  /** 员工已拥有的技能 id（排除） */
  existingSkillIds: number[];
}

const props = defineProps<Props>();

interface SkillOptionItem {
  skillId: number;
  skillName: string;
  categoryId: number;
  categoryName: string;
}

interface Emits {
  (e: 'confirm', item: SkillOptionItem): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', {
  default: false
});

const allSkills = ref<Api.DeptSkill.AllSkillItem[]>([]);
const selectedSkillId = ref<number | null>(null);

/** 按类别分组的选项，排除已拥有技能 */
const groupedOptions = computed<SelectOption[]>(() => {
  const groups = new Map<string, SelectOption[]>();

  allSkills.value
    .filter(skill => !props.existingSkillIds.includes(skill.id))
    .forEach(skill => {
      const group = groups.get(skill.categoryName) ?? [];
      group.push({ label: skill.skillName, value: skill.id });
      groups.set(skill.categoryName, group);
    });

  return [...groups.entries()].map(([label, children]) => ({
    type: 'group' as const,
    label,
    key: label,
    children
  }));
});

const selectableEmpty = computed(() => groupedOptions.value.length === 0);

async function getAllSkills() {
  const { data, error } = await fetchAllSkills();

  if (!error) {
    allSkills.value = data;
  }
}

function handleConfirm() {
  const skill = allSkills.value.find(item => item.id === selectedSkillId.value);
  if (!skill) return;

  emit('confirm', {
    skillId: skill.id,
    skillName: skill.skillName,
    categoryId: skill.categoryId,
    categoryName: skill.categoryName
  });

  selectedSkillId.value = null;
  visible.value = false;
}

watch(visible, () => {
  if (visible.value) {
    selectedSkillId.value = null;
    getAllSkills();
  }
});
</script>

<template>
  <NModal v-model:show="visible" preset="card" :title="$t('page.deptSkill.maintain.addSkillTitle')" class="w-420px">
    <NSelect
      v-model:value="selectedSkillId"
      :options="groupedOptions"
      :placeholder="$t('page.deptSkill.maintain.addSkillPlaceholder')"
      filterable
      :disabled="selectableEmpty"
    />
    <NAlert v-if="selectableEmpty" class="mt-12px" type="warning" :show-icon="false">
      {{ $t('page.deptSkill.maintain.addSkillEmpty') }}
    </NAlert>
    <template #footer>
      <NSpace justify="end" :size="16">
        <NButton @click="visible = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :disabled="selectedSkillId === null" @click="handleConfirm">
          {{ $t('common.confirm') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
