<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { fetchGetCommonCodeOptions } from '@/service/api/common-code';
import type { HolidayIconType, HolidayItemRecord, HolidayType } from '@/service/api/country-holiday';

defineOptions({ name: 'HolidayItemModal' });

const message = useMessage();

const props = defineProps<{
  show: boolean;
  initialDate?: string;
  editingItem?: HolidayItemRecord | null;
  saving?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (
    e: 'submit',
    payload: {
      id?: number;
      holidayDate: string;
      endDate?: string;
      name: string;
      holidayType: HolidayType;
      iconType: HolidayIconType;
      remark: string;
    }
  ): void;
  (e: 'delete', item: HolidayItemRecord): void;
}>();

const useRange = ref(false);
const form = reactive({
  id: undefined as number | undefined,
  holidayDate: null as string | null,
  endDate: null as string | null,
  name: '',
  holidayType: 'legal' as HolidayType,
  iconType: 'rest' as HolidayIconType,
  remark: ''
});

const typeOptions = ref<SelectOption[]>([
  { label: '法定节假日 (legal)', value: 'legal' },
  { label: '调休补班 (makeup)', value: 'makeup' },
  { label: '传统节日 (festival)', value: 'festival' },
  { label: '自定义假期 (custom)', value: 'custom' }
]);

const iconOptions = ref<SelectOption[]>([
  { label: '休 (rest)', value: 'rest' },
  { label: '班 (work)', value: 'work' },
  { label: '节 (festival)', value: 'festival' },
  { label: '假 (custom)', value: 'custom' }
]);

onMounted(async () => {
  const [typeRes, iconRes] = await Promise.all([
    fetchGetCommonCodeOptions('HOLIDAY_TYPE'),
    fetchGetCommonCodeOptions('HOLIDAY_ICON')
  ]);
  if (typeRes.data.length > 0) {
    typeOptions.value = typeRes.data.map(x => ({
      label: `${x.cnDescription || x.enDescription || x.code} (${x.code})`,
      value: x.code
    }));
  }
  if (iconRes.data.length > 0) {
    iconOptions.value = iconRes.data.map(x => ({
      label: `${x.cnDescription || x.enDescription || x.code} (${x.code})`,
      value: x.code
    }));
  }
});

watch(
  () => props.show,
  open => {
    if (!open) return;
    if (props.editingItem) {
      useRange.value = false;
      form.id = props.editingItem.id;
      form.holidayDate = props.editingItem.holidayDate || null;
      form.endDate = null;
      form.name = props.editingItem.name;
      form.holidayType = props.editingItem.holidayType;
      form.iconType = props.editingItem.iconType;
      form.remark = props.editingItem.remark || '';
    } else {
      useRange.value = false;
      form.id = undefined;
      form.holidayDate = props.initialDate || null;
      form.endDate = null;
      form.name = '';
      form.holidayType = 'legal';
      form.iconType = 'rest';
      form.remark = '';
    }
  }
);

function handleTypeChange(val: HolidayType) {
  form.holidayType = val;
  if (val === 'makeup') form.iconType = 'work';
  else if (val === 'festival') form.iconType = 'festival';
  else if (val === 'custom') form.iconType = 'custom';
  else form.iconType = 'rest';
}

function handleSubmit() {
  const holidayDate = form.holidayDate;
  const endDate = form.endDate;
  const isRange = useRange.value && !form.id;
  if (!holidayDate) {
    message.warning(isRange ? '请选择开始日期' : '请选择假期日期');
    return;
  }
  if (isRange) {
    if (!endDate) {
      message.warning('请选择结束日期');
      return;
    }
    if (endDate < holidayDate) {
      message.warning('结束日期不能早于开始日期');
      return;
    }
  }
  if (!form.name.trim()) {
    message.warning('请填写假期名称');
    return;
  }
  emit('submit', {
    id: form.id,
    holidayDate,
    endDate: isRange && endDate ? endDate : undefined,
    name: form.name.trim(),
    holidayType: form.holidayType,
    iconType: form.iconType,
    remark: form.remark.trim()
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="editingItem ? '编辑假期' : '新增假期'"
    class="w-500px"
    @update:show="v => emit('update:show', v)"
  >
    <NForm :model="form" label-placement="left" label-width="92">
      <NFormItem v-if="!editingItem" label="录入方式">
        <NSwitch v-model:value="useRange">
          <template #checked>日期范围批量录入</template>
          <template #unchecked>单日录入</template>
        </NSwitch>
      </NFormItem>
      <NFormItem :label="useRange && !editingItem ? '开始日期' : '假期日期'" required>
        <NDatePicker v-model:formatted-value="form.holidayDate" type="date" value-format="yyyy-MM-dd" class="w-full" />
      </NFormItem>
      <NFormItem v-if="useRange && !editingItem" label="结束日期" required>
        <NDatePicker v-model:formatted-value="form.endDate" type="date" value-format="yyyy-MM-dd" class="w-full" />
      </NFormItem>
      <NFormItem label="假期名称" required>
        <NInput v-model:value="form.name" placeholder="例如 春节 / Eid-ul-Fitr / 国庆调休" />
      </NFormItem>
      <NFormItem label="假期类型">
        <NSelect :value="form.holidayType" :options="typeOptions" @update:value="handleTypeChange" />
      </NFormItem>
      <NFormItem label="日历角标">
        <NSelect v-model:value="form.iconType" :options="iconOptions" />
      </NFormItem>
      <NFormItem label="备注">
        <NInput v-model:value="form.remark" type="textarea" :rows="2" placeholder="可选说明" />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="flex-y-center justify-between">
        <div>
          <NPopconfirm v-if="editingItem" @positive-click="emit('delete', editingItem)">
            <template #trigger>
              <NButton type="error" quaternary size="small">删除该日假期</NButton>
            </template>
            确认删除 {{ editingItem.holidayDate }}（{{ editingItem.name }}）吗？
          </NPopconfirm>
        </div>
        <div class="flex gap-8px">
          <NButton @click="emit('update:show', false)">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handleSubmit">保存</NButton>
        </div>
      </div>
    </template>
  </NModal>
</template>
