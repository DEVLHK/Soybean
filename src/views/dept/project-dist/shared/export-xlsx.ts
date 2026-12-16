/**
 * 人员项目分布 Excel 导出（ExcelJS，动态加载）。
 * 版式：两行表头（第 1–2 行；成员/团队/总工作量安排/当前参与项目数纵向合并，「项目投入分布」横跨项目列）、
 * 比例以小数写入（0.5）格式 0.00%、总工作量与参与数公式、Excel 条件格式规则
 * （总工作量 < 1 浅黄、当前参与项目数 > 3 浅红、项目列有值浅绿）。导出已保存值。
 */
import dayjs from 'dayjs';
import { $t } from '@/locales';

interface ExportInput {
  employees: Api.DeptProjectDist.MatrixEmployee[];
  projects: Api.DeptProjectDist.MatrixProject[];
  /** 已保存值（键 employeeId|deptProjectId → 基点；缺省 0） */
  savedMap: Record<string, number>;
  today: string;
}

function savedBpOf(input: ExportInput, employeeId: number, deptProjectId: number): number {
  return input.savedMap[`${employeeId}|${deptProjectId}`] ?? 0;
}

export async function exportProjectDistXlsx(input: ExportInput) {
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'OMS';

  const ws = workbook.addWorksheet($t('page.deptProjectDist.sheetName'), {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 2 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  const fixedCols = 4;
  const projectCols = input.projects.length;
  const totalCols = fixedCols + projectCols;

  // 列宽
  ws.columns = [
    { width: 14 },
    { width: 18 },
    { width: 14 },
    { width: 14 },
    ...input.projects.map(() => ({ width: 11 }))
  ];

  // ---------- 两行表头（第 1–2 行） ----------
  const HEADER_FILL = (argb: string): import('exceljs').Fill => ({
    type: 'pattern' as const,
    pattern: 'solid' as const,
    fgColor: { argb }
  });
  const headerFill = HEADER_FILL('FFEDF1F7');
  const groupFill = HEADER_FILL('FFDDE6F5');

  const fixedHeads = [
    $t('page.deptProjectDist.member'),
    $t('page.deptProjectDist.team'),
    $t('page.deptProjectDist.totalWorkload'),
    $t('page.deptProjectDist.projectCount')
  ];
  fixedHeads.forEach((head, i) => {
    ws.mergeCells(1, i + 1, 2, i + 1);
    const cell = ws.getCell(1, i + 1);
    cell.value = head;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = headerFill;
    cell.font = { name: 'Microsoft YaHei', size: 9, bold: true };
  });

  ws.mergeCells(1, fixedCols + 1, 1, totalCols);
  const groupCell = ws.getCell(1, fixedCols + 1);
  groupCell.value = $t('page.deptProjectDist.projectDist');
  groupCell.alignment = { horizontal: 'center', vertical: 'middle' };
  groupCell.fill = groupFill;
  groupCell.font = { name: 'Microsoft YaHei', size: 9, bold: true };

  input.projects.forEach((proj, i) => {
    const cell = ws.getCell(2, fixedCols + i + 1);
    cell.value = proj.projectName;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = headerFill;
    cell.font = { name: 'Microsoft YaHei', size: 9, bold: true };
  });

  ws.getRow(1).height = 22;
  ws.getRow(2).height = 26;

  // 比例列格式
  for (let i = 0; i < projectCols; i += 1) {
    ws.getColumn(fixedCols + i + 1).numFmt = '0.00%';
  }

  const baseStyle = (cell: import('exceljs').Cell) => {
    cell.font = { name: 'Microsoft YaHei', size: 9 };
    cell.alignment = { vertical: 'middle', wrapText: false };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD0D5DD' } },
      left: { style: 'thin', color: { argb: 'FFD0D5DD' } },
      bottom: { style: 'thin', color: { argb: 'FFD0D5DD' } },
      right: { style: 'thin', color: { argb: 'FFD0D5DD' } }
    };
  };

  // ---------- 数据行（从第 3 行） ----------
  let r = 3;
  const dataFirst = r;
  for (const emp of input.employees) {
    const row = ws.getRow(r);
    row.getCell(1).value = emp.empName;
    row.getCell(2).value = emp.deptName;
    const colStartLetter = colLetter(fixedCols + 1);
    const colEndLetter = colLetter(fixedCols + projectCols);
    row.getCell(3).value = { formula: `SUM(${colStartLetter}${r}:${colEndLetter}${r})` };
    row.getCell(3).numFmt = '0.00%';
    row.getCell(4).value = {
      formula: `COUNTIF(${colStartLetter}${r}:${colEndLetter}${r},">0")`
    };

    input.projects.forEach((proj, i) => {
      const bp = savedBpOf(input, emp.employeeId, proj.id);
      const cell = row.getCell(fixedCols + i + 1);
      cell.value = bp > 0 ? Number((bp / 100).toFixed(4)) : null;
      cell.numFmt = '0.00%';
      baseStyle(cell);
    });

    for (let i = 1; i <= fixedCols; i += 1) {
      baseStyle(row.getCell(i));
    }
    r += 1;
  }
  const dataLast = r - 1;

  // ---------- Excel 条件格式规则（不写死底色） ----------
  if (dataLast >= dataFirst) {
    const yellowFill = HEADER_FILL('FFFFF2CC');
    const redFill = HEADER_FILL('FFFBD5D5');
    const greenFill = HEADER_FILL('FFE2F0D9');

    // 总工作量安排 < 1 → 浅黄
    ws.addConditionalFormatting({
      ref: `C${dataFirst}:C${dataLast}`,
      rules: [
        {
          priority: 1,
          type: 'cellIs',
          operator: 'lessThan',
          formulae: ['1'],
          style: { fill: yellowFill }
        }
      ]
    });
    // 当前参与项目数 > 3 → 浅红
    ws.addConditionalFormatting({
      ref: `D${dataFirst}:D${dataLast}`,
      rules: [
        {
          priority: 2,
          type: 'cellIs',
          operator: 'greaterThan',
          formulae: ['3'],
          style: { fill: redFill }
        }
      ]
    });
    // 项目列有值 → 浅绿
    if (projectCols > 0) {
      ws.addConditionalFormatting({
        ref: `${colLetter(fixedCols + 1)}${dataFirst}:${colLetter(fixedCols + projectCols)}${dataLast}`,
        rules: [
          {
            priority: 3,
            type: 'expression',
            formulae: [`LEN(${colLetter(fixedCols + 1)}${dataFirst})>0`],
            style: { fill: greenFill }
          } as import('exceljs').ExpressionRuleType
        ]
      });
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `人员项目分布_${dayjs(input.today).format('YYYYMMDD')}.xlsx`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function colLetter(index: number): string {
  // 1 → A
  let n = index;
  let letter = '';
  while (n > 0) {
    const mod = (n - 1) % 26;
    letter = String.fromCharCode(65 + mod) + letter;
    n = Math.floor((n - mod) / 26);
  }
  return letter;
}
