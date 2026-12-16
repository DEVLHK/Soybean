<script setup lang="ts">
/** 添加成员弹窗：候选 = getCandidates（在职、投入 > 0、未挂当前岗位）；勾选整行切换；超编实时提示 */
import { computed, ref, watch } from 'vue';
import { fetchProjectMemberAddMembers, fetchProjectMemberCandidates } from '@/service/api';
import { $t } from '@/locales';
import { isOver, formatRatio, overCount } from '../shared/headcount';

defineOptions({ name: 'AddMemberModal' });

interface Props {
  postId: number;
  groupName: string;
  postName: string;
  headcount: number;
  projectName: string;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'submitted', result: Api.DeptProjectMember.AddMembersResult): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', { default: false });

const candidates = ref<Api.DeptProjectMember.Candidate[]>([]);
const notInvestedCount = ref(0);
const loading = ref(false);
const submitting = ref(false);
const keyword = ref('');
const formError = ref<string | null>(null);

const checkedIds = ref<Set<number>>(new Set());

async function loadCandidates() {
  loading.value = true;
  const resp = await fetchProjectMemberCandidates({ postId: props.postId });
  loading.value = false;
  if (!resp.error && resp.data) {
    candidates.value = resp.data.candidates;
    notInvestedCount.value = resp.data.notInvestedCount;
    checkedIds.value = new Set();
  }
}

watch(visible, () => {
  if (visible.value) {
    keyword.value = '';
    formError.value = null;
    checkedIds.value = new Set();
    void loadCandidates();
  }
});

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return candidates.value;
  return candidates.value.filter(c => c.empName.toLowerCase().includes(kw) || c.deptName.toLowerCase().includes(kw));
});

function toggleChecked(id: number) {
  const next = new Set(checkedIds.value);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  checkedIds.value = next;
}

/** 勾选后的岗位人数（已挂 + 勾选数） */
const projectedAttached = computed(() => props.headcount + checkedIds.value.size);

const overTip = computed(() => {
  const over = overCount(projectedAttached.value, props.headcount);
  if (!isOver(projectedAttached.value, props.headcount)) return null;
  return $t('page.projectManage.projectMember.modal.add.addOver', {
    n: projectedAttached.value,
    hc: props.headcount,
    over
  });
});

const currentPostText = (candidate: Api.DeptProjectMember.Candidate) => {
  return candidate.currentPostPath
    ? $t('page.projectManage.projectMember.modal.add.currentPostMove', { path: candidate.currentPostPath })
    : $t('page.projectManage.projectMember.modal.add.currentPostNone');
};

async function handleConfirm() {
  const ids = [...checkedIds.value];
  if (!ids.length) return;
  submitting.value = true;
  formError.value = null;
  const { data, error } = await fetchProjectMemberAddMembers({ postId: props.postId, employeeIds: ids });
  submitting.value = false;
  if (error || !data) {
    formError.value = $t('page.projectManage.projectMember.errors.E7425');
    return;
  }
  visible.value = false;
  emit('submitted', data);
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="$t('page.projectManage.projectMember.modal.add.title', { path: `${groupName} / ${postName}` })"
    class="w-640px"
  >
    <div class="flex flex-col gap-12px">
      <NInput
        v-model:value="keyword"
        clearable
        :placeholder="$t('page.projectManage.projectMember.modal.add.searchPlaceholder')"
      />
      <div class="candidates-wrap">
        <table v-if="filtered.length" class="candidate-table">
          <thead>
            <tr>
              <th class="col-check" />
              <th>{{ $t('page.projectManage.projectMember.modal.add.colMember') }}</th>
              <th class="col-secondary">{{ $t('page.projectManage.projectMember.modal.add.colTeam') }}</th>
              <th class="col-right">
                {{ $t('page.projectManage.projectMember.modal.add.colInvest', { project: props.projectName }) }}
              </th>
              <th class="col-secondary">{{ $t('page.projectManage.projectMember.modal.add.colCurrent') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="candidate in filtered"
              :key="candidate.employeeId"
              :class="{ 'candidate-checked': checkedIds.has(candidate.employeeId) }"
              @click="toggleChecked(candidate.employeeId)"
            >
              <td class="col-check">{{ checkedIds.has(candidate.employeeId) ? '☑' : '☐' }}</td>
              <td>{{ candidate.empName }}</td>
              <td class="col-secondary">{{ candidate.deptName }}</td>
              <td class="col-right">{{ formatRatio(candidate.ratioBp) }}</td>
              <td class="col-secondary current-post">
                {{ currentPostText(candidate) }}
              </td>
            </tr>
          </tbody>
        </table>
        <div v-else class="py-12px text-12px op-60 text-center">
          {{ $t('page.projectManage.projectMember.modal.add.addNone') }}
        </div>
      </div>
      <div class="text-12px op-60 leading-16.6px">
        {{
          $t('page.projectManage.projectMember.modal.add.addNote', {
            project: props.projectName,
            n: notInvestedCount
          })
        }}
      </div>
      <div v-if="overTip" class="flex items-center gap-8px">
        <span class="over-tag">{{ overTip }}</span>
        <span class="text-12px op-60">{{ $t('page.projectManage.projectMember.modal.add.addOverNote') }}</span>
      </div>
      <NAlert v-if="formError" type="error" :show-icon="false">{{ formError }}</NAlert>
    </div>
    <template #footer>
      <NSpace justify="end" :size="8">
        <NButton @click="visible = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="submitting" :disabled="checkedIds.size === 0" @click="handleConfirm">
          {{ $t('page.projectManage.projectMember.modal.add.confirmAdd', { n: checkedIds.size }) }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.candidates-wrap {
  max-height: 260px;
  overflow: auto;
  border: 1px solid rgba(20, 20, 20, 0.1);
  border-radius: 8px;
}
html.dark .candidates-wrap {
  border-color: rgba(255, 255, 255, 0.1);
}
.candidate-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 14px;
  line-height: 22px;
}
.candidate-table th {
  padding: 8px 10px;
  font-size: 11px;
  line-height: 20px;
  font-weight: 500;
  text-align: left;
  color: rgba(20, 20, 20, 0.6);
  background: #f7f7f7;
  position: sticky;
  top: 0;
}
html.dark .candidate-table th {
  color: rgba(255, 255, 255, 0.6);
  background: #26262b;
}
.candidate-table td {
  padding: 6px 10px;
  border-top: 1px solid rgba(20, 20, 20, 0.05);
  cursor: pointer;
}
html.dark .candidate-table td {
  border-top-color: rgba(255, 255, 255, 0.05);
}
.candidate-table tr:hover td {
  background: rgba(119, 119, 119, 0.06);
}
.candidate-table tr.candidate-checked td {
  background: rgba(16, 132, 254, 0.09);
}
.col-check {
  width: 40px;
  text-align: center;
}
.col-right {
  text-align: right;
}
.current-post {
  white-space: normal;
}
.over-tag {
  font-size: 13px;
  font-weight: 600;
  color: #c21d2e;
  background: rgba(255, 38, 60, 0.09);
  border-radius: 4px;
  padding: 0 5px;
}
html.dark .over-tag {
  color: #ff8189;
}
</style>
