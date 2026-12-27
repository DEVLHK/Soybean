<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useWindowSize } from '@vueuse/core';
import { NDrawer, NDrawerContent, NSpin } from 'naive-ui';
import {
  fetchClearDutyDay,
  fetchGetDutyMembers,
  fetchGetDutyMonthRoster,
  fetchGetDutyMonthStats,
  fetchGetDutyProjects,
  fetchGetDutyShifts,
  fetchSaveDutyDay,
  fetchToggleDutyMatrixCell
} from '@/service/api';
import { fetchGetRangeHolidays } from '@/service/api/project-holiday';
import type { RangeHolidayBadge } from '@/service/api/project-holiday';
import { useAuthStore } from '@/store/modules/auth';
import { useProjectContextStore } from '@/store/modules/project-context';
import { useAuth } from '@/hooks/business/auth';
import { DUTY_PERMS } from './shared/constants';
import type { DutyViewMode } from './shared/constants';
import { addDays, formatDate, getDateRangeDays, getMondayOfWeek, getMonthDays, shiftMonthStr } from './shared/date';
import { computeMonthStats } from './shared/duty';
import type { ActualDutyDisplayItem } from './shared/duty';
import { getLastDutyProjectId, setLastDutyProjectId } from './shared/last-project';
import DutyCalendarView from './modules/duty-calendar-view.vue';
import DutyCheckInModal from './modules/duty-checkin-modal.vue';
import DutyDayEditor from './modules/duty-day-editor.vue';
import DutyHeroStrip from './modules/duty-hero-strip.vue';
import DutyListView from './modules/duty-list-view.vue';
import DutyMatrixView from './modules/duty-matrix-view.vue';
import DutyProofLightbox from './modules/duty-proof-lightbox.vue';
import DutyShiftModal from './modules/duty-shift-modal.vue';
import DutyStatsView from './modules/duty-stats-view.vue';
import DutyToolbar from './modules/duty-toolbar.vue';
import DutyWeekView from './modules/duty-week-view.vue';

defineOptions({ name: 'ProjectDutyPage' });

const { hasAuth } = useAuth();
const authStore = useAuthStore();
const projectContext = useProjectContextStore();
const holidayMap = ref<Record<string, RangeHolidayBadge>>({});
const { width: winWidth } = useWindowSize();

const canSchedule = computed(() => hasAuth(DUTY_PERMS.SCHEDULE));
const canCheckIn = computed(() => hasAuth(DUTY_PERMS.CHECKIN));
const canShiftConfig = computed(() => hasAuth(DUTY_PERMS.SHIFT_CONFIG));
const isWideScreen = computed(() => winWidth.value >= 1280);

const loading = ref(false);
const savingDay = ref(false);

const projects = ref<Api.ProjectDuty.ProjectItem[]>([]);
const projectId = ref<number | null>(null);
const members = ref<Api.ProjectDuty.MemberItem[]>([]);
const shifts = ref<Api.ProjectDuty.ShiftItem[]>([]);
const activeShiftId = ref<number | null>(null);

const serverToday = ref(formatDate(new Date()));
const currentMonth = ref(serverToday.value.slice(0, 7));
const weekMonday = ref(getMondayOfWeek(serverToday.value));
const matrixRangeMode = ref<'rolling' | 'month'>('rolling');
const matrixStartDate = ref(serverToday.value);
const viewMode = ref<DutyViewMode>('matrix');
const filterGroupName = ref<string | null>(null);
const filterPostName = ref<string | null>(null);
const filterMemberId = ref<number | null>(null);
const onlyUnscheduled = ref(false);

/** 当前加载区间内的排班日数据（按 dutyDate 索引） */
const rosterDays = ref<Api.ProjectDuty.DayItem[]>([]);
/** 今日排班快照（即使用户切换到其他月份，顶部今日 Hero Strip 依然准确） */
const todayDaySnapshot = ref<Api.ProjectDuty.DayItem | undefined>(undefined);
/** 后端返回的月度统计（若后端未提供则自动降级为本地同口径计算） */
const remoteStats = ref<Api.ProjectDuty.StatItem[] | null>(null);

const selectedDate = ref<string | null>(null);
const showShiftModal = ref(false);
const showCheckInModal = ref(false);
const checkInTarget = ref<ActualDutyDisplayItem | null>(null);

const lightboxVisible = ref(false);
const lightboxProofs = ref<Api.ProjectDuty.ProofItem[]>([]);
const lightboxIndex = ref(0);

const memberMap = computed(() => {
  const m = new Map<number, Api.ProjectDuty.MemberItem>();
  for (const item of members.value) m.set(item.employeeId, item);
  return m;
});

const filteredMemberIds = computed<Set<number> | null>(() => {
  if (!filterGroupName.value && !filterPostName.value && !filterMemberId.value) return null;
  const ids = new Set<number>();
  for (const m of members.value) {
    const g = m.groupName || '未分组';
    const p = m.postName || '未设置岗位';
    if (filterGroupName.value && g !== filterGroupName.value) continue;
    if (filterPostName.value && p !== filterPostName.value) continue;
    if (filterMemberId.value && m.employeeId !== filterMemberId.value) continue;
    ids.add(m.employeeId);
  }
  return ids;
});

const shiftMap = computed(() => {
  const m = new Map<number, Api.ProjectDuty.ShiftItem>();
  for (const s of shifts.value) m.set(s.id, s);
  return m;
});

const dayMap = computed(() => {
  const m = new Map<string, Api.ProjectDuty.DayItem>();
  for (const d of rosterDays.value) m.set(d.dutyDate, d);
  return m;
});

const todayDay = computed(() => dayMap.value.get(serverToday.value) ?? todayDaySnapshot.value);

const computedStats = computed(() => {
  if (remoteStats.value && remoteStats.value.length > 0) return remoteStats.value;
  const monthFilter =
    viewMode.value === 'matrix' && matrixRangeMode.value === 'rolling' ? undefined : currentMonth.value;
  return computeMonthStats(members.value, rosterDays.value, monthFilter, shiftMap.value);
});

const statsMap = computed(() => {
  const m = new Map<number, Api.ProjectDuty.StatItem>();
  for (const s of computedStats.value) m.set(s.employeeId, s);
  return m;
});

const unscheduledCount = computed(() => {
  const days =
    viewMode.value === 'matrix' && matrixRangeMode.value === 'rolling'
      ? getDateRangeDays(matrixStartDate.value, 30)
      : getMonthDays(currentMonth.value);
  let count = 0;
  for (const d of days) {
    const recCount = dayMap.value.get(d.dateStr)?.records.length ?? 0;
    if (recCount === 0) count += 1;
  }
  return count;
});

function upsertDayInState(dutyDate: string, day: Api.ProjectDuty.DayItem | null) {
  const next = rosterDays.value.filter(d => d.dutyDate !== dutyDate);
  if (day) next.push(day);
  next.sort((a, b) => a.dutyDate.localeCompare(b.dutyDate));
  rosterDays.value = next;
  if (dutyDate === serverToday.value) {
    todayDaySnapshot.value = day ?? undefined;
  }
  remoteStats.value = null;
  if (viewMode.value === 'stats') {
    loadMonthStats();
  }
}

async function loadProjects() {
  const { data, error } = await fetchGetDutyProjects();
  if (error) return;
  projects.value = data;
  if (data.length === 0) return;

  const uid = authStore.userInfo.userId || 'default';
  const lastId = getLastDutyProjectId(uid);
  const matched = lastId && data.some(p => p.id === lastId) ? lastId : data[0].id;
  projectId.value = matched;
}

async function loadProjectBase(pid: number) {
  const [mRes, sRes] = await Promise.all([fetchGetDutyMembers(pid), fetchGetDutyShifts(pid)]);
  if (!mRes.error) members.value = mRes.data;
  if (!sRes.error) {
    shifts.value = sRes.data;
    if (!activeShiftId.value || !sRes.data.some(s => s.id === activeShiftId.value)) {
      activeShiftId.value = sRes.data[0]?.id ?? null;
    }
  }
}

async function loadRoster() {
  if (!projectId.value) return;
  loading.value = true;
  try {
    const params: Api.ProjectDuty.MonthRosterParams =
      viewMode.value === 'week'
        ? {
            deptProjectId: projectId.value,
            startDate: weekMonday.value,
            endDate: addDays(weekMonday.value, 6)
          }
        : viewMode.value === 'matrix' && matrixRangeMode.value === 'rolling'
          ? {
              deptProjectId: projectId.value,
              startDate: matrixStartDate.value,
              endDate: addDays(matrixStartDate.value, 29)
            }
          : {
              deptProjectId: projectId.value,
              month: currentMonth.value
            };

    const [mYear, mMonth] = currentMonth.value.split('-').map(Number);
    const monthLastDay = mYear && mMonth ? String(new Date(mYear, mMonth, 0).getDate()).padStart(2, '0') : '31';
    const hStart = params.startDate || `${currentMonth.value}-01`;
    const hEnd = params.endDate || `${currentMonth.value}-${monthLastDay}`;
    const [{ data, error }, hRes] = await Promise.all([
      fetchGetDutyMonthRoster(params),
      fetchGetRangeHolidays({
        countryCode: 'CN',
        startDate: hStart,
        endDate: hEnd
      })
    ]);
    if (!hRes.error) {
      holidayMap.value = hRes.map;
    }
    if (!error && data) {
      rosterDays.value = data.days ?? [];
      if (data.serverToday) {
        serverToday.value = data.serverToday;
      }
      const foundToday = rosterDays.value.find(d => d.dutyDate === serverToday.value);
      if (foundToday) {
        todayDaySnapshot.value = foundToday;
      } else if (viewMode.value !== 'week' && currentMonth.value === serverToday.value.slice(0, 7)) {
        todayDaySnapshot.value = undefined;
      }
    }
  } finally {
    loading.value = false;
  }
}

async function loadTodaySnapshot(pid: number) {
  const today = serverToday.value;
  const { data, error } = await fetchGetDutyMonthRoster({
    deptProjectId: pid,
    startDate: today,
    endDate: today
  });
  if (!error && data) {
    if (data.serverToday) serverToday.value = data.serverToday;
    todayDaySnapshot.value = data.days?.find(d => d.dutyDate === serverToday.value);
  }
}

async function loadMonthStats() {
  if (!projectId.value) return;
  const { data, error } = await fetchGetDutyMonthStats({
    deptProjectId: projectId.value,
    month: currentMonth.value
  });
  if (!error && data?.list) {
    remoteStats.value = data.list;
  } else {
    remoteStats.value = null;
  }
}

function handleProjectChange(newId: number) {
  projectId.value = newId;
  filterGroupName.value = null;
  filterPostName.value = null;
  filterMemberId.value = null;
  selectedDate.value = null;
  const uid = authStore.userInfo.userId || 'default';
  setLastDutyProjectId(uid, newId);
}

function handleGroupFilterChange(val: string | null) {
  filterGroupName.value = val;
  if (val) {
    const groupMembers = members.value.filter(m => (m.groupName || '未分组') === val);
    if (filterPostName.value && !groupMembers.some(m => (m.postName || '未设置岗位') === filterPostName.value)) {
      filterPostName.value = null;
    }
    if (filterMemberId.value && !groupMembers.some(m => m.employeeId === filterMemberId.value)) {
      filterMemberId.value = null;
    }
  }
}

function handlePostFilterChange(val: string | null) {
  filterPostName.value = val;
  if (val && filterMemberId.value) {
    const m = memberMap.value.get(filterMemberId.value);
    if (!m || (m.postName || '未设置岗位') !== val) {
      filterMemberId.value = null;
    }
  }
}

function handlePrevPeriod() {
  if (viewMode.value === 'week') {
    weekMonday.value = addDays(weekMonday.value, -7);
    currentMonth.value = weekMonday.value.slice(0, 7);
  } else if (viewMode.value === 'matrix' && matrixRangeMode.value === 'rolling') {
    matrixStartDate.value = addDays(matrixStartDate.value, -7);
    currentMonth.value = matrixStartDate.value.slice(0, 7);
  } else {
    currentMonth.value = shiftMonthStr(currentMonth.value, -1);
  }
}

function handleNextPeriod() {
  if (viewMode.value === 'week') {
    weekMonday.value = addDays(weekMonday.value, 7);
    currentMonth.value = weekMonday.value.slice(0, 7);
  } else if (viewMode.value === 'matrix' && matrixRangeMode.value === 'rolling') {
    matrixStartDate.value = addDays(matrixStartDate.value, 7);
    currentMonth.value = matrixStartDate.value.slice(0, 7);
  } else {
    currentMonth.value = shiftMonthStr(currentMonth.value, 1);
  }
}

function handleViewModeChange(val: DutyViewMode) {
  if (val === 'week') {
    const weekEnd = addDays(weekMonday.value, 6);
    const inCurrentMonth =
      weekMonday.value.slice(0, 7) === currentMonth.value || weekEnd.slice(0, 7) === currentMonth.value;
    if (!inCurrentMonth) {
      weekMonday.value =
        currentMonth.value === serverToday.value.slice(0, 7)
          ? getMondayOfWeek(serverToday.value)
          : getMondayOfWeek(`${currentMonth.value}-01`);
    }
  }
  viewMode.value = val;
}

function handleGoTodayPeriod() {
  if (viewMode.value === 'week') {
    weekMonday.value = getMondayOfWeek(serverToday.value);
    currentMonth.value = serverToday.value.slice(0, 7);
  } else if (viewMode.value === 'matrix') {
    matrixRangeMode.value = 'month';
    currentMonth.value = serverToday.value.slice(0, 7);
  } else {
    currentMonth.value = serverToday.value.slice(0, 7);
  }
}

function handleGoMatrixRolling() {
  matrixRangeMode.value = 'rolling';
  matrixStartDate.value = serverToday.value;
  currentMonth.value = serverToday.value.slice(0, 7);
}

function handleViewUnscheduled() {
  viewMode.value = 'list';
  onlyUnscheduled.value = true;
}

async function handleToggleCell(dutyDate: string, employeeId: number) {
  if (!projectId.value) return;
  const { data, error } = await fetchToggleDutyMatrixCell({
    deptProjectId: projectId.value,
    dutyDate,
    employeeId,
    shiftId: activeShiftId.value ?? undefined
  });
  if (!error && data) {
    upsertDayInState(dutyDate, data.day);
  }
}

async function handleSaveDay(payload: Api.ProjectDuty.SaveDayBody) {
  savingDay.value = true;
  try {
    const { data, error } = await fetchSaveDutyDay(payload);
    if (!error && data) {
      upsertDayInState(payload.dutyDate, data.day);
      window.$message?.success('当日排班与考勤已保存');
    }
  } finally {
    savingDay.value = false;
  }
}

async function handleClearDate(dutyDate: string) {
  if (!projectId.value) return;
  const { error } = await fetchClearDutyDay({
    deptProjectId: projectId.value,
    dutyDate
  });
  if (!error) {
    upsertDayInState(dutyDate, null);
    window.$message?.success(`已清空 ${dutyDate} 的值班排班`);
  }
}

function handleOpenCheckIn(item: ActualDutyDisplayItem) {
  checkInTarget.value = item;
  showCheckInModal.value = true;
}

function handleCheckInSuccess(day: Api.ProjectDuty.DayItem) {
  upsertDayInState(day.dutyDate, day);
}

function handleOpenLightbox(proofs: Api.ProjectDuty.ProofItem[], startIndex: number) {
  if (!proofs.length) return;
  lightboxProofs.value = proofs;
  lightboxIndex.value = startIndex;
  lightboxVisible.value = true;
}

async function handleShiftsChanged() {
  if (!projectId.value) return;
  const { data, error } = await fetchGetDutyShifts(projectId.value);
  if (!error) {
    shifts.value = data;
    if (!activeShiftId.value || !data.some(s => s.id === activeShiftId.value)) {
      activeShiftId.value = data[0]?.id ?? null;
    }
  }
}

watch(projectId, async pid => {
  if (!pid) return;
  await loadProjectBase(pid);
  await Promise.all([loadRoster(), loadTodaySnapshot(pid)]);
  if (viewMode.value === 'stats') {
    await loadMonthStats();
  }
});

watch([currentMonth, weekMonday, matrixStartDate, matrixRangeMode, viewMode], async () => {
  if (!projectId.value) return;
  await loadRoster();
  if (viewMode.value === 'stats') {
    await loadMonthStats();
  } else {
    remoteStats.value = null;
  }
});

onMounted(async () => {
  await loadProjects();
});
</script>

<template>
  <div class="duty-page">
    <DutyToolbar
      :projects="projects"
      :project-id="projectId"
      :members="members"
      :filter-group-name="filterGroupName"
      :filter-post-name="filterPostName"
      :filter-member-id="filterMemberId"
      :view-mode="viewMode"
      :current-month="currentMonth"
      :week-monday="weekMonday"
      :matrix-range-mode="matrixRangeMode"
      :matrix-start-date="matrixStartDate"
      :shift-count="shifts.length"
      :can-shift-config="canShiftConfig"
      @update:project-id="handleProjectChange"
      @update:filter-group-name="handleGroupFilterChange"
      @update:filter-post-name="handlePostFilterChange"
      @update:filter-member-id="val => (filterMemberId = val)"
      @update:view-mode="handleViewModeChange"
      @prev-period="handlePrevPeriod"
      @next-period="handleNextPeriod"
      @go-today-period="handleGoTodayPeriod"
      @go-matrix-rolling="handleGoMatrixRolling"
      @open-shift-modal="showShiftModal = true"
    />

    <DutyHeroStrip
      :server-today="serverToday"
      :today-day="todayDay"
      :shift-map="shiftMap"
      :member-map="memberMap"
      :unscheduled-count="unscheduledCount"
      :can-schedule="canSchedule"
      :holiday-map="holidayMap"
      @open-check-in="handleOpenCheckIn"
      @open-lightbox="handleOpenLightbox"
      @view-unscheduled="handleViewUnscheduled"
      @edit-today="selectedDate = serverToday"
    />

    <NSpin :show="loading" class="duty-spin" content-class="duty-spin-content">
      <div class="duty-main-layout">
        <div class="duty-main-content">
          <DutyMatrixView
            v-if="viewMode === 'matrix'"
            :current-month="currentMonth"
            :range-mode="matrixRangeMode"
            :start-date="matrixStartDate"
            :server-today="serverToday"
            :selected-date="selectedDate"
            :members="members"
            :shifts="shifts"
            :active-shift-id="activeShiftId"
            :day-map="dayMap"
            :shift-map="shiftMap"
            :member-map="memberMap"
            :stats-map="statsMap"
            :filtered-member-ids="filteredMemberIds"
            :can-schedule="canSchedule"
            :holiday-map="holidayMap"
            @update:active-shift-id="val => (activeShiftId = val)"
            @toggle-cell="handleToggleCell"
            @select-date="(d: string) => (selectedDate = d)"
          />

          <DutyWeekView
            v-else-if="viewMode === 'week'"
            :week-monday="weekMonday"
            :server-today="serverToday"
            :selected-date="selectedDate"
            :day-map="dayMap"
            :member-map="memberMap"
            :shift-map="shiftMap"
            :filtered-member-ids="filteredMemberIds"
            :holiday-map="holidayMap"
            @select-date="(d: string) => (selectedDate = d)"
            @open-lightbox="handleOpenLightbox"
          />

          <DutyCalendarView
            v-else-if="viewMode === 'calendar'"
            :current-month="currentMonth"
            :server-today="serverToday"
            :selected-date="selectedDate"
            :day-map="dayMap"
            :member-map="memberMap"
            :shift-map="shiftMap"
            :filtered-member-ids="filteredMemberIds"
            :holiday-map="holidayMap"
            @select-date="(d: string) => (selectedDate = d)"
          />

          <DutyListView
            v-else-if="viewMode === 'list'"
            :current-month="currentMonth"
            :server-today="serverToday"
            :day-map="dayMap"
            :shift-map="shiftMap"
            :member-map="memberMap"
            :filtered-member-ids="filteredMemberIds"
            :only-unscheduled="onlyUnscheduled"
            :can-schedule="canSchedule"
            :can-check-in="canCheckIn"
            :holiday-map="holidayMap"
            @update:only-unscheduled="val => (onlyUnscheduled = val)"
            @select-date="(d: string) => (selectedDate = d)"
            @clear-date="handleClearDate"
            @open-lightbox="handleOpenLightbox"
          />

          <DutyStatsView
            v-else-if="viewMode === 'stats'"
            :current-month="currentMonth"
            :stats="computedStats"
            :filtered-member-ids="filteredMemberIds"
          />
        </div>

        <!-- 宽屏内联 360px 侧栏 -->
        <div v-if="selectedDate && projectId && isWideScreen" class="duty-inline-editor">
          <DutyDayEditor
            :project-id="projectId"
            :duty-date="selectedDate"
            :day="dayMap.get(selectedDate)"
            :members="members"
            :shifts="shifts"
            :can-schedule="canSchedule"
            :holiday-map="holidayMap"
            :can-check-in="canCheckIn"
            :can-shift-config="canShiftConfig"
            :saving="savingDay"
            @close="selectedDate = null"
            @save="handleSaveDay"
            @clear="selectedDate && handleClearDate(selectedDate)"
            @open-shift-modal="showShiftModal = true"
            @open-lightbox="handleOpenLightbox"
          />
        </div>
      </div>
    </NSpin>

    <!-- 窄屏 (<1280px) 自动降级为 NDrawer 420px -->
    <NDrawer
      :show="Boolean(selectedDate && projectId && !isWideScreen)"
      :width="420"
      placement="right"
      @update:show="val => !val && (selectedDate = null)"
    >
      <NDrawerContent :body-content-style="{ padding: '0' }">
        <DutyDayEditor
          v-if="selectedDate && projectId"
          :project-id="projectId"
          :duty-date="selectedDate"
          :day="dayMap.get(selectedDate)"
          :members="members"
          :shifts="shifts"
          :can-schedule="canSchedule"
          :holiday-map="holidayMap"
          :can-check-in="canCheckIn"
          :can-shift-config="canShiftConfig"
          :saving="savingDay"
          @close="selectedDate = null"
          @save="handleSaveDay"
          @clear="selectedDate && handleClearDate(selectedDate)"
          @open-shift-modal="showShiftModal = true"
          @open-lightbox="handleOpenLightbox"
        />
      </NDrawerContent>
    </NDrawer>

    <!-- 今日签到 / 替班签到弹窗 -->
    <DutyCheckInModal
      v-if="projectId"
      v-model:show="showCheckInModal"
      :project-id="projectId"
      :duty-date="serverToday"
      :target="checkInTarget"
      @success="handleCheckInSuccess"
      @open-lightbox="handleOpenLightbox"
    />

    <!-- 班次配置弹窗 -->
    <DutyShiftModal
      v-if="projectId"
      v-model:show="showShiftModal"
      :project-id="projectId"
      :shifts="shifts"
      @changed="handleShiftsChanged"
    />

    <!-- 截图预览灯箱 -->
    <DutyProofLightbox v-model:show="lightboxVisible" v-model:index="lightboxIndex" :proofs="lightboxProofs" />
  </div>
</template>

<style scoped>
.duty-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
  height: 100%;
  overflow: hidden;
}

.duty-page > :not(.duty-spin) {
  flex-shrink: 0;
}

.duty-spin {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.duty-spin :deep(.duty-spin-content) {
  flex: 1;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.duty-main-layout {
  flex: 1;
  height: 100%;
  min-height: 0;
  display: flex;
  align-items: stretch;
  gap: 12px;
  min-width: 0;
  overflow: hidden;
}

.duty-main-content {
  flex: 1;
  min-width: 0;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.duty-inline-editor {
  width: 360px;
  flex-shrink: 0;
  height: 100%;
  min-height: 0;
  overflow-y: auto;
}

@media (max-width: 640px) {
  .duty-page {
    height: auto;
    overflow: auto;
  }
}
</style>
