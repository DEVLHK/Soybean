<script setup lang="ts">
import { ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { DataTableColumns, UploadFileInfo } from 'naive-ui';
import * as XLSX from 'xlsx';
import type { HolidayIconType, HolidayImportRow, HolidayType } from '@/service/api/country-holiday';

defineOptions({ name: 'HolidayImportModal' });

const props = defineProps<{
  show: boolean;
  year: number;
  title?: string;
  importing?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (e: 'import', payload: { conflictPolicy: 'overwrite' | 'skip'; items: HolidayImportRow[] }): void;
}>();

const message = useMessage();
const conflictPolicy = ref<'overwrite' | 'skip'>('overwrite');
const parsedRows = ref<HolidayImportRow[]>([]);

const previewColumns: DataTableColumns<HolidayImportRow> = [
  { title: '日期', key: 'holidayDate', width: 115 },
  { title: '名称', key: 'name', width: 150 },
  { title: '类型', key: 'holidayType', width: 90 },
  { title: '角标', key: 'iconType', width: 80 },
  { title: '备注', key: 'remark', ellipsis: { tooltip: true } }
];

function downloadTemplate() {
  const sample = [
    {
      holiday_date: `${props.year}-01-01`,
      name: '元旦 / New Year',
      holiday_type: 'legal',
      icon_type: 'rest',
      remark: '示例行'
    },
    {
      holiday_date: `${props.year}-05-01`,
      name: '劳动节 / May Day',
      holiday_type: 'legal',
      icon_type: 'rest',
      remark: ''
    }
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'holidays');
  XLSX.writeFile(wb, `holiday-template-${props.year}.xlsx`);
}

function normalizeDate(val: unknown): string {
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${parsed.y}-${m}-${d}`;
    }
  }
  const s = String(val ?? '')
    .trim()
    .replaceAll('/', '-');
  return s.slice(0, 10);
}

async function handleFileChange(options: { file: UploadFileInfo }) {
  const raw = options.file.file;
  if (!raw) return;
  try {
    const buf = await raw.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], { defval: '' });
    const out: HolidayImportRow[] = [];
    for (const row of json) {
      const holidayDate = normalizeDate(row.holiday_date || row.date || row['日期'] || row.holidayDate);
      const name = String(row.name || row['假期名称'] || row['名称'] || '').trim();
      if (!holidayDate || !name) continue;
      const holidayType = (String(row.holiday_type || row.holidayType || row['类型'] || 'legal').trim() ||
        'legal') as HolidayType;
      const iconType = (String(row.icon_type || row.iconType || row['角标'] || '').trim() ||
        (holidayType === 'makeup'
          ? 'work'
          : holidayType === 'festival'
            ? 'festival'
            : holidayType === 'custom'
              ? 'custom'
              : 'rest')) as HolidayIconType;
      const remark = String(row.remark || row['备注'] || '').trim();
      out.push({ holidayDate, name, holidayType, iconType, remark });
    }
    parsedRows.value = out;
    if (!out.length) {
      message.warning('未解析到有效假期记录，请使用标准模板');
    } else {
      message.success(`已解析 ${out.length} 条记录`);
    }
  } catch {
    message.error('文件解析失败，请确认上传 .xlsx / .csv 文件');
  }
}

function submitImport() {
  if (!parsedRows.value.length) {
    message.warning('请先上传并解析 Excel 文件');
    return;
  }
  emit('import', { conflictPolicy: conflictPolicy.value, items: parsedRows.value });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="title || 'Excel 批量导入假期'"
    class="w-640px"
    @update:show="v => emit('update:show', v)"
  >
    <div class="flex-col gap-12px">
      <div class="flex-y-center justify-between">
        <span class="text-12px text-#64748b">
          支持 .xlsx / .xls / .csv，列头：holiday_date / name / holiday_type / icon_type / remark
        </span>
        <NButton size="small" secondary @click="downloadTemplate">下载 Excel 模板</NButton>
      </div>

      <NUpload accept=".xlsx,.xls,.csv" :max="1" :default-upload="false" @change="handleFileChange">
        <NButton size="small" type="primary" ghost>选择 Excel / CSV 文件</NButton>
      </NUpload>

      <div class="flex-y-center gap-12px">
        <span class="text-13px">冲突策略：</span>
        <NRadioGroup v-model:value="conflictPolicy" size="small">
          <NRadio value="overwrite">覆盖同日期已有记录</NRadio>
          <NRadio value="skip">跳过同日期已有记录</NRadio>
        </NRadioGroup>
      </div>

      <NDataTable
        v-if="parsedRows.length"
        :columns="previewColumns"
        :data="parsedRows"
        :max-height="240"
        size="small"
      />
    </div>

    <template #footer>
      <div class="flex justify-end gap-8px">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="importing" :disabled="!parsedRows.length" @click="submitImport">
          导入 {{ parsedRows.length }} 条记录
        </NButton>
      </div>
    </template>
  </NModal>
</template>
