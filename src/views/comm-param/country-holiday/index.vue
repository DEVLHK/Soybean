<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { fetchGetCommonCodeOptions } from '@/service/api/common-code';
import {
  fetchAddCountryHolidayYear,
  fetchDeleteCountryHolidayItem,
  fetchGetCountryHolidayList,
  fetchGetCountryHolidayYears,
  fetchGetHolidayCountries,
  fetchImportCountryHolidays,
  fetchSaveCountryHolidayItem,
  fetchSyncChinaHoliday
} from '@/service/api/country-holiday';
import type {
  CountryHolidayYearItem,
  CountryOption,
  HolidayIconType,
  HolidayImportRow,
  HolidayItemRecord,
  HolidayType
} from '@/service/api/country-holiday';
import HolidayCalendarBoard from '@/views/project-manage/holiday-shared/holiday-calendar-board.vue';
import HolidayImportModal from '@/views/project-manage/holiday-shared/holiday-import-modal.vue';
import HolidayItemModal from '@/views/project-manage/holiday-shared/holiday-item-modal.vue';

defineOptions({ name: 'CommParamCountryHoliday' });

const message = useMessage();

const countries = ref<CountryOption[]>([]);
const countryCode = ref<string>('CN');
const years = ref<CountryHolidayYearItem[]>([]);
const selectedYear = ref<number>(new Date().getFullYear());
const items = ref<HolidayItemRecord[]>([]);
const loading = ref(false);

const countryOptions = computed<SelectOption[]>(() =>
  countries.value.map(c => ({ label: `${c.flag ? `${c.flag} ` : ''}${c.name} (${c.code})`, value: c.code }))
);

const yearOptions = computed<SelectOption[]>(() =>
  years.value.map(y => ({ label: `${y.year} 年（${y.count} 条）`, value: y.year }))
);

async function loadCountries() {
  const { data: codeData } = await fetchGetCommonCodeOptions('COUNTRY_CODE');
  if (codeData.length > 0) {
    countries.value = codeData.map(item => ({
      code: item.code,
      name: item.cnDescription || item.enDescription || item.code,
      flag: ''
    }));
    return;
  }
  const { data } = await fetchGetHolidayCountries();
  countries.value = data;
}

async function loadYears() {
  const { data } = await fetchGetCountryHolidayYears(countryCode.value);
  years.value = data;
  if (data.length > 0 && !data.some(y => y.year === selectedYear.value)) {
    selectedYear.value = data[0].year;
  }
}

async function loadList() {
  if (!countryCode.value || !selectedYear.value) {
    items.value = [];
    return;
  }
  loading.value = true;
  try {
    const { data } = await fetchGetCountryHolidayList(countryCode.value, selectedYear.value);
    items.value = data;
  } finally {
    loading.value = false;
  }
}

watch(countryCode, async () => {
  await loadYears();
  await loadList();
});

watch(selectedYear, () => {
  loadList();
});

// Add Year Modal
const addYearVisible = ref(false);
const newYear = ref<number>(new Date().getFullYear() + 1);
const addYearLoading = ref(false);

async function handleAddYear() {
  addYearLoading.value = true;
  try {
    const { error } = await fetchAddCountryHolidayYear({
      countryCode: countryCode.value,
      year: newYear.value
    });
    if (!error) {
      message.success(`已创建 ${countryCode.value} ${newYear.value} 年度`);
      addYearVisible.value = false;
      await loadYears();
      selectedYear.value = newYear.value;
      await loadList();
    }
  } finally {
    addYearLoading.value = false;
  }
}

// Sync China Modal
const syncVisible = ref(false);
const syncPolicy = ref<'overwrite' | 'skip'>('overwrite');
const syncLoading = ref(false);

async function handleSyncChina() {
  syncLoading.value = true;
  try {
    const { data, error } = await fetchSyncChinaHoliday({
      countryCode: 'CN',
      year: selectedYear.value,
      conflictPolicy: syncPolicy.value
    });
    if (!error && data) {
      message.success(
        `同步成功（源：${data.provider}）：新增 ${data.added}，更新 ${data.updated}，跳过 ${data.skipped}`
      );
      syncVisible.value = false;
      await loadYears();
      await loadList();
    }
  } finally {
    syncLoading.value = false;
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
  itemSaving.value = true;
  try {
    const { error } = await fetchSaveCountryHolidayItem({
      ...payload,
      countryCode: countryCode.value,
      year: selectedYear.value
    });
    if (!error) {
      message.success('假期已保存');
      itemModalVisible.value = false;
      await loadYears();
      await loadList();
    }
  } finally {
    itemSaving.value = false;
  }
}

async function handleDeleteItem(item: HolidayItemRecord) {
  const { error } = await fetchDeleteCountryHolidayItem({ id: item.id });
  if (!error) {
    message.success('已删除');
    itemModalVisible.value = false;
    await loadYears();
    await loadList();
  }
}

// Import Modal
const importVisible = ref(false);
const importLoading = ref(false);

async function handleImport(payload: { conflictPolicy: 'overwrite' | 'skip'; items: HolidayImportRow[] }) {
  importLoading.value = true;
  try {
    const { data, error } = await fetchImportCountryHolidays({
      countryCode: countryCode.value,
      year: selectedYear.value,
      conflictPolicy: payload.conflictPolicy,
      items: payload.items
    });
    if (!error && data) {
      message.success(`导入完成：新增 ${data.added}，更新 ${data.updated}，跳过 ${data.skipped}`);
      if (data.errors?.length) {
        message.warning(`有 ${data.errors.length} 条记录未导入（首条：${data.errors[0]}）`);
      }
      importVisible.value = false;
      await loadYears();
      await loadList();
    }
  } finally {
    importLoading.value = false;
  }
}

onMounted(async () => {
  await loadCountries();
  await loadYears();
  await loadList();
});
</script>

<template>
  <NCard title="国家公众假期表" :bordered="false" class="h-full card-wrapper">
    <template #header-extra>
      <NSpace>
        <NButton size="small" secondary @click="addYearVisible = true">+ 新建年度</NButton>
        <NButton v-if="countryCode === 'CN'" size="small" type="info" secondary @click="syncVisible = true">
          同步中国法定假期
        </NButton>
        <NButton size="small" secondary @click="importVisible = true">Excel 批量导入</NButton>
        <NButton size="small" type="primary" @click="openAddDate(`${selectedYear}-01-01`)">+ 新增假期</NButton>
      </NSpace>
    </template>

    <div class="mb-14px flex-y-center flex-wrap gap-12px">
      <div class="flex-y-center gap-6px">
        <span class="text-13px text-#64748b">国家/地区</span>
        <NSelect v-model:value="countryCode" :options="countryOptions" size="small" class="w-200px" />
      </div>
      <div class="flex-y-center gap-6px">
        <span class="text-13px text-#64748b">年度</span>
        <NSelect
          v-if="yearOptions.length"
          v-model:value="selectedYear"
          :options="yearOptions"
          size="small"
          class="w-180px"
        />
        <NInputNumber v-else v-model:value="selectedYear" :min="2000" :max="2099" size="small" class="w-120px" />
      </div>
      <NTag size="small" :bordered="false" type="default">
        共 {{ items.length }} 条公众假期记录 · 新建项目假期表时将自动复制此国家对应年度数据
      </NTag>
    </div>

    <HolidayCalendarBoard
      :year="selectedYear"
      :items="items"
      :loading="loading"
      @add-date="openAddDate"
      @edit-item="openEditItem"
      @delete-item="handleDeleteItem"
    />

    <NModal v-model:show="addYearVisible" preset="card" title="新建年度" class="w-400px">
      <NForm label-placement="left" label-width="88">
        <NFormItem label="国家">
          <NInput :value="countryCode" disabled />
        </NFormItem>
        <NFormItem label="年度" required>
          <NInputNumber v-model:value="newYear" :min="2000" :max="2099" class="w-full" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-8px">
          <NButton @click="addYearVisible = false">取消</NButton>
          <NButton type="primary" :loading="addYearLoading" @click="handleAddYear">创建</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="syncVisible" preset="card" title="同步中国法定假期" class="w-460px">
      <div class="flex-col gap-12px">
        <NAlert type="info" :bordered="false">
          将从公开中国国务院放假安排源拉取
          <strong>{{ selectedYear }} 年</strong>
          法定节假日与调休补班数据。
        </NAlert>
        <div class="flex-y-center gap-12px">
          <span class="text-13px">冲突策略：</span>
          <NRadioGroup v-model:value="syncPolicy" size="small">
            <NRadio value="overwrite">覆盖同日期已有记录</NRadio>
            <NRadio value="skip">跳过同日期已有记录</NRadio>
          </NRadioGroup>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-8px">
          <NButton @click="syncVisible = false">取消</NButton>
          <NButton type="primary" :loading="syncLoading" @click="handleSyncChina">立即同步</NButton>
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
      v-model:show="importVisible"
      :year="selectedYear"
      :title="`Excel 批量导入（${countryCode} · ${selectedYear}年）`"
      :importing="importLoading"
      @import="handleImport"
    />
  </NCard>
</template>
