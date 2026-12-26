<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { NButton, NInput, NModal, NPopconfirm, NRadioButton, NRadioGroup } from 'naive-ui';
import { fetchDeleteDutyShift, fetchSaveDutyShift } from '@/service/api';
import { fetchGetCommonCodeOptions } from '@/service/api/common-code';
import { SHIFT_PRESET_COLORS } from '../shared/constants';

defineOptions({ name: 'DutyShiftModal' });

interface Props {
  show: boolean;
  projectId: number;
  shifts: Api.ProjectDuty.ShiftItem[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  changed: [];
}>();

/** 班次类型选项：来源 common_code(DUTY_SHIFT_TYPE)，无记录时最小兜底 */
const shiftTypeOptions = ref<{ label: string; value: Api.ProjectDuty.ShiftType }[]>([
  { label: '值班', value: 'duty' },
  { label: '调休', value: 'comp_leave' }
]);

onMounted(async () => {
  const { data } = await fetchGetCommonCodeOptions('DUTY_SHIFT_TYPE');
  const opts = data
    .filter(x => x.code === 'duty' || x.code === 'comp_leave')
    .map(x => ({ label: x.cnDescription || x.code, value: x.code as Api.ProjectDuty.ShiftType }));
  if (opts.length > 0) shiftTypeOptions.value = opts;
});

function isCompLeave(s: Api.ProjectDuty.ShiftItem) {
  return s.shiftType === 'comp_leave';
}

function shiftTypeLabel(s: Api.ProjectDuty.ShiftItem) {
  const t = s.shiftType ?? 'duty';
  return shiftTypeOptions.value.find(o => o.value === t)?.label ?? (t === 'comp_leave' ? '调休' : '值班');
}

const editingId = ref<number | null>(null);
const saving = ref(false);
const form = reactive({
  shiftName: '',
  shortLabel: '',
  startTime: '09:00',
  endTime: '18:00',
  color: SHIFT_PRESET_COLORS[0] as string,
  shiftType: 'duty' as Api.ProjectDuty.ShiftType
});

function resetForm() {
  editingId.value = null;
  form.shiftName = '';
  form.shortLabel = '';
  form.startTime = '09:00';
  form.endTime = '18:00';
  form.color = SHIFT_PRESET_COLORS[0];
  form.shiftType = 'duty';
}

function startEdit(shift: Api.ProjectDuty.ShiftItem) {
  editingId.value = shift.id;
  form.shiftName = shift.shiftName;
  form.shortLabel = shift.shortLabel;
  form.startTime = shift.startTime;
  form.endTime = shift.endTime;
  form.color = shift.color;
  form.shiftType = shift.shiftType ?? 'duty';
}

async function handleSubmit() {
  const name = form.shiftName.trim();
  if (!name) {
    window.$message?.warning('请输入班次名称');
    return;
  }
  if (!/^\d{2}:\d{2}$/.test(form.startTime) || !/^\d{2}:\d{2}$/.test(form.endTime)) {
    window.$message?.warning('请填写正确的起止时间（HH:mm）');
    return;
  }
  if (form.startTime >= form.endTime) {
    window.$message?.warning('结束时间必须晚于开始时间');
    return;
  }

  saving.value = true;
  try {
    const { error } = await fetchSaveDutyShift({
      id: editingId.value,
      deptProjectId: props.projectId,
      shiftName: name,
      shortLabel: form.shortLabel.trim().slice(0, 1),
      startTime: form.startTime,
      endTime: form.endTime,
      color: form.color,
      shiftType: form.shiftType
    });
    if (!error) {
      window.$message?.success(editingId.value ? '班次已更新' : '班次已添加');
      resetForm();
      emit('changed');
    }
  } finally {
    saving.value = false;
  }
}

async function handleDelete(shift: Api.ProjectDuty.ShiftItem) {
  const { error } = await fetchDeleteDutyShift({
    id: shift.id,
    deptProjectId: props.projectId
  });
  if (!error) {
    window.$message?.success('班次已删除');
    if (editingId.value === shift.id) resetForm();
    emit('changed');
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :bordered="false"
    style="width: 520px; border-radius: 10px"
    @update:show="val => emit('update:show', val)"
  >
    <template #header>
      <div>
        <div class="text-16px font-700 text-#1f2937">班次配置</div>
        <div class="text-12px font-400 text-#6b7280 mt-2px">
          自定义值班班次名称、当天时间段与矩阵单字标记，保存后立即在所有视图生效。
        </div>
      </div>
    </template>

    <div class="flex flex-col gap-8px">
      <div v-for="s in shifts" :key="s.id" class="shift-row">
        <div class="flex items-center gap-10px">
          <span class="shift-badge" :style="{ backgroundColor: s.color }">{{ s.shortLabel }}</span>
          <div>
            <div class="flex items-center gap-6px">
              <span class="text-13px font-600 text-#1f2937">{{ s.shiftName }}</span>
              <span class="shift-type-tag" :class="{ 'is-comp': isCompLeave(s) }">{{ shiftTypeLabel(s) }}</span>
              <span v-if="isCompLeave(s)" class="text-11px text-#0f766e">调休免考勤、不计入加班/值班天数</span>
            </div>
            <div class="text-11px text-#9ca3af">当天 {{ s.startTime }} - {{ s.endTime }}</div>
          </div>
        </div>
        <div class="flex items-center gap-10px">
          <button type="button" class="shift-op is-primary" @click="startEdit(s)">编辑</button>
          <NPopconfirm positive-text="确认删除" negative-text="取消" @positive-click="handleDelete(s)">
            <template #trigger>
              <button type="button" class="shift-op is-danger">删除</button>
            </template>
            确认删除班次「{{ s.shiftName }}」？（已被排班使用的班次无法删除）
          </NPopconfirm>
        </div>
      </div>
    </div>

    <div class="shift-form-box mt-14px">
      <div class="flex items-center justify-between mb-10px">
        <span class="text-13px font-700 text-#1f2937">
          {{ editingId ? '编辑班次' : '新增班次' }}
        </span>
        <button v-if="editingId" type="button" class="shift-op is-primary" @click="resetForm">取消编辑</button>
      </div>

      <div class="grid grid-cols-2 gap-10px">
        <div>
          <div class="text-12px text-#4b5563 mb-4px">班次名称</div>
          <NInput v-model:value="form.shiftName" placeholder="例如：午间值班、通宵值守" :maxlength="32" />
        </div>
        <div>
          <div class="text-12px text-#4b5563 mb-4px">矩阵简称（1字）</div>
          <NInput v-model:value="form.shortLabel" placeholder="留空取首字" :maxlength="1" />
        </div>
        <div>
          <div class="text-12px text-#4b5563 mb-4px">当天开始时间</div>
          <input v-model="form.startTime" type="time" class="time-input" />
        </div>
        <div>
          <div class="text-12px text-#4b5563 mb-4px">当天结束时间</div>
          <input v-model="form.endTime" type="time" class="time-input" />
        </div>
      </div>

      <div class="mt-12px">
        <div class="text-12px text-#4b5563 mb-4px">班次类型</div>
        <div class="flex items-center gap-10px flex-wrap">
          <NRadioGroup v-model:value="form.shiftType" size="small">
            <NRadioButton v-for="o in shiftTypeOptions" :key="o.value" :value="o.value">{{ o.label }}</NRadioButton>
          </NRadioGroup>
          <span v-if="form.shiftType === 'comp_leave'" class="text-11px text-#0f766e">
            调休免考勤、不计入加班/值班天数（统计中单列「调休天数」）
          </span>
          <span v-else class="text-11px text-#9ca3af">值班班次需考勤核销，计入值班/加班天数</span>
        </div>
      </div>

      <div class="flex items-center justify-between mt-12px">
        <div class="flex items-center gap-8px">
          <span class="text-12px text-#4b5563">标记颜色</span>
          <button
            v-for="c in SHIFT_PRESET_COLORS"
            :key="c"
            type="button"
            class="color-dot"
            :class="{ 'is-active': form.color === c }"
            :style="{ backgroundColor: c }"
            @click="form.color = c"
          />
        </div>
        <NButton type="primary" color="#646cff" :loading="saving" @click="handleSubmit">
          {{ editingId ? '保存修改' : '添加班次' }}
        </NButton>
      </div>
    </div>

    <template #footer>
      <div class="flex justify-end">
        <NButton @click="emit('update:show', false)">完成</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.shift-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border: 1px solid #f0f0f4;
  border-radius: 8px;
  background: #fafafa;
}

.shift-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.shift-type-tag {
  padding: 0 6px;
  border-radius: 999px;
  background: #eef2ff;
  color: #4f46e5;
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
}

.shift-type-tag.is-comp {
  background: #ccfbf1;
  color: #0f766e;
}

.shift-op {
  border: none;
  background: transparent;
  font-size: 12px;
  cursor: pointer;
}

.shift-op.is-primary {
  color: #646cff;
}

.shift-op.is-danger {
  color: #dc2626;
}

.shift-form-box {
  padding: 14px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  background: #fff;
}

.time-input {
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border: 1px solid #e0e0e6;
  border-radius: 6px;
  font-size: 13px;
  color: #374151;
  outline: none;
}

.time-input:focus {
  border-color: #646cff;
}

.color-dot {
  width: 20px;
  height: 20px;
  border-radius: 99px;
  border: 2px solid transparent;
  cursor: pointer;
  transition: transform 0.12s;
}

.color-dot.is-active {
  border-color: #1f2937;
  transform: scale(1.1);
}
</style>
