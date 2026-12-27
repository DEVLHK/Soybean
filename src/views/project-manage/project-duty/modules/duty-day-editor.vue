<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NCheckbox, NInput, NPopconfirm, NSelect } from 'naive-ui';
import { fetchDeleteDutyProof, fetchUploadDutyProof } from '@/service/api';
import { PROOF_MAX_COUNT } from '../shared/constants';
import { isWeekendDate, nowHHmm } from '../shared/date';
import { isCompLeaveShift, resolveProofUrl, validateProofFile } from '../shared/duty';

defineOptions({ name: 'DutyDayEditor' });

interface DraftRecord {
  employeeId: number;
  status: Api.ProjectDuty.DutyStatus;
  checkInTime: string;
  note: string;
  proofs: Api.ProjectDuty.ProofItem[];
  substituteEmployeeId: number | null;
  subStatus: Api.ProjectDuty.SubDutyStatus;
  subCheckInTime: string;
  subNote: string;
  subProofs: Api.ProjectDuty.ProofItem[];
}

interface Props {
  projectId: number;
  dutyDate: string;
  day: Api.ProjectDuty.DayItem | undefined;
  members: Api.ProjectDuty.MemberItem[];
  shifts: Api.ProjectDuty.ShiftItem[];
  canSchedule: boolean;
  canCheckIn: boolean;
  canShiftConfig: boolean;
  saving: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  close: [];
  save: [payload: Api.ProjectDuty.SaveDayBody];
  clear: [];
  openShiftModal: [];
  openLightbox: [proofs: Api.ProjectDuty.ProofItem[], startIndex: number];
}>();

const selectedShiftId = ref<number | null>(null);
const dayNote = ref('');
const draftMap = reactive<Map<number, DraftRecord>>(new Map());
const uploadingKey = ref<string | null>(null);
/** 本次编辑新上传尚未绑定的凭证ID（删除时同步调用 deleteProof 清理） */
const newlyUploadedIds = ref<Set<number>>(new Set());

const memberMap = computed(() => {
  const m = new Map<number, Api.ProjectDuty.MemberItem>();
  for (const item of props.members) m.set(item.employeeId, item);
  return m;
});

const shiftOptions = computed(() =>
  props.shifts.map(s => ({
    label: `${s.shiftName} (${s.startTime}-${s.endTime})${isCompLeaveShift(s) ? ' · 调休免考勤' : ''}`,
    value: s.id
  }))
);

/** 当前选中班次是否为调休：当日所有人员免考勤 */
const isCompLeaveSelected = computed(() => isCompLeaveShift(props.shifts.find(s => s.id === selectedShiftId.value)));

/** 切到调休班次时，把草稿中的考勤状态复位为待确认并清除替班，避免保存被后端拒绝 */
watch(isCompLeaveSelected, val => {
  if (!val) return;
  for (const rec of draftMap.values()) {
    rec.status = 'pending';
    rec.checkInTime = '';
    rec.substituteEmployeeId = null;
    rec.subStatus = 'pending';
    rec.subCheckInTime = '';
    rec.subNote = '';
    rec.subProofs = [];
  }
});

function syncFromProps() {
  draftMap.clear();
  newlyUploadedIds.value.clear();
  selectedShiftId.value = props.day?.shiftId ?? props.shifts[0]?.id ?? null;
  dayNote.value = props.day?.dayNote ?? '';
  if (props.day) {
    for (const r of props.day.records) {
      draftMap.set(r.employeeId, {
        employeeId: r.employeeId,
        status: r.status,
        checkInTime: r.checkInTime || '',
        note: r.note || '',
        proofs: [...(r.proofs ?? [])],
        substituteEmployeeId: r.substituteEmployeeId ?? null,
        subStatus: r.subStatus || 'pending',
        subCheckInTime: r.subCheckInTime || '',
        subNote: r.subNote || '',
        subProofs: [...(r.subProofs ?? [])]
      });
    }
  }
}

watch(() => [props.dutyDate, props.day, props.shifts.length], syncFromProps, { immediate: true });

const selectedCount = computed(() => draftMap.size);
const SELF_STATUS_OPTIONS: { key: Api.ProjectDuty.DutyStatus; label: string }[] = [
  { key: 'pending', label: '待确认' },
  { key: 'confirmed', label: '已出勤' },
  { key: 'absent', label: '未出勤' },
  { key: 'substitute', label: '替班' }
];
const SUB_STATUS_OPTIONS: { key: Api.ProjectDuty.SubDutyStatus; label: string }[] = [
  { key: 'pending', label: '待确认' },
  { key: 'confirmed', label: '已出勤' },
  { key: 'absent', label: '未出勤' }
];
const isWeekend = computed(() => isWeekendDate(props.dutyDate));
const canEditStatus = computed(() => props.canSchedule || props.canCheckIn);
const canSave = computed(() => (isCompLeaveSelected.value ? props.canSchedule : canEditStatus.value));

/** 反向索引：替班人ID -> 原排班人的 DraftRecord 列表（实现替班人条目自动琥珀高亮联动） */
const substituteTasksByEmp = computed(() => {
  const map = new Map<number, DraftRecord[]>();
  for (const rec of draftMap.values()) {
    if (rec.status === 'substitute' && rec.substituteEmployeeId) {
      const list = map.get(rec.substituteEmployeeId) ?? [];
      list.push(rec);
      map.set(rec.substituteEmployeeId, list);
    }
  }
  return map;
});

function toggleMember(empId: number, checked: boolean) {
  if (!props.canSchedule) return;
  if (checked) {
    if (!draftMap.has(empId)) {
      draftMap.set(empId, {
        employeeId: empId,
        status: 'pending',
        checkInTime: '',
        note: '',
        proofs: [],
        substituteEmployeeId: null,
        subStatus: 'pending',
        subCheckInTime: '',
        subNote: '',
        subProofs: []
      });
    }
  } else {
    draftMap.delete(empId);
  }
}

function selectAllMembers() {
  if (!props.canSchedule) return;
  for (const m of props.members) {
    toggleMember(m.employeeId, true);
  }
}

function clearAllMembers() {
  if (!props.canSchedule) return;
  draftMap.clear();
}

function setSelfStatus(rec: DraftRecord, status: Api.ProjectDuty.DutyStatus) {
  if (!canEditStatus.value) return;
  rec.status = status;
  if (status === 'confirmed' && !rec.checkInTime) {
    rec.checkInTime = nowHHmm();
  }
  if (status !== 'substitute') {
    rec.substituteEmployeeId = null;
    rec.subStatus = 'pending';
    rec.subCheckInTime = '';
    rec.subNote = '';
    rec.subProofs = [];
  }
}

function setSubStatus(origRec: DraftRecord, subStatus: Api.ProjectDuty.SubDutyStatus) {
  if (!canEditStatus.value) return;
  origRec.subStatus = subStatus;
  if (subStatus === 'confirmed' && !origRec.subCheckInTime) {
    origRec.subCheckInTime = nowHHmm();
  }
}

function substituteOptionsFor(origEmpId: number) {
  return props.members
    .filter(m => m.employeeId !== origEmpId)
    .map(m => ({
      label: `${m.empName}（${m.groupName}${m.postName ? ` · ${m.postName}` : ''}）`,
      value: m.employeeId
    }));
}

async function onFileSelected(event: Event, rec: DraftRecord, proofRole: Api.ProjectDuty.ProofRole) {
  if (!canEditStatus.value) return;
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (!files.length) return;

  const targetEmpId = proofRole === 'self' ? rec.employeeId : rec.substituteEmployeeId;
  if (!targetEmpId) return;
  const list = proofRole === 'self' ? rec.proofs : rec.subProofs;

  if (list.length + files.length > PROOF_MAX_COUNT) {
    window.$message?.warning(`同人同日最多上传 ${PROOF_MAX_COUNT} 张截图`);
    return;
  }

  const key = `${proofRole}-${rec.employeeId}`;
  uploadingKey.value = key;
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
        employeeId: targetEmpId,
        proofRole,
        file
      });
      if (!error && data?.proof) {
        list.push(data.proof);
        newlyUploadedIds.value.add(data.proof.id);
      }
    }
  } finally {
    uploadingKey.value = null;
  }
}

async function removeProof(rec: DraftRecord, proofRole: Api.ProjectDuty.ProofRole, proofId: number) {
  if (!canEditStatus.value) return;
  const list = proofRole === 'self' ? rec.proofs : rec.subProofs;
  const idx = list.findIndex(p => p.id === proofId);
  if (idx >= 0) {
    list.splice(idx, 1);
  }
  if (newlyUploadedIds.value.has(proofId)) {
    newlyUploadedIds.value.delete(proofId);
    await fetchDeleteDutyProof(proofId);
  }
}

function handleSave() {
  if (!canSave.value) return;
  if (!selectedShiftId.value) {
    window.$message?.warning('请先选择值班班次');
    return;
  }

  const records: Api.ProjectDuty.SaveRecordItem[] = [];
  for (const rec of draftMap.values()) {
    const origName = memberMap.value.get(rec.employeeId)?.empName ?? `成员#${rec.employeeId}`;
    if (isCompLeaveSelected.value) {
      records.push({
        employeeId: rec.employeeId,
        status: 'pending',
        checkInTime: '',
        note: rec.note,
        proofIds: [],
        substituteEmployeeId: null,
        subStatus: 'pending',
        subCheckInTime: '',
        subNote: '',
        subProofIds: []
      });
      continue;
    }

    if (rec.status === 'confirmed' && rec.proofs.length === 0) {
      window.$message?.warning(`「${origName}」已标记为已出勤，请至少上传 1 张值班截图凭证`);
      return;
    }

    if (rec.status === 'substitute') {
      if (!rec.substituteEmployeeId) {
        window.$message?.warning(`请为「${origName}」选择替班人员`);
        return;
      }
      if (rec.substituteEmployeeId === rec.employeeId) {
        window.$message?.warning(`「${origName}」的替班人员不能是本人`);
        return;
      }
      if (rec.subStatus === 'confirmed' && rec.subProofs.length === 0) {
        const subName = memberMap.value.get(rec.substituteEmployeeId)?.empName ?? `成员#${rec.substituteEmployeeId}`;
        window.$message?.warning(`替班人「${subName}」已标记为已出勤，请至少上传 1 张值班截图凭证`);
        return;
      }
    }

    records.push({
      employeeId: rec.employeeId,
      status: rec.status,
      checkInTime: rec.checkInTime,
      note: rec.note,
      proofIds: rec.proofs.map(p => p.id),
      substituteEmployeeId: rec.status === 'substitute' ? rec.substituteEmployeeId : null,
      subStatus: rec.status === 'substitute' ? rec.subStatus : 'pending',
      subCheckInTime: rec.status === 'substitute' ? rec.subCheckInTime : '',
      subNote: rec.status === 'substitute' ? rec.subNote : '',
      subProofIds: rec.status === 'substitute' ? rec.subProofs.map(p => p.id) : []
    });
  }

  emit('save', {
    deptProjectId: props.projectId,
    dutyDate: props.dutyDate,
    shiftId: selectedShiftId.value,
    dayNote: dayNote.value.trim(),
    records
  });
}
</script>

<template>
  <div class="duty-editor">
    <div class="editor-header">
      <div>
        <div class="text-15px font-700 text-#1f2937">{{ dutyDate }} 排班与出勤核销</div>
        <div class="text-11px text-#9ca3af mt-2px">
          {{ isWeekend ? '周末' : '工作日' }} ·
          {{ isCompLeaveSelected ? '调休班次：免考勤，不计入值班/加班天数' : '勾选计划人员并核销实际出勤状态' }}
        </div>
      </div>
      <button type="button" class="editor-close" title="关闭" @click="emit('close')">✕</button>
    </div>

    <div class="editor-section-bar">
      <span class="text-12px font-600 text-#374151">
        {{ isCompLeaveSelected ? '调休人员' : '值班人员' }}（已选 {{ selectedCount }} 人）
      </span>
      <div v-if="canSchedule" class="flex items-center gap-10px text-12px">
        <button type="button" class="text-link" @click="selectAllMembers">全选</button>
        <button type="button" class="text-link text-#6b7280" @click="clearAllMembers">清空</button>
      </div>
    </div>

    <div class="editor-member-list">
      <div v-for="m in members" :key="m.employeeId" class="flex flex-col gap-6px">
        <!-- 1. 原排班人卡片（或普通未勾选行） -->
        <div
          v-if="draftMap.has(m.employeeId) || !substituteTasksByEmp.get(m.employeeId)?.length"
          class="member-card"
          :class="{ 'is-checked': draftMap.has(m.employeeId) }"
        >
          <div class="member-card-head">
            <NCheckbox
              :checked="draftMap.has(m.employeeId)"
              :disabled="!canSchedule"
              @update:checked="val => toggleMember(m.employeeId, val)"
            >
              <span class="font-600 text-13px text-#1f2937">{{ m.empName }}</span>
            </NCheckbox>
            <span class="text-11px text-#9ca3af">{{ m.groupName }}{{ m.postName ? ` · ${m.postName}` : '' }}</span>
          </div>

          <!-- 调休：免考勤，仅展示标识与简记 -->
          <template v-if="draftMap.has(m.employeeId) && isCompLeaveSelected">
            <div class="mt-8px">
              <span class="comp-leave-tag">调休 · 免考勤</span>
            </div>
            <NInput
              :value="draftMap.get(m.employeeId)!.note"
              size="small"
              class="mt-8px"
              :disabled="!canSchedule"
              placeholder="调休简记（选填）"
              @update:value="val => (draftMap.get(m.employeeId)!.note = val)"
            />
          </template>

          <!-- 原排班人 4 态核销区 -->
          <template v-else-if="draftMap.has(m.employeeId)">
            <div class="status-pills mt-8px">
              <button
                v-for="st in SELF_STATUS_OPTIONS"
                :key="st.key"
                type="button"
                class="status-pill"
                :class="[`is-${st.key}`, { 'is-active': draftMap.get(m.employeeId)!.status === st.key }]"
                :disabled="!canEditStatus"
                @click="setSelfStatus(draftMap.get(m.employeeId)!, st.key)"
              >
                {{ st.label }}
              </button>
            </div>

            <!-- 已出勤：强制多截图上传区 -->
            <div v-if="draftMap.get(m.employeeId)!.status === 'confirmed'" class="proof-box mt-8px">
              <div class="proof-box-head">
                <span class="text-11px text-#6b7280">
                  值班截图凭证（必填，已传 {{ draftMap.get(m.employeeId)!.proofs.length }} 张）
                </span>
                <label v-if="canEditStatus" class="upload-trigger">
                  {{ uploadingKey === `self-${m.employeeId}` ? '上传中...' : '+ 上传截图' }}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    class="hidden"
                    @change="e => onFileSelected(e, draftMap.get(m.employeeId)!, 'self')"
                  />
                </label>
              </div>

              <div v-if="draftMap.get(m.employeeId)!.proofs.length > 0" class="proof-thumbs">
                <div v-for="(p, idx) in draftMap.get(m.employeeId)!.proofs" :key="p.id" class="proof-thumb">
                  <img
                    :src="resolveProofUrl(p.url)"
                    :alt="p.fileName"
                    @click="emit('openLightbox', draftMap.get(m.employeeId)!.proofs, idx)"
                  />
                  <button
                    v-if="canEditStatus"
                    type="button"
                    class="proof-del-btn"
                    title="移除截图"
                    @click="removeProof(draftMap.get(m.employeeId)!, 'self', p.id)"
                  >
                    ×
                  </button>
                </div>
              </div>
              <div v-else class="text-11px text-#c21d2e mt-4px">请至少上传 1 张值班截图后方可保存</div>
            </div>

            <!-- 替班：选择替班人 + 联动提示 -->
            <div v-if="draftMap.get(m.employeeId)!.status === 'substitute'" class="mt-8px">
              <NSelect
                :value="draftMap.get(m.employeeId)!.substituteEmployeeId"
                :options="substituteOptionsFor(m.employeeId)"
                size="small"
                :disabled="!canEditStatus"
                placeholder="请选择替班人员"
                filterable
                @update:value="
                  val => {
                    const rec = draftMap.get(m.employeeId)!;
                    rec.substituteEmployeeId = val ? Number(val) : null;
                  }
                "
              />
              <div v-if="draftMap.get(m.employeeId)!.substituteEmployeeId" class="text-11px text-#b45309 mt-4px">
                已同步到「{{
                  memberMap.get(draftMap.get(m.employeeId)!.substituteEmployeeId!)?.empName
                }}」的条目，请在其条目中核销替班考勤与上传截图
              </div>
            </div>

            <!-- 值班简记 -->
            <NInput
              v-if="draftMap.get(m.employeeId)!.status !== 'substitute'"
              :value="draftMap.get(m.employeeId)!.note"
              size="small"
              class="mt-8px"
              :disabled="!canEditStatus"
              placeholder="值班简记 / 无异常（选填）"
              @update:value="val => (draftMap.get(m.employeeId)!.note = val)"
            />
          </template>
        </div>

        <!-- 2. 自动联动：该成员被任意原排班人选为替班人时，直接在此高亮展示其替班考勤与传图区（绝不留空！） -->
        <div
          v-for="origRec in isCompLeaveSelected ? [] : (substituteTasksByEmp.get(m.employeeId) ?? [])"
          :key="`sub-task-${origRec.employeeId}-${m.employeeId}`"
          class="sub-member-card"
        >
          <div class="member-card-head">
            <div class="flex items-center gap-6px">
              <span class="sub-icon-badge">替</span>
              <span class="font-600 text-13px text-#1f2937">{{ m.empName }}</span>
              <span class="sub-for-tag">
                替 {{ memberMap.get(origRec.employeeId)?.empName ?? `成员#${origRec.employeeId}` }}
              </span>
            </div>
            <span class="text-11px text-#9ca3af">{{ m.groupName }}{{ m.postName ? ` · ${m.postName}` : '' }}</span>
          </div>

          <div class="flex items-center gap-6px mt-8px flex-wrap">
            <span class="text-11px font-600 text-#b45309">
              替 {{ memberMap.get(origRec.employeeId)?.empName }} 考勤:
            </span>
            <button
              v-for="st in SUB_STATUS_OPTIONS"
              :key="st.key"
              type="button"
              class="status-pill"
              :class="[
                st.key === 'pending' ? 'is-sub-pending' : `is-${st.key}`,
                { 'is-active': origRec.subStatus === st.key }
              ]"
              :disabled="!canEditStatus"
              @click="setSubStatus(origRec, st.key)"
            >
              {{ st.label }}
            </button>
          </div>

          <!-- 替班人已出勤：多截图上传区 -->
          <div v-if="origRec.subStatus === 'confirmed'" class="proof-box mt-8px">
            <div class="proof-box-head">
              <span class="text-11px text-#6b7280">替班截图凭证（必填，已传 {{ origRec.subProofs.length }} 张）</span>
              <label v-if="canEditStatus" class="upload-trigger">
                {{ uploadingKey === `substitute-${origRec.employeeId}` ? '上传中...' : '+ 上传截图' }}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  class="hidden"
                  @change="e => onFileSelected(e, origRec, 'substitute')"
                />
              </label>
            </div>

            <div v-if="origRec.subProofs.length > 0" class="proof-thumbs">
              <div v-for="(p, idx) in origRec.subProofs" :key="p.id" class="proof-thumb">
                <img
                  :src="resolveProofUrl(p.url)"
                  :alt="p.fileName"
                  @click="emit('openLightbox', origRec.subProofs, idx)"
                />
                <button
                  v-if="canEditStatus"
                  type="button"
                  class="proof-del-btn"
                  title="移除截图"
                  @click="removeProof(origRec, 'substitute', p.id)"
                >
                  ×
                </button>
              </div>
            </div>
            <div v-else class="text-11px text-#c21d2e mt-4px">请至少上传 1 张替班值班截图后方可保存</div>
          </div>

          <NInput
            :value="origRec.subNote"
            size="small"
            class="mt-8px"
            :disabled="!canEditStatus"
            placeholder="替班值班简记 / 无异常（选填）"
            @update:value="val => (origRec.subNote = val)"
          />
        </div>
      </div>
    </div>

    <div class="editor-footer-fields">
      <div class="flex items-center justify-between mb-4px">
        <span class="text-12px font-600 text-#374151">班次</span>
        <button v-if="canShiftConfig" type="button" class="text-link text-11px" @click="emit('openShiftModal')">
          + 新增/配置班次
        </button>
      </div>
      <NSelect
        v-model:value="selectedShiftId"
        :options="shiftOptions"
        size="small"
        :disabled="!canSchedule"
        placeholder="选择班次"
      />

      <div class="text-12px font-600 text-#374151 mt-10px mb-4px">值班备注 / 交接说明</div>
      <NInput
        v-model:value="dayNote"
        size="small"
        :disabled="!canSchedule"
        placeholder="如：周末全链路巡检与压测保障"
      />

      <div v-if="canSave || canSchedule" class="flex items-center gap-8px mt-12px">
        <NButton v-if="canSave" type="primary" color="#646cff" class="flex-1" :loading="saving" @click="handleSave">
          {{ isCompLeaveSelected ? '保存调休' : '保存排班' }}（{{ selectedCount }}人）
        </NButton>
        <NPopconfirm v-if="canSchedule" positive-text="确认清空" negative-text="取消" @positive-click="emit('clear')">
          <template #trigger>
            <NButton type="error" ghost>清空</NButton>
          </template>
          确认清空 {{ dutyDate }} 当日的全部排班与出勤凭证？
        </NPopconfirm>
      </div>
      <div v-else class="mt-12px text-12px text-#9ca3af text-center">当前账号仅有查看权限，无法编辑排班或核销考勤</div>
    </div>
  </div>
</template>

<style scoped>
.duty-editor {
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 16px;
  height: 100%;
  max-height: calc(100vh - 200px);
}

.editor-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding-bottom: 10px;
  border-bottom: 1px solid #f0f0f4;
}

.editor-close {
  border: none;
  background: transparent;
  color: #9ca3af;
  font-size: 14px;
  cursor: pointer;
  padding: 2px 6px;
}

.editor-close:hover {
  color: #374151;
}

.editor-section-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 10px 0 8px;
}

.text-link {
  border: none;
  background: transparent;
  color: #646cff;
  cursor: pointer;
  padding: 0;
}

.text-link:hover {
  text-decoration: underline;
}

.editor-member-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 2px;
}

.member-card {
  padding: 10px 12px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #fff;
}

.member-card.is-checked {
  border-color: #a5b4fc;
  background: #f5f6ff;
}

.sub-member-card {
  padding: 10px 12px;
  border: 1.5px solid #d97706;
  border-radius: 8px;
  background: #fffbeb;
}

.member-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sub-icon-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 4px;
  background: #d97706;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.comp-leave-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: #ccfbf1;
  color: #0f766e;
  font-size: 11px;
  font-weight: 600;
}

.sub-for-tag {
  padding: 1px 7px;
  border-radius: 999px;
  background: #d97706;
  color: #fff;
  font-size: 10px;
  font-weight: 600;
}

.status-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.status-pill {
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid #e5e7eb;
  background: #fff;
  color: #4b5563;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}

.status-pill.is-pending.is-active {
  background: #646cff;
  border-color: #646cff;
  color: #fff;
}

.status-pill.is-sub-pending.is-active {
  background: #d97706;
  border-color: #d97706;
  color: #fff;
}

.status-pill.is-confirmed.is-active {
  background: #009957;
  border-color: #009957;
  color: #fff;
}

.status-pill.is-absent.is-active {
  background: #dc2626;
  border-color: #dc2626;
  color: #fff;
}

.status-pill.is-substitute.is-active {
  background: #d97706;
  border-color: #d97706;
  color: #fff;
}

.proof-box {
  padding: 8px 10px;
  background: #fff;
  border: 1px dashed #c7d2fe;
  border-radius: 8px;
}

.proof-box-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.upload-trigger {
  font-size: 11px;
  font-weight: 600;
  color: #646cff;
  cursor: pointer;
  white-space: nowrap;
}

.upload-trigger:hover {
  text-decoration: underline;
}

.proof-thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.proof-thumb {
  position: relative;
  width: 64px;
  height: 44px;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid #e5e7eb;
  cursor: pointer;
}

.proof-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.proof-del-btn {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 16px;
  height: 16px;
  border-radius: 99px;
  border: none;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
}

.editor-footer-fields {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid #f0f0f4;
}
</style>
