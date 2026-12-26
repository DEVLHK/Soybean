<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { fetchGetCommonCodeOptions } from '@/service/api/common-code';
import type { HolidayIconType, HolidayImportRow, HolidayItemRecord, HolidayType } from '@/service/api/country-holiday';
import {
  fetchCreateProjectHolidaySheet,
  fetchDeleteProjectHolidayItem,
  fetchDeleteProjectHolidaySheet,
  fetchGetProjectHolidayItems,
  fetchGetProjectHolidaySheets,
  fetchImportProjectHolidays,
  fetchSaveProjectHolidayItem
} from '@/service/api/project-holiday';
import type { ProjectHolidaySheetItem } from '@/service/api/project-holiday';
import { getCountryLabel, useProjectContextStore } from '@/store/modules/project-context';
import HolidayCalendarBoard from '../holiday-shared/holiday-calendar-board.vue';
import HolidayImportModal from '../holiday-shared/holiday-import-modal.vue';
import HolidayItemModal from '../holiday-shared/holiday-item-modal.vue';

defineOptions({ name: 'ProjectManageProjectHoliday' });

const message = useMessage();
const countryNameMap = ref<Record<string, string>>({});
function resolveCountryLabel(code?: string) {
  if (!code) return getCountryLabel(code);
  const name = countryNameMap.value[code];
  return name ? `${name} (${code})` : getCountryLabel(code);
}
onMounted(async () => {
  const { data } = await fetchGetCommonCodeOptions('COUNTRY_CODE');
  const map: Record<string, string> = {};
  data.forEach(x => {
    map[x.code] = x.cnDescription || x.enDescription || x.code;
  });
  countryNameMap.value = map;
});
const projectContext = useProjectContextStore();

const activeProject = computed(() => projectContext.activeProject);
const sheets = ref<ProjectHolidaySheetItem[]>([]);
const activeSheetId = ref<number | null>(null);
const items = ref<HolidayItemRecord[]>([]);
const loading = ref(false);

const activeSheet = computed(() => sheets.value.find(s => s.id === activeSheetId.value) || null);

const sheetOptions = computed<SelectOption[]>(() =>
  sheets.value.map(s => ({
    label: `${s.year} 年（${s.itemCount} 条 · 创建时国家 ${s.createdCountryCode}）`,
    value: s.id
  }))
);

async function loadSheets() {
  const pid = activeProject.value?.projectId;
  if (!pid) {
    sheets.value = [];
    activeSheetId.value = null;
    items.value = [];
    return;
  }
  loading.value = true;
  try {
    const { list } = await fetchGetProjectHolidaySheets(pid);
    sheets.value = list;
    if (list.length > 0) {
      const stillExists = list.some(s => s.id === activeSheetId.value);
      if (!stillExists) {
        activeSheetId.value = list[0].id;
      }
      await loadItems();
    } else {
      activeSheetId.value = null;
      items.value = [];
    }
  } finally {
    loading.value = false;
  }
}

async function loadItems() {
  if (!activeSheetId.value) {
    items.value = [];
    return;
  }
  loading.value = true;
  try {
    const { data } = await fetchGetProjectHolidayItems(activeSheetId.value);
    items.value = data;
  } finally {
    loading.value = false;
  }
}

watch(
  () => activeProject.value?.projectId,
  () => {
    activeSheetId.value = null;
    loadSheets();
  },
  { immediate: true }
);

watch(activeSheetId, () => {
  loadItems();
});

// Create Sheet Modal
const createVisible = ref(false);
const createYear = ref<number>(new Date().getFullYear());
const createRemark = ref('');
const createLoading = ref(false);

async function handleCreateSheet() {
  const pid = activeProject.value?.projectId;
  if (!pid) return;
  createLoading.value = true;
  try {
    const { data, error } = await fetchCreateProjectHolidaySheet({
      projectId: pid,
      year: createYear.value,
      remark: createRemark.value.trim()
    });
    if (!error && data) {
      message.success(
        data.clonedCount > 0
          ? `已创建 ${data.year} 年项目假期表，并自动复制 ${data.countryCode} 公众假期 ${data.clonedCount} 条`
          : `已创建 ${data.year} 年项目假期表（当前国家 ${data.countryCode} 无公众假期，已初始化为空表）`
      );
      createVisible.value = false;
      createRemark.value = '';
      await loadSheets();
      activeSheetId.value = data.sheetId;
    }
  } finally {
    createLoading.value = false;
  }
}

async function handleDeleteSheet() {
  if (!activeSheet.value) return;
  const { error } = await fetchDeleteProjectHolidaySheet({ sheetId: activeSheet.value.id });
  if (!error) {
    message.success(`已删除 ${activeSheet.value.year} 年项目假期表`);
    activeSheetId.value = null;
    await loadSheets();
  }
}

// Item Modal
const itemModalVisible = ref(false);
const itemModalDate = ref('');
const editingItem = ref<HolidayItemRecord | null>(null);
const itemSaving = ref(false);

function openAddDate(dateStr: string) {
  editingItem.value = null;
  itemModalDate.value = dateStr;
  itemModalVisible.value = true;
}

function openEditItem(item: HolidayItemRecord) {
  editingItem.value = item;
  itemModalDate.value = item.holidayDate;
  itemModalVisible.value = true;
}

async function handleSaveItem(payload: {
  id?: number;
  holidayDate: string;
  endDate?: string;
  name: string;
  holidayType: HolidayType;
  iconType: HolidayIconType;
  remark: string;
}) {
  if (!activeSheet.value) return;
  itemSaving.value = true;
  try {
    const { error } = await fetchSaveProjectHolidayItem({
      ...payload,
      sheetId: activeSheet.value.id
    });
    if (!error) {
      message.success('项目假期已保存（仅作用于本项目，不影响国家公众假期表）');
      itemModalVisible.value = false;
      await loadSheets();
    }
  } finally {
    itemSaving.value = false;
  }
}

async function handleDeleteItem(item: HolidayItemRecord) {
  const { error } = await fetchDeleteProjectHolidayItem({ id: item.id });
  if (!error) {
    message.success('已删除项目假期');
    itemModalVisible.value = false;
    await loadSheets();
  }
}

// Import Modal
const importVisible = ref(false);
const importLoading = ref(false);

async function handleImport(payload: { conflictPolicy: 'overwrite' | 'skip'; items: HolidayImportRow[] }) {
  if (!activeSheet.value) return;
  importLoading.value = true;
  try {
    const { data, error } = await fetchImportProjectHolidays({
      sheetId: activeSheet.value.id,
      conflictPolicy: payload.conflictPolicy,
      items: payload.items
    });
    if (!error && data) {
      message.success(`导入完成：新增 ${data.added}，更新 ${data.updated}，跳过 ${data.skipped}`);
      if (data.errors?.length) {
        message.warning(`有 ${data.errors.length} 条记录未导入（首条：${data.errors[0]}）`);
      }
      importVisible.value = false;
      await loadSheets();
    }
  } finally {
    importLoading.value = false;
  }
}
</script>

<template>
  <NCard title="项目假期表" :bordered="false" class="h-full card-wrapper">
    <template #header-extra>
      <NSpace>
        <NButton size="small" type="primary" :disabled="!activeProject" @click="createVisible = true">
          + 新建项目假期表
        </NButton>
        <NButton v-if="activeSheet" size="small" secondary @click="importVisible = true">Excel 批量导入</NButton>
        <NButton v-if="activeSheet" size="small" type="primary" ghost @click="openAddDate(`${activeSheet.year}-01-01`)">
          + 新增项目假期
        </NButton>
        <NPopconfirm v-if="activeSheet" @positive-click="handleDeleteSheet">
          <template #trigger>
            <NButton size="small" type="error" quaternary>删除本年度假期表</NButton>
          </template>
          确认删除 {{ activeProject?.projectId }} {{ activeSheet.year }} 年项目假期表及全部明细？
        </NPopconfirm>
      </NSpace>
    </template>

    <div v-if="activeProject" class="mb-14px flex-y-center flex-wrap gap-12px">
      <NTag size="medium" type="primary" :bordered="false">
        当前项目：{{ activeProject.projectId }}（{{ activeProject.projectName }}）
      </NTag>
      <NTag size="medium" type="info" :bordered="false">
        所属国家：{{ resolveCountryLabel(activeProject.countryCode) }}
      </NTag>
      <div v-if="sheets.length" class="flex-y-center gap-6px">
        <span class="text-13px text-#64748b">项目假期年度</span>
        <NSelect v-model:value="activeSheetId" :options="sheetOptions" size="small" class="w-260px" />
      </div>
      <NTag v-if="activeSheet?.countryChanged" size="small" type="warning" :bordered="false">
        提示：项目清单国家已变更为 {{ activeSheet.liveCountryCode }}（建表时为 {{ activeSheet.createdCountryCode }}）
      </NTag>
    </div>

    <NEmpty
      v-if="!activeProject"
      description="请先在顶部「当前项目」中选择项目，或前往「项目清单」创建项目"
      class="py-60px"
    />

    <NEmpty
      v-else-if="!activeSheet"
      :description="`项目 ${activeProject.projectId} 尚未创建项目假期表，点击右上角「+ 新建项目假期表」即可按当前国家自动初始化`"
      class="py-60px"
    >
      <template #extra>
        <NButton type="primary" size="small" @click="createVisible = true">+ 新建项目假期表</NButton>
      </template>
    </NEmpty>

    <HolidayCalendarBoard
      v-else
      :year="activeSheet.year"
      :items="items"
      :loading="loading"
      show-source-column
      @add-date="openAddDate"
      @edit-item="openEditItem"
      @delete-item="handleDeleteItem"
    />

    <NModal v-model:show="createVisible" preset="card" title="新建项目假期表" class="w-460px">
      <NForm label-placement="left" label-width="92">
        <NFormItem label="所属项目">
          <NInput :value="`${activeProject?.projectId || ''}（${activeProject?.projectName || ''}）`" disabled />
        </NFormItem>
        <NFormItem label="所属国家">
          <NInput :value="resolveCountryLabel(activeProject?.countryCode)" disabled />
        </NFormItem>
        <NFormItem label="目标年度" required>
          <NInputNumber v-model:value="createYear" :min="2000" :max="2099" class="w-full" />
        </NFormItem>
        <NFormItem label="备注">
          <NInput v-model:value="createRemark" placeholder="可选说明" />
        </NFormItem>
      </NForm>
      <NAlert type="info" :bordered="false" class="mt-6px">
        创建后将自动复制
        <strong>{{ resolveCountryLabel(activeProject?.countryCode) }} {{ createYear }} 年</strong>
        公众假期作为独立副本；若该国家该年度暂无数据，将创建空表供后续维护。
      </NAlert>
      <template #footer>
        <div class="flex justify-end gap-8px">
          <NButton @click="createVisible = false">取消</NButton>
          <NButton type="primary" :loading="createLoading" @click="handleCreateSheet">创建并初始化</NButton>
        </div>
      </template>
    </NModal>

    <HolidayItemModal
      v-model:show="itemModalVisible"
      :initial-date="itemModalDate"
      :editing-item="editingItem"
      :saving="itemSaving"
      @submit="handleSaveItem"
      @delete="handleDeleteItem"
    />

    <HolidayImportModal
      v-if="activeSheet"
      v-model:show="importVisible"
      :year="activeSheet.year"
      :title="`Excel 批量导入（${activeProject?.projectId} · ${activeSheet.year}年）`"
      :importing="importLoading"
      @import="handleImport"
    />
  </NCard>
</template>
