import { computed, reactive, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import { fetchProjectDistMatrix, fetchProjectDistSaveAllocations } from '@/service/api';
import type { GridCell, GridRect } from '@/views/dept/project-dist/shared/grid-selection';
import { bpToRatio, FULL_BP, isFull, sumBp, TOLERANCE_BP } from '@/views/dept/project-dist/shared/ratio';

/**
 * 人员项目分布：已保存值 + 草稿 + 撤销/重做 + 选区 + 筛选。
 * 键 `employeeId|deptProjectId`，值整数基点（缺省 = 0，即无投入）。
 */

/** 一次动作的单元格变更（撤销/重做的最小批次） */
interface CellOp {
  key: string;
  before: number;
  after: number;
}

const cellKey = (employeeId: number, deptProjectId: number) => `${employeeId}|${deptProjectId}`;

export const useDeptProjectDistStore = defineStore('dept-project-dist', () => {
  // ---------- 矩阵数据 ----------
  const employees = ref<Api.DeptProjectDist.MatrixEmployee[]>([]);
  const projects = ref<Api.DeptProjectDist.MatrixProject[]>([]);
  /** 已保存值（键 employeeId|deptProjectId → 基点；无键 = 0） */
  const savedMap = reactive<Record<string, number>>({});
  /** 草稿（同键；缺省 = 0） */
  const draftMap = reactive<Record<string, number>>({});

  const loading = ref(false);

  // ---------- 筛选（一次加载全部在职员工，deptId/keyword 均为前端过滤，避免丢草稿） ----------
  const deptId = ref<number | null>(null);
  const keyword = ref<string | null>(null);
  /** 部门树（toolbar 加载后写入，用于展开选中团队的下级） */
  const deptTree = ref<Api.DeptSkill.DeptTreeOption[]>([]);
  /** 只看合计不等于 100% 的人（按草稿判断，客户端过滤） */
  const onlyIssue = ref(false);
  /** 隐藏当前范围内无人投入的项目列 */
  const hideEmptyProjects = ref(false);
  /** 按项目过滤：选中后只看该项目列 + 对该项目有投入的人（草稿口径，与团队/成员筛选叠加） */
  const projectFilterId = ref<number | null>(null);

  /** 收集目标团队及其全部下级的部门 id */
  function collectDeptIds(nodes: Api.DeptSkill.DeptTreeOption[], target: number): number[] {
    for (const node of nodes) {
      if (node.value === target) {
        const acc: number[] = [node.value];
        const walk = (list: Api.DeptSkill.DeptTreeOption[]) => {
          for (const child of list) {
            acc.push(child.value);
            if (child.children?.length) walk(child.children);
          }
        };
        if (node.children?.length) walk(node.children);
        return acc;
      }
      if (node.children?.length) {
        const found = collectDeptIds(node.children, target);
        if (found.length) return found;
      }
    }
    return [];
  }

  // ---------- 编辑态 ----------
  const editing = ref(false);
  const undoStack = ref<CellOp[][]>([]);
  const redoStack = ref<CellOp[][]>([]);
  /** 选区锚点/焦点（项目列下标） */
  const anchor = ref<GridCell | null>(null);
  const focus = ref<GridCell | null>(null);
  /** 正在编辑的单元格 */
  const editingCell = ref<GridCell | null>(null);
  /** 拖拽填充预览区 */
  const fillPreview = ref<GridRect | null>(null);
  /** 保存拦截人员（E7402 / 前端校验） */
  const saveIssues = ref<Api.DeptProjectDist.SaveIssueEmployee[]>([]);
  /** 定位的行（滚动+描边，一次一个） */
  const locatedEmployeeId = ref<number | null>(null);

  // ---------- 读取 ----------

  function draftBp(employeeId: number, deptProjectId: number): number {
    return draftMap[cellKey(employeeId, deptProjectId)] ?? 0;
  }

  function savedBp(employeeId: number, deptProjectId: number): number {
    return savedMap[cellKey(employeeId, deptProjectId)] ?? 0;
  }

  function isCellDirty(employeeId: number, deptProjectId: number): boolean {
    const key = cellKey(employeeId, deptProjectId);
    return (draftMap[key] ?? 0) !== (savedMap[key] ?? 0);
  }

  function rowTotalBp(employeeId: number): number {
    return sumBp(projects.value.map(p => draftBp(employeeId, p.id)));
  }

  function rowProjectCount(employeeId: number): number {
    return projects.value.filter(p => draftBp(employeeId, p.id) > 0).length;
  }

  const dirtyCells = computed(() => {
    const cells: { key: string; employeeId: number; deptProjectId: number }[] = [];
    for (const emp of employees.value) {
      for (const p of projects.value) {
        if (isCellDirty(emp.employeeId, p.id)) {
          cells.push({ key: cellKey(emp.employeeId, p.id), employeeId: emp.employeeId, deptProjectId: p.id });
        }
      }
    }
    return cells;
  });

  const dirty = computed(() => dirtyCells.value.length > 0);

  /** 本次改动过的人员 id 集合 */
  const changedEmployeeIds = computed(() => new Set(dirtyCells.value.map(c => c.employeeId)));

  /** 当前筛选（团队含下级 + 成员模糊 + 开关）后显示的员工（前端过滤，草稿不丢） */
  const visibleEmployees = computed(() => {
    let rows = employees.value;
    const kw = keyword.value?.trim().toLowerCase();
    if (deptId.value) {
      const ids = new Set(collectDeptIds(deptTree.value, deptId.value));
      if (ids.size) {
        rows = rows.filter(emp => ids.has(emp.deptId));
      }
    }
    if (kw) {
      rows = rows.filter(emp => emp.empName.toLowerCase().includes(kw) || emp.empNo.toLowerCase().includes(kw));
    }
    if (onlyIssue.value) {
      rows = rows.filter(emp => !isFull(rowTotalBp(emp.employeeId)));
    }
    if (projectFilterId.value) {
      rows = rows.filter(emp => draftBp(emp.employeeId, projectFilterId.value!) > 0);
    }
    return rows;
  });

  /** 显示的项目列（按项目过滤时只显示所选项目；hideEmpty 只在未过滤时生效） */
  const visibleProjects = computed(() => {
    if (projectFilterId.value) {
      return projects.value.filter(p => p.id === projectFilterId.value);
    }
    if (!hideEmptyProjects.value) return projects.value;
    const rows = visibleEmployees.value;
    return projects.value.filter(p => rows.some(emp => draftBp(emp.employeeId, p.id) > 0));
  });

  /** 列合计（当前筛选人员，按草稿）：totalBp 列合计；participants 参与人数（投入>0） */
  const columnTotals = computed(() =>
    visibleProjects.value.map(p => ({
      deptProjectId: p.id,
      totalBp: sumBp(visibleEmployees.value.map(emp => draftBp(emp.employeeId, p.id))),
      participants: visibleEmployees.value.filter(emp => draftBp(emp.employeeId, p.id) > 0).length
    }))
  );

  /** 总工作量合计（筛选后人员合计之和，返回百分数值如 13.7） */
  const grandTotal = computed(() => {
    const totalBp = sumBp(visibleEmployees.value.map(emp => rowTotalBp(emp.employeeId)));
    return Number((totalBp / 100).toFixed(2));
  });

  /** 统计条 */
  const stats = computed(() => {
    const rows = visibleEmployees.value;
    let over = 0;
    let under = 0;
    let unassigned = 0;
    for (const emp of rows) {
      const total = rowTotalBp(emp.employeeId);
      if (total > FULL_BP + TOLERANCE_BP) over += 1;
      else if (total > 0 && !isFull(total)) under += 1;
      else if (total === 0) unassigned += 1;
    }
    const untouched = rows.filter(
      emp => !changedEmployeeIds.value.has(emp.employeeId) && !isFull(rowTotalBp(emp.employeeId))
    ).length;
    return { total: rows.length, over, under, unassigned, untouched };
  });

  // ---------- 变更 ----------

  function applyOps(ops: CellOp[]) {
    if (!ops.length) return;
    for (const op of ops) {
      draftMap[op.key] = op.after;
    }
    undoStack.value.push(ops);
    redoStack.value = [];
  }

  function setCellBp(employeeId: number, deptProjectId: number, bp: number) {
    if (!editing.value) return;
    const key = cellKey(employeeId, deptProjectId);
    const before = draftMap[key] ?? 0;
    if (before === bp) return;
    applyOps([{ key, before, after: bp }]);
  }

  function undo() {
    const ops = undoStack.value.pop();
    if (!ops) return;
    for (const op of [...ops].reverse()) {
      draftMap[op.key] = op.before;
    }
    redoStack.value.push(ops);
  }

  function redo() {
    const ops = redoStack.value.pop();
    if (!ops) return;
    for (const op of ops) {
      draftMap[op.key] = op.after;
    }
    undoStack.value.push(ops);
  }

  const canUndo = computed(() => undoStack.value.length > 0);
  const canRedo = computed(() => redoStack.value.length > 0);

  /** 选区矩形（无选区时退化到焦点单格） */
  const selectionRect = computed<GridRect | null>(() => {
    if (!anchor.value || !focus.value) return null;
    const r1 = Math.min(anchor.value.r, focus.value.r);
    const c1 = Math.min(anchor.value.c, focus.value.c);
    const r2 = Math.max(anchor.value.r, focus.value.r);
    const c2 = Math.max(anchor.value.c, focus.value.c);
    return { r1, c1, r2, c2 };
  });

  const selectionCount = computed(() => {
    const rect = selectionRect.value;
    if (!rect) return 0;
    return (rect.r2 - rect.r1 + 1) * (rect.c2 - rect.c1 + 1);
  });

  /** 把选区所有格设为同一基点（填充选区/清空选区） */
  function applyToSelection(bp: number) {
    const rect = selectionRect.value;
    if (!rect || !editing.value) return;
    const rows = visibleEmployees.value;
    const cols = visibleProjects.value;
    const ops: CellOp[] = [];
    for (let r = rect.r1; r <= rect.r2; r += 1) {
      const emp = rows[r];
      if (!emp) continue;
      for (let c = rect.c1; c <= rect.c2; c += 1) {
        const proj = cols[c];
        if (!proj) continue;
        const key = cellKey(emp.employeeId, proj.id);
        const before = draftMap[key] ?? 0;
        if (before !== bp) ops.push({ key, before, after: bp });
      }
    }
    applyOps(ops);
  }

  /** 向下填充：选区第一行的值填充下方各行（每列独立） */
  function fillDown() {
    const rect = selectionRect.value;
    if (!rect || !editing.value) return;
    const rows = visibleEmployees.value;
    const cols = visibleProjects.value;
    const ops: CellOp[] = [];
    for (let c = rect.c1; c <= rect.c2; c += 1) {
      const proj = cols[c];
      const first = rows[rect.r1];
      if (!proj || !first) continue;
      const sourceBp = draftMap[cellKey(first.employeeId, proj.id)] ?? 0;
      for (let r = rect.r1 + 1; r <= rect.r2; r += 1) {
        const emp = rows[r];
        if (!emp) continue;
        const key = cellKey(emp.employeeId, proj.id);
        const before = draftMap[key] ?? 0;
        if (before !== sourceBp) ops.push({ key, before, after: sourceBp });
      }
    }
    applyOps(ops);
  }

  /** 复制上一行：焦点行的上一行整行分布复制到焦点行 */
  function copyRowAbove(focusCell: GridCell) {
    if (!editing.value) return false;
    const rows = visibleEmployees.value;
    const cols = visibleProjects.value;
    const target = rows[focusCell.r];
    const source = rows[focusCell.r - 1];
    if (!target || !source) return false;
    const ops: CellOp[] = [];
    for (const proj of cols) {
      const key = cellKey(target.employeeId, proj.id);
      const before = draftMap[key] ?? 0;
      const after = draftMap[cellKey(source.employeeId, proj.id)] ?? 0;
      if (before !== after) ops.push({ key, before, after });
    }
    applyOps(ops);
    return true;
  }

  /** 拖拽填充预览区应用 */
  function applyFillPreview() {
    const rect = fillPreview.value;
    if (!rect || !editing.value) return;
    const rows = visibleEmployees.value;
    const cols = visibleProjects.value;
    const ops: CellOp[] = [];
    const sel = selectionRect.value;
    if (!sel) return;
    for (let r = rect.r1; r <= rect.r2; r += 1) {
      // 源行 = 选区中对应列的第一行（向下填充语义）
      const emp = rows[r];
      if (!emp) continue;
      const sourceRow = rows[sel.r1 + ((r - rect.r1) % Math.max(sel.r2 - sel.r1 + 1, 1))] ?? rows[sel.r1];
      for (let c = rect.c1; c <= rect.c2; c += 1) {
        const proj = cols[c];
        if (!proj) continue;
        const key = cellKey(emp.employeeId, proj.id);
        const before = draftMap[key] ?? 0;
        const after = sourceRow ? (draftMap[cellKey(sourceRow.employeeId, proj.id)] ?? 0) : 0;
        if (before !== after) ops.push({ key, before, after });
      }
    }
    applyOps(ops);
    fillPreview.value = null;
  }

  // ---------- 编辑态切换 ----------

  function enterEdit() {
    editing.value = true;
  }

  /** 退出编辑（调用方负责先处理未保存改动） */
  function exitEdit() {
    editing.value = false;
    anchor.value = null;
    focus.value = null;
    editingCell.value = null;
    fillPreview.value = null;
  }

  /** 放弃改动：草稿恢复为已保存值 */
  function discardChanges() {
    for (const cell of dirtyCells.value) {
      draftMap[cell.key] = savedMap[cell.key] ?? 0;
    }
    undoStack.value = [];
    redoStack.value = [];
    saveIssues.value = [];
  }

  // ---------- 加载与保存 ----------

  async function loadMatrix() {
    loading.value = true;
    // 全量加载（筛选在前端做，避免切换筛选丢草稿）
    const { data, error } = await fetchProjectDistMatrix({});
    loading.value = false;
    if (error || !data) return;

    employees.value = data.employees;
    projects.value = data.projects;
    // 项目过滤目标已不在矩阵中（项目被删/停用）则清空，避免空视图
    if (projectFilterId.value && !projects.value.some(p => p.id === projectFilterId.value)) {
      projectFilterId.value = null;
    }
    // 已保存值：只存 bp > 0 的记录；草稿重置为已保存值
    for (const key of Object.keys(savedMap)) {
      delete savedMap[key];
    }
    for (const key of Object.keys(draftMap)) {
      delete draftMap[key];
    }
    for (const alloc of data.allocations) {
      if (alloc.ratioBp > 0) {
        savedMap[cellKey(alloc.employeeId, alloc.deptProjectId)] = alloc.ratioBp;
        draftMap[cellKey(alloc.employeeId, alloc.deptProjectId)] = alloc.ratioBp;
      }
    }
    undoStack.value = [];
    redoStack.value = [];
    saveIssues.value = [];
    anchor.value = null;
    focus.value = null;
    editingCell.value = null;
    fillPreview.value = null;
  }

  /** 筛选导致行集变化时，校正选区与焦点（越界即收起，防止错位） */
  watch(visibleEmployees, rows => {
    if (!rows.length || (focus.value && focus.value.r >= rows.length)) {
      anchor.value = null;
      focus.value = null;
      editingCell.value = null;
      fillPreview.value = null;
    }
  });

  /** 保存：前端先校验本次改动过的人合计（容差 1 基点）；不合规不调接口 */
  async function save(): Promise<{ ok: boolean; blocked?: boolean }> {
    const changedIds = [...changedEmployeeIds.value];
    if (!changedIds.length) return { ok: true };

    const issues: Api.DeptProjectDist.SaveIssueEmployee[] = [];
    for (const employeeId of changedIds) {
      const total = rowTotalBp(employeeId);
      if (!isFull(total)) {
        const emp = employees.value.find(e => e.employeeId === employeeId);
        issues.push({ employeeId, empName: emp?.empName ?? String(employeeId), totalBp: total });
      }
    }
    if (issues.length) {
      saveIssues.value = issues;
      return { ok: false, blocked: true };
    }

    const changes = dirtyCells.value.map(cell => ({
      employeeId: cell.employeeId,
      deptProjectId: cell.deptProjectId,
      ratio: bpToRatio(draftMap[cell.key] ?? 0)
    }));

    const { data, error } = await fetchProjectDistSaveAllocations({ changes });
    if (error || !data) {
      // E7402：以后端返回的人员为准（信封 data.employees）
      const respData = (error as unknown as { response?: { data?: { code?: string; data?: unknown } } }).response?.data;
      if (respData?.code === 'E7402') {
        const payload = respData.data as { employees?: Api.DeptProjectDist.SaveIssueEmployee[] } | undefined;
        saveIssues.value = payload?.employees ?? [];
        return { ok: false, blocked: true };
      }
      return { ok: false };
    }

    // 成功：以草稿为准写回已保存值（也可重拉矩阵），清空撤销栈与拦截
    for (const cell of dirtyCells.value) {
      savedMap[cell.key] = draftMap[cell.key] ?? 0;
    }
    undoStack.value = [];
    redoStack.value = [];
    saveIssues.value = [];
    void data;
    return { ok: true };
  }

  function locateEmployee(employeeId: number) {
    locatedEmployeeId.value = employeeId;
  }

  function clearLocated() {
    locatedEmployeeId.value = null;
  }

  return {
    employees,
    projects,
    savedMap,
    draftMap,
    loading,
    deptId,
    keyword,
    deptTree,
    onlyIssue,
    hideEmptyProjects,
    projectFilterId,
    editing,
    undoStack,
    redoStack,
    anchor,
    focus,
    editingCell,
    fillPreview,
    saveIssues,
    locatedEmployeeId,
    // getters
    visibleEmployees,
    visibleProjects,
    dirtyCells,
    dirty,
    changedEmployeeIds,
    columnTotals,
    grandTotal,
    stats,
    selectionRect,
    selectionCount,
    canUndo,
    canRedo,
    // functions
    draftBp,
    savedBp,
    isCellDirty,
    rowTotalBp,
    rowProjectCount,
    setCellBp,
    applyToSelection,
    fillDown,
    copyRowAbove,
    applyFillPreview,
    undo,
    redo,
    enterEdit,
    exitEdit,
    discardChanges,
    loadMatrix,
    save,
    locateEmployee,
    clearLocated,
    cellKey
  };
});
