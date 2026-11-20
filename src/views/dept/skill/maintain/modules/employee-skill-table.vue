<script setup lang="tsx">
import { computed } from 'vue';
import { NButton, NInput, NPopconfirm, NRate, NSwitch } from 'naive-ui';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';

defineOptions({
  name: 'EmployeeSkillTable'
});

interface Props {
  /** 草稿行（父组件持有的克隆，允许就地修改字段） */
  rows: Api.DeptSkill.EmployeeSkillItem[];
  /** 是否可编辑（无保存权限时只读展示） */
  editable: boolean;
}

const props = defineProps<Props>();

interface Emits {
  /** 任何字段被修改（用于置 dirty 标记） */
  (e: 'change'): void;
  (e: 'remove', skillId: number): void;
}

const emit = defineEmits<Emits>();

const { hasAuth } = useAuth();

const editable = computed(() => props.editable && hasAuth('B_SKILL_EMP::BTN_SAVE_SKILL'));

const columns = computed<NaiveUI.TableColumn<Api.DeptSkill.EmployeeSkillItem>[]>(() => [
  {
    key: 'categoryName',
    title: $t('page.deptSkill.common.category'),
    align: 'center',
    width: 100
  },
  {
    key: 'skillName',
    title: $t('page.deptSkill.common.skillName'),
    align: 'left',
    minWidth: 120
  },
  {
    key: 'level',
    title: $t('page.deptSkill.common.level'),
    align: 'left',
    width: 170,
    render: row =>
      editable.value ? (
        <NRate
          size="small"
          count={5}
          allowHalf={false}
          value={row.level}
          onUpdate:value={(value: number) => {
            row.level = Math.round(value);
            emit('change');
          }}
        />
      ) : (
        <span>{row.level}</span>
      )
  },
  {
    key: 'certified',
    title: $t('page.deptSkill.common.certified'),
    align: 'left',
    width: 220,
    render: row =>
      editable.value ? (
        <div class="flex items-center gap-8px">
          <NSwitch
            size="small"
            value={row.certified}
            onUpdate:value={(value: boolean) => {
              row.certified = value;
              if (!value) row.certName = '';
              emit('change');
            }}
          />
          {row.certified && (
            <NInput
              size="small"
              value={row.certName}
              maxlength={30}
              placeholder={$t('page.deptSkill.common.certName')}
              onUpdate:value={(value: string) => {
                row.certName = value;
                emit('change');
              }}
            />
          )}
        </div>
      ) : (
        <span>
          {row.certified ? `${$t('page.deptSkill.common.certified')}${row.certName ? ` · ${row.certName}` : ''}` : '-'}
        </span>
      )
  },
  {
    key: 'remark',
    title: $t('page.deptSkill.common.remark'),
    align: 'left',
    minWidth: 140,
    render: row =>
      editable.value ? (
        <NInput
          size="small"
          value={row.remark}
          maxlength={100}
          onUpdate:value={(value: string) => {
            row.remark = value;
            emit('change');
          }}
        />
      ) : (
        <span>{row.remark || '-'}</span>
      )
  },
  {
    key: 'updateTime',
    title: $t('page.deptSkill.maintain.updatedBy'),
    align: 'center',
    width: 170,
    render: row => (row.updateTime ? `${row.updateBy || '-'} ${row.updateTime}` : '-')
  },
  {
    key: 'operate',
    title: $t('common.operate'),
    align: 'center',
    width: 80,
    render: row =>
      editable.value ? (
        <NPopconfirm onPositiveClick={() => emit('remove', row.skillId)}>
          {{
            default: () => $t('common.confirmDelete'),
            trigger: () => (
              <NButton type="error" ghost size="small">
                {$t('page.deptSkill.maintain.remove')}
              </NButton>
            )
          }}
        </NPopconfirm>
      ) : null
  }
]);
</script>

<template>
  <NDataTable :columns="columns" :data="rows" size="small" :row-key="row => row.skillId" :scroll-x="900" />
</template>

<style scoped></style>
