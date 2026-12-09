/**
 * Excel 导出（ExcelJS，动态加载）：任务清单 / 甘特图 / 基线对比 三张工作表。
 * 版式与坑位对照 DESIGN.md 第 8 节：空单元格也赋样式、冻结窗格、A4 横向、真日期数字、autoFilter。
 */
import dayjs from 'dayjs';
import type { ManipulateType, OpUnitType } from 'dayjs';
import { $t } from '@/locales';
import {
  EXCEL_HEADER_BG,
  EXCEL_MILESTONE_ROW_BG,
  EXCEL_MS_FILL,
  EXCEL_STATUS_FILL,
  EXCEL_TITLE_BG,
  OVERDUE_COLORS,
  STATUS_COLORS,
  TODAY_COLUMN_BG,
  TODAY_HEADER_BG
} from './constants';
import type { ZoomLevel } from './constants';
import { compareTaskSchedule } from './rules';

type Task = Api.ProjectPlan.Task;
type Milestone = Api.ProjectPlan.Milestone;
type TaskStatus = Api.ProjectPlan.TaskStatus;
type MilestoneStatus = Api.ProjectPlan.MilestoneStatus;
type Compare = Api.ProjectPlan.BaselineCompare;

export interface MilestoneSummaryLite {
  estHours: number;
  actualHours: number;
  variance: number;
  weightedProgress: number;
}

export interface ExportInput {
  projectName: string;
  planName: string;
  zoom: ZoomLevel;
  /** 筛选显示文案，如「全部 / 张三」 */
  filterText: string;
  milestones: Milestone[];
  tasks: Task[];
  summaryOf: (milestoneId: number) => MilestoneSummaryLite;
  compare: Compare | null;
  today: string;
  statusText: (s: TaskStatus) => string;
  msStatusText: (s: MilestoneStatus) => string;
  /** 里程碑超期 */
  msOverdue: (m: Milestone) => boolean;
  taskOverdue: (t: Task) => boolean;
}

export interface ExportResult {
  ok: boolean;
  /** 甘特表列数（含左三列） */
  ganttColumns: number;
}

interface Bucket {
  label: string;
  start: string;
  end: string;
}

function safeName(text: string): string {
  return text.replace(/[/\\:*?"<>|]/g, '');
}

function bucketRange(zoom: ZoomLevel, minDate: string, maxDate: string): Bucket[] {
  const out: Bucket[] = [];
  let cursor = dayjs(minDate).startOf('day');
  const end = dayjs(maxDate).endOf('day');
  const stepUnit = (
    zoom === 'day'
      ? 'day'
      : zoom === 'week'
        ? 'week'
        : zoom === 'month'
          ? 'month'
          : zoom === 'quarter'
            ? 'quarter'
            : 'year'
  ) as OpUnitType;
  const addUnit = stepUnit as ManipulateType;
  const unitStart = (d: dayjs.Dayjs) => d.startOf(stepUnit as OpUnitType);
  let cur = unitStart(cursor);
  while (cur.isBefore(end) || cur.isSame(unitStart(end))) {
    const bucketEnd = unitStart(cur.add(1, addUnit)).subtract(1, 'day');
    let label: string;
    if (zoom === 'day') label = cur.format('MM-DD');
    else if (zoom === 'week') label = `${cur.format('MM-DD')}`;
    else if (zoom === 'month') label = cur.format('YYYY-MM');
    else if (zoom === 'quarter') label = `${cur.year()}Q${Math.floor(cur.month() / 3) + 1}`;
    else label = String(cur.year());
    out.push({ label, start: cur.format('YYYY-MM-DD'), end: bucketEnd.format('YYYY-MM-DD') });
    cur = unitStart(cur.add(1, addUnit));
  }
  void cursor;
  return out;
}

/** 日期 → 列序号（在 buckets 内） */
function bucketIndexOf(buckets: Bucket[], date: string): number {
  for (let i = 0; i < buckets.length; i += 1) {
    if (date >= buckets[i].start && date <= buckets[i].end) return i;
  }
  return -1;
}

const HEADER_FILL = (excel: typeof import('exceljs'), color: string) => ({
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: `FF${color.slice(1)}` }
});

function baseStyle(cell: import('exceljs').Cell, border = true) {
  if (border) {
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD0D0D0' } },
      left: { style: 'thin', color: { argb: 'FFD0D0D0' } },
      bottom: { style: 'thin', color: { argb: 'FFD0D0D0' } },
      right: { style: 'thin', color: { argb: 'FFD0D0D0' } }
    };
  }
  cell.font = { name: 'Microsoft YaHei', size: 9 };
  cell.alignment = { vertical: 'middle', horizontal: 'center' };
}

function styleRange(ws: import('exceljs').Worksheet, row: number, from: number, to: number, border = true) {
  // 空单元格也必须赋样式（DESIGN 8.3 首坑）
  for (let c = from; c <= to; c += 1) {
    baseStyle(ws.getCell(row, c), border);
  }
}

export async function exportPlanXlsx(input: ExportInput): Promise<ExportResult> {
  const excel = await import('exceljs');
  const wb = new excel.Workbook();
  wb.creator = 'SoybeanAdmin';

  const dateFmt = 'yyyy-mm-dd';
  const titleParts = [
    '项目主计划',
    `${input.projectName} / ${input.planName}`,
    `${$t0('page.projectManage.projectPlan.export.date')}${dayjs().format('YYYY-MM-DD')}`,
    `${$t0('page.projectManage.projectPlan.export.filterLabel')}${input.filterText}`
  ];

  function fillTitle(ws: import('exceljs').Worksheet, colCount: number, extra: string) {
    const cell = ws.getCell(1, 1);
    cell.value = `${titleParts.join(' · ')}${extra}`;
    ws.mergeCells(1, 1, 1, colCount);
    cell.font = { name: 'Microsoft YaHei', size: 10, color: { argb: 'FFFFFFFF' }, bold: true };
    cell.fill = HEADER_FILL(excel, EXCEL_TITLE_BG);
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(1).height = 24;
    baseStyleRowTitle(ws, colCount);
  }

  function baseStyleRowTitle(ws: import('exceljs').Worksheet, colCount: number) {
    for (let c = 1; c <= colCount; c += 1) {
      const cc = ws.getCell(1, c);
      cc.fill = HEADER_FILL(excel, EXCEL_TITLE_BG);
    }
  }

  function fillHeaderRow(ws: import('exceljs').Worksheet, labels: string[]) {
    labels.forEach((label, idx) => {
      const cell = ws.getCell(2, idx + 1);
      cell.value = label;
      cell.font = { name: 'Microsoft YaHei', size: 9, color: { argb: 'FFFFFFFF' }, bold: true };
      cell.fill = HEADER_FILL(excel, EXCEL_HEADER_BG);
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFBFBFBF' } },
        left: { style: 'thin', color: { argb: 'FFBFBFBF' } },
        bottom: { style: 'thin', color: { argb: 'FFBFBFBF' } },
        right: { style: 'thin', color: { argb: 'FFBFBFBF' } }
      };
    });
    ws.getRow(2).height = 20;
  }

  // ==================== 表 1：任务清单 ====================
  {
    const ws = wb.addWorksheet($t0('page.projectManage.projectPlan.sheet.tasks'));
    const headers = [
      $t0('page.projectManage.projectPlan.table.milestone'),
      $t0('page.projectManage.projectPlan.table.item'),
      $t0('page.projectManage.projectPlan.table.owner'),
      $t0('page.projectManage.projectPlan.table.start'),
      $t0('page.projectManage.projectPlan.table.end'),
      $t0('page.projectManage.projectPlan.sheet.days'),
      $t0('page.projectManage.projectPlan.metric.est'),
      $t0('page.projectManage.projectPlan.metric.actual'),
      $t0('page.projectManage.projectPlan.metric.variance'),
      $t0('page.projectManage.projectPlan.sheet.progress'),
      $t0('page.projectManage.projectPlan.table.status'),
      $t0('page.projectManage.projectPlan.table.priority'),
      $t0('page.projectManage.projectPlan.table.preds'),
      $t0('page.projectManage.projectPlan.table.overdue')
    ];
    fillTitle(ws, headers.length, '');
    fillHeaderRow(ws, headers);
    ws.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: headers.length } };

    let r = 3;
    for (const ms of input.milestones) {
      // 与计划表一致：组内按开始时间 → 结束时间 → 任务编号排序
      const list = input.tasks.filter(t => t.milestoneId === ms.milestoneId).sort(compareTaskSchedule);
      const s = input.summaryOf(ms.milestoneId);
      // 里程碑汇总行（浅灰底加粗）
      const msStart = list.length ? list.map(t => t.startDate).sort()[0] : ms.dueDate;
      const msRowValues: (string | number | Date | null)[] = [
        `${msStatusTextOf(ms.status)}`,
        `M${String(ms.msNo).padStart(2, '0')} ${ms.name}`,
        '—',
        dateVal(msStart),
        dateVal(ms.dueDate),
        diffDays(msStart, ms.dueDate) + 1,
        round1(s.estHours),
        round1(s.actualHours),
        round1(s.variance),
        s.weightedProgress,
        msStatusTextOf(ms.status),
        '—',
        '—',
        input.msOverdue(ms) ? $t0('page.projectManage.projectPlan.overdue.yes') : ''
      ];
      msRowValues.forEach((v, i) => {
        const cell = ws.getCell(r, i + 1);
        if (v !== null && v !== '') cell.value = v;
        if (i === 3 || i === 4) cell.numFmt = dateFmt;
        baseStyle(cell);
        cell.font = { name: 'Microsoft YaHei', size: 9, bold: true };
        cell.fill = HEADER_FILL(excel, EXCEL_MILESTONE_ROW_BG);
        if (i === 8 && s.variance > 0) {
          cell.font = { name: 'Microsoft YaHei', size: 9, bold: true, color: { argb: 'FFCF1322' } };
        }
        if (i === 13 && input.msOverdue(ms)) {
          cell.font = { name: 'Microsoft YaHei', size: 9, bold: true, color: { argb: 'FFCF1322' } };
        }
      });
      r += 1;

      for (const t of list) {
        const variance = t.actualHours - t.estHours;
        const [fillBg, fillFg] = EXCEL_STATUS_FILL[t.status];
        const preds = t.predecessorIds
          .map(id => input.tasks.find(x => x.taskId === id))
          .filter(Boolean)
          .map(x => `T${String(x!.taskNo).padStart(2, '0')}`)
          .join('、');
        const rowValues: (string | number | Date | null)[] = [
          '',
          `T${String(t.taskNo).padStart(2, '0')} ${t.name}`,
          t.ownerName || t.ownerAccount,
          dateVal(t.startDate),
          dateVal(t.endDate),
          diffDays(t.startDate, t.endDate) + 1,
          round1(t.estHours),
          round1(t.actualHours),
          round1(variance),
          t.progress,
          input.statusText(t.status),
          `P${t.priority}`,
          preds || '—',
          input.taskOverdue(t) ? $t0('page.projectManage.projectPlan.overdue.yes') : ''
        ];
        rowValues.forEach((v, i) => {
          const cell = ws.getCell(r, i + 1);
          if (v !== null && v !== '') cell.value = v;
          if (i === 3 || i === 4) cell.numFmt = dateFmt;
          baseStyle(cell);
          if (i === 8 && variance > 0) {
            cell.font = { name: 'Microsoft YaHei', size: 9, bold: true, color: { argb: 'FFCF1322' } };
          }
          if (i === 10) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${fillBg.slice(1)}` } };
            cell.font = { name: 'Microsoft YaHei', size: 9, color: { argb: `FF${fillFg.slice(1)}` } };
          }
          if (i === 13 && input.taskOverdue(t)) {
            cell.font = {
              name: 'Microsoft YaHei',
              size: 9,
              bold: true,
              color: { argb: `FF${OVERDUE_COLORS[1].slice(1)}` }
            };
          }
        });
        r += 1;
      }
    }
    styleRange(ws, r - 1 < 3 ? 3 : r - 1, 1, headers.length);
    ws.views = [{ state: 'frozen', xSplit: 2, ySplit: 2 }];
    ws.pageSetup = {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      printTitlesRow: '1:2'
    };
    ws.columns.forEach((col, i) => {
      col.width = [14, 26, 10, 11, 11, 7, 9, 9, 9, 9, 10, 8, 12, 8][i] ?? 10;
    });
  }

  // ==================== 表 2：甘特图 ====================
  let ganttColumns = 0;
  {
    const ws = wb.addWorksheet($t0('page.projectManage.projectPlan.sheet.gantt'));
    const allDates = [...input.tasks.flatMap(t => [t.startDate, t.endDate]), ...input.milestones.map(m => m.dueDate)];
    const minDate = allDates.length ? allDates.sort()[0] : input.today;
    const maxDate = allDates.length ? allDates.sort()[allDates.length - 1] : input.today;
    const buckets = bucketRange(input.zoom, minDate, maxDate);
    ganttColumns = buckets.length + 3;

    const headers = [
      $t0('page.projectManage.projectPlan.table.item'),
      $t0('page.projectManage.projectPlan.table.owner'),
      $t0('page.projectManage.projectPlan.table.status'),
      ...buckets.map(b => b.label)
    ];
    fillTitle(
      ws,
      headers.length,
      ` · ${$t0('page.projectManage.projectPlan.export.zoomLabel')}${zoomText(input.zoom)}`
    );
    fillHeaderRow(ws, headers);

    // 今天所在桶：表头红底白字
    const todayIdx = bucketIndexOf(buckets, input.today);
    if (todayIdx >= 0) {
      const cell = ws.getCell(2, todayIdx + 4);
      cell.fill = HEADER_FILL(excel, TODAY_HEADER_BG);
    }

    let r = 3;
    for (const ms of input.milestones) {
      // 与计划表一致：组内按开始时间 → 结束时间 → 任务编号排序
      const list = input.tasks.filter(t => t.milestoneId === ms.milestoneId).sort(compareTaskSchedule);
      // 里程碑行：行首 ◆，截止日桶橙底 ◆
      const dueIdx = bucketIndexOf(buckets, ms.dueDate);
      const cells: (string | null)[] = [`◆ ${ms.name}`, '—', msStatusTextOf(ms.status), ...buckets.map(() => null)];
      const msRow = r;
      cells.forEach((v, i) => {
        const cell = ws.getCell(r, i + 1);
        if (v !== null) cell.value = v;
        baseStyle(cell);
        cell.font = { name: 'Microsoft YaHei', size: 9, bold: true };
        cell.fill = HEADER_FILL(excel, EXCEL_MILESTONE_ROW_BG);
      });
      for (let i = 0; i < buckets.length; i += 1) {
        const cell = ws.getCell(msRow, i + 4);
        cell.fill = HEADER_FILL(excel, EXCEL_MILESTONE_ROW_BG);
        if (i === dueIdx) {
          cell.value = '◆';
          cell.fill = HEADER_FILL(excel, '#FAAD14');
          cell.font = { name: 'Microsoft YaHei', size: 9, bold: true, color: { argb: 'FF3D2A00' } };
          cell.alignment = { vertical: 'middle', horizontal: 'center' };
        }
      }
      r += 1;

      for (const t of list) {
        const [light, dark] = STATUS_COLORS[t.status];
        const overdue = input.taskOverdue(t);
        const [ovLight, ovDark] = OVERDUE_COLORS;
        const rowBg = overdue ? ovLight : light;
        const rowFg = overdue ? ovDark : dark;
        const sIdx = bucketIndexOf(buckets, t.startDate);
        const eIdx = bucketIndexOf(buckets, t.endDate);
        // 已完成分界：start + floor(duration * progress / 100)
        const duration = diffDays(t.startDate, t.endDate) + 1;
        const doneDays = Math.floor((duration * t.progress) / 100);
        const doneBefore = dayjs(t.startDate).add(doneDays, 'day').format('YYYY-MM-DD');
        const rowValues: (string | null)[] = [
          `T${String(t.taskNo).padStart(2, '0')} ${t.name}`,
          t.ownerName || t.ownerAccount,
          input.statusText(t.status),
          ...buckets.map(() => null)
        ];
        rowValues.forEach((v, i) => {
          const cell = ws.getCell(r, i + 1);
          if (v !== null) cell.value = v;
          baseStyle(cell);
        });
        // 状态单元格底色
        {
          const cell = ws.getCell(r, 3);
          const [bg, fg] = EXCEL_STATUS_FILL[t.status];
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${bg.slice(1)}` } };
          cell.font = { name: 'Microsoft YaHei', size: 9, color: { argb: `FF${fg.slice(1)}` } };
        }
        // 时间桶着色
        for (let i = 0; i < buckets.length; i += 1) {
          if (i < sIdx || i > eIdx) continue;
          const cell = ws.getCell(r, i + 4);
          const bucketStart = buckets[i].start;
          const deep = bucketStart < doneBefore;
          const isWeekend = input.zoom === 'day' && [0, 6].includes(dayjs(bucketStart).day());
          if (isWeekend && !deep) {
            cell.fill = HEADER_FILL(excel, '#EAEAEA');
          } else {
            cell.fill = HEADER_FILL(excel, deep ? rowFg : rowBg);
          }
        }
        r += 1;
      }
    }

    // 今天整列浅粉
    if (todayIdx >= 0) {
      for (let row = 3; row < r; row += 1) {
        const cell = ws.getCell(row, todayIdx + 4);
        const current = cell.fill;
        if (
          !current ||
          (current as { type?: string }).type !== 'pattern' ||
          JSON.stringify((current as { fgColor?: { argb?: string } }).fgColor ?? {}).includes('FAAD14') === false
        ) {
          if (!cell.value || typeof cell.value !== 'string' || !cell.value.includes('◆')) {
            cell.fill = HEADER_FILL(excel, TODAY_COLUMN_BG);
          }
        }
      }
    }

    ws.views = [{ state: 'frozen', xSplit: 3, ySplit: 2 }];
    const wide = buckets.length > 60;
    ws.pageSetup = {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: buckets.length > 180 ? 3 : wide ? 2 : 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      printTitlesRow: '1:2',
      printTitlesColumn: 'A:C'
    };
    ws.columns.forEach((col, i) => {
      col.width = i < 3 ? ([30, 10, 10][i] ?? 10) : 3.5;
    });
  }

  // ==================== 表 3：基线对比（仅选中基线时） ====================
  if (input.compare) {
    const ws = wb.addWorksheet($t0('page.projectManage.projectPlan.sheet.compare'));
    const headers = [
      $t0('page.projectManage.projectPlan.compare.kind'),
      $t0('page.projectManage.projectPlan.compare.code'),
      $t0('page.projectManage.projectPlan.compare.name'),
      $t0('page.projectManage.projectPlan.compare.bStart'),
      $t0('page.projectManage.projectPlan.compare.cStart'),
      $t0('page.projectManage.projectPlan.compare.dStart'),
      $t0('page.projectManage.projectPlan.compare.bEnd'),
      $t0('page.projectManage.projectPlan.compare.cEnd'),
      $t0('page.projectManage.projectPlan.compare.dEnd'),
      $t0('page.projectManage.projectPlan.compare.bEst'),
      $t0('page.projectManage.projectPlan.compare.cEst'),
      $t0('page.projectManage.projectPlan.compare.dEst'),
      $t0('page.projectManage.projectPlan.compare.actual')
    ];
    fillTitle(
      ws,
      headers.length,
      ` · ${$t0('page.projectManage.projectPlan.compare.titleSuffix')} ${input.compare.baseline.verLabel} ${input.compare.baseline.name}`
    );
    fillHeaderRow(ws, headers);

    const kindColor: Record<string, string | undefined> = {
      added: 'FF1B7A2A',
      removed: 'FFCF1322',
      changed: 'FF8A5A00'
    };

    let r = 3;
    for (const row of input.compare.rows) {
      const values: (string | number | null)[] = [
        kindTextOf(row.kind),
        row.code ?? '',
        row.name,
        row.bStart ?? null,
        row.cStart ?? null,
        row.dStartDays === null || row.dStartDays === undefined
          ? null
          : row.dStartDays === 0
            ? '0'
            : `${row.dStartDays > 0 ? '+' : ''}${row.dStartDays}d`,
        row.bEnd ?? null,
        row.cEnd ?? null,
        row.dEndDays === null || row.dEndDays === undefined
          ? null
          : row.dEndDays === 0
            ? '0'
            : `${row.dEndDays > 0 ? '+' : ''}${row.dEndDays}d`,
        row.bEst ?? null,
        row.cEst ?? null,
        row.dEst === null || row.dEst === undefined
          ? null
          : row.dEst === 0
            ? '0'
            : `${row.dEst > 0 ? '+' : ''}${round1(row.dEst)}h`,
        row.kind === 'removed' ? null : round1(row.actualHours ?? 0)
      ];
      values.forEach((v, i) => {
        const cell = ws.getCell(r, i + 1);
        if (v !== null && v !== '') cell.value = v;
        if (i === 3 || i === 4 || i === 6 || i === 7) cell.numFmt = dateFmt;
        baseStyle(cell);
        const color = kindColor[row.kind];
        if (color && i === 0) {
          cell.font = { name: 'Microsoft YaHei', size: 9, bold: true, color: { argb: color } };
        }
      });
      // 偏移列着色
      [5, 8].forEach(i => {
        const cell = ws.getCell(r, i + 1);
        const v = String(cell.value ?? '');
        if (v.startsWith('+')) cell.font = { name: 'Microsoft YaHei', size: 9, color: { argb: 'FF8A5A00' } };
      });
      {
        const cell = ws.getCell(r, 12);
        const v = String(cell.value ?? '');
        if (v.startsWith('+'))
          cell.font = { name: 'Microsoft YaHei', size: 9, bold: true, color: { argb: 'FFCF1322' } };
        if (v.startsWith('-')) cell.font = { name: 'Microsoft YaHei', size: 9, color: { argb: 'FF1B7A2A' } };
      }
      r += 1;
    }

    ws.views = [{ state: 'frozen', xSplit: 3, ySplit: 2 }];
    ws.pageSetup = {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      printTitlesRow: '1:2',
      printTitlesColumn: 'A:C'
    };
    ws.columns.forEach((col, i) => {
      col.width = [8, 8, 26, 12, 12, 9, 12, 12, 9, 10, 10, 9, 10][i] ?? 10;
    });
  }

  // ---------- 下载 ----------
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `项目主计划_${safeName(input.projectName)}_${safeName(input.planName)}_${dayjs().format('YYYY-MM-DD')}.xlsx`;
  anchor.click();
  URL.revokeObjectURL(url);

  return { ok: true, ganttColumns };
}

// ---------- helpers ----------

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function diffDays(start: string, end: string): number {
  return Math.max(0, dayjs(end).diff(dayjs(start), 'day'));
}

function dateVal(dateStr: string): Date {
  // ExcelJS 按绝对毫秒换算 Excel 序列号（Math.round）：本地零点在东八区 = UTC 前一天 16:00，会差一天。
  // 用正午 12:00 构造，任何时区 ±12h 内不跨日
  return dayjs(dateStr).startOf('day').add(12, 'hour').toDate();
}

/** i18n 在 shared 里用 $t 的封装（运行时取当前语言） */
function $t0(key: string): string {
  return $t(key as App.I18n.I18nKey);
}

function zoomText(zoom: ZoomLevel): string {
  return $t0(`page.projectManage.projectPlan.zoom.${zoom}`);
}

function msStatusTextOf(status: MilestoneStatus): string {
  return $t0(`page.projectManage.projectPlan.msStatus.${status}`);
}

function kindTextOf(kind: string): string {
  return $t0(`page.projectManage.projectPlan.compare.${kind}`);
}
