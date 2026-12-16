/**
 * 网格选区的纯函数：单元格坐标 r（成员行下标）、c（项目列下标），选区为矩形。
 */

export interface GridCell {
  r: number;
  c: number;
}

export interface GridRect {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

/** 由锚点与焦点归一化出矩形（单格 = 四值相同） */
export function normalizeRect(anchor: GridCell, focus: GridCell): GridRect {
  return {
    r1: Math.min(anchor.r, focus.r),
    c1: Math.min(anchor.c, focus.c),
    r2: Math.max(anchor.r, focus.r),
    c2: Math.max(anchor.c, focus.c)
  };
}

export function rectCells(rect: GridRect): GridCell[] {
  const cells: GridCell[] = [];
  for (let r = rect.r1; r <= rect.r2; r += 1) {
    for (let c = rect.c1; c <= rect.c2; c += 1) {
      cells.push({ r, c });
    }
  }
  return cells;
}

export function inRect(rect: GridRect, cell: GridCell): boolean {
  return cell.r >= rect.r1 && cell.r <= rect.r2 && cell.c >= rect.c1 && cell.c <= rect.c2;
}

/** 焦点移动（越界钳制在网格范围内） */
export function moveFocus(focus: GridCell, dr: number, dc: number, rowCount: number, colCount: number): GridCell {
  return {
    r: Math.min(Math.max(focus.r + dr, 0), rowCount - 1),
    c: Math.min(Math.max(focus.c + dc, 0), colCount - 1)
  };
}

/** 选区第一行（向下填充用） */
export function rectFirstRowCells(rect: GridRect): GridCell[] {
  const cells: GridCell[] = [];
  for (let c = rect.c1; c <= rect.c2; c += 1) {
    cells.push({ r: rect.r1, c });
  }
  return cells;
}
