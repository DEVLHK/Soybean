<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NInput, NModal } from 'naive-ui';
import { fetchCheckInDuty, fetchDeleteDutyProof, fetchUploadDutyProof } from '@/service/api';
import { PROOF_MAX_COUNT } from '../shared/constants';
import { resolveProofUrl, validateProofFile } from '../shared/duty';
import type { ActualDutyDisplayItem } from '../shared/duty';

defineOptions({ name: 'DutyCheckInModal' });

interface Props {
  show: boolean;
  projectId: number;
  dutyDate: string;
  target: ActualDutyDisplayItem | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  success: [day: Api.ProjectDuty.DayItem];
  openLightbox: [proofs: Api.ProjectDuty.ProofItem[], startIndex: number];
}>();

const proofs = ref<Api.ProjectDuty.ProofItem[]>([]);
const note = ref('');
const uploading = ref(false);
const submitting = ref(false);

watch(
  () => [props.show, props.target],
  () => {
    if (props.show && props.target) {
      proofs.value = [...props.target.proofs];
      note.value = props.target.note || '';
    }
  }
);

const titleText = computed(() => {
  if (!props.target) return '值班签到';
  if (props.target.isSubstitute) {
    return `替班签到 · ${props.target.empName}（替 ${props.target.origEmpName}）`;
  }
  return `值班签到 · ${props.target.empName}`;
});

async function onPickFiles(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (!files.length || !props.target) return;

  if (proofs.value.length + files.length > PROOF_MAX_COUNT) {
    window.$message?.warning(`最多上传 ${PROOF_MAX_COUNT} 张截图`);
    return;
  }

  uploading.value = true;
  try {
    for (const file of files) {
      const errMsg = validateProofFile(file);
      if (errMsg) {
        window.$message?.error(errMsg);
        continue;
      }
      const { data, error } = await fetchUploadDutyProof({
        deptProjectId: props.projectId,
        dutyDate: props.dutyDate,
        employeeId: props.target.employeeId,
        proofRole: props.target.isSubstitute ? 'substitute' : 'self',
        file
      });
      if (!error && data?.proof) {
        proofs.value.push(data.proof);
      }
    }
  } finally {
    uploading.value = false;
  }
}

async function removeProof(id: number) {
  proofs.value = proofs.value.filter(p => p.id !== id);
  await fetchDeleteDutyProof(id);
}

async function handleSubmit() {
  if (!props.target || proofs.value.length === 0) return;
  submitting.value = true;
  try {
    const { data, error } = await fetchCheckInDuty({
      deptProjectId: props.projectId,
      dutyDate: props.dutyDate,
      employeeId: props.target.employeeId,
      origEmployeeId: props.target.isSubstitute ? props.target.origEmployeeId : 0,
      proofRole: props.target.isSubstitute ? 'substitute' : 'self',
      proofIds: proofs.value.map(p => p.id),
      note: note.value.trim()
    });
    if (!error && data?.day) {
      window.$message?.success('签到成功，已记录值班出勤');
      emit('success', data.day);
      emit('update:show', false);
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :bordered="false"
    style="width: 480px; border-radius: 10px"
    @update:show="val => emit('update:show', val)"
  >
    <template #header>
      <div>
        <div class="text-16px font-700 text-#1f2937">{{ titleText }}</div>
        <div class="text-12px font-400 text-#6b7280 mt-4px">
          {{ dutyDate }} · 确认「已出勤」需至少上传 1 张值班截图（支持一次多选多张）
        </div>
      </div>
    </template>

    <div class="checkin-upload-area">
      <div class="flex items-center justify-between gap-10px">
        <span class="text-13px text-#374151">
          已选截图：
          <strong class="text-#646cff">{{ proofs.length }}</strong>
          张
        </span>
        <label class="checkin-upload-btn">
          {{ uploading ? '上传中...' : '+ 选择本地截图（可多选）' }}
          <input type="file" accept="image/png,image/jpeg,image/webp" multiple class="hidden" @change="onPickFiles" />
        </label>
      </div>

      <div v-if="proofs.length > 0" class="flex flex-wrap gap-8px mt-12px">
        <div v-for="(p, idx) in proofs" :key="p.id" class="checkin-thumb">
          <img :src="resolveProofUrl(p.url)" :alt="p.fileName" @click="emit('openLightbox', proofs, idx)" />
          <button type="button" class="checkin-del" @click="removeProof(p.id)">×</button>
        </div>
      </div>
      <div v-else class="text-12px text-#9ca3af text-center mt-16px mb-6px">
        请上传巡检大盘、监控状态或群播报等值班截图（支持 PNG / JPG / WEBP，单张 ≤ 5MB）
      </div>
    </div>

    <div class="mt-14px">
      <div class="text-12px font-600 text-#374151 mb-6px">值班简记（选填）</div>
      <NInput v-model:value="note" placeholder="如：巡检无异常 / 已完成值班交接" />
    </div>

    <template #footer>
      <div class="flex justify-end gap-10px">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton
          type="primary"
          color="#646cff"
          :disabled="proofs.length === 0"
          :loading="submitting"
          @click="handleSubmit"
        >
          确认已出勤（{{ proofs.length }} 张图）
        </NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.checkin-upload-area {
  padding: 14px;
  border: 1.5px dashed #a5b4fc;
  border-radius: 10px;
  background: #f8f9ff;
}

.checkin-upload-btn {
  display: inline-flex;
  align-items: center;
  padding: 6px 14px;
  border-radius: 8px;
  background: #646cff;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.checkin-upload-btn:hover {
  background: #5259e8;
}

.checkin-thumb {
  position: relative;
  width: 78px;
  height: 54px;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid #e5e7eb;
  cursor: pointer;
}

.checkin-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.checkin-del {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 18px;
  height: 18px;
  border-radius: 99px;
  border: none;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}
</style>
