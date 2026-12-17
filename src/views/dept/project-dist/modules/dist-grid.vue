<script setup lang="ts">
/**
 * 人员项目分布网格：原生 table 实现两行表头（「项目投入分布」横跨项目列）、
 * 固定表头、固定成员列、选区（单击/拖动/Shift+单击）、内联编辑、键盘导航、
 * Delete 清空、拖拽填充、合计行；只读态可选中与复制，不可编辑。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NInput } from 'naive-ui';
import { $t } from '@/locales';
import { useDeptProjectDistStore } from '@/store/modules/dept-project-dist';
import EmployeeAvatar from '@/components/custom/employee-avatar.vue';
import { moveFocus, normalizeRect, inRect } from '../shared/grid-selection';
import type { GridCell } from '../shared/grid-selection';
import { formatBp, parseRatioInput } from '../shared/ratio';

defineOptions({ name: 'DistGrid' });

const store = useDeptProjectDistStore();

const wrapperRef = ref<HTMLElement | null>(null);
/** 鼠标按下状态（拖动扩展选区） */
let mouseDown = false;
/** 拖拽填充中 */
let fillDragging = false;
/** 内联编辑的输入值 */
const editValue = ref('');

const rows = computed(() => store.visibleEmployees);
const cols = computed(() => store.visibleProjects);

const selection = computed(() => store.selectionRect);
const previewRect = computed(() => store.fillPreview);

function inSelection(r: number, c: number): boolean {
  const rect = selection.value;
  return rect ? inRect(rect, { r, c }) : false;
}

function inPreview(r: number, c: number): boolean {
  const rect = previewRect.value;
  return rect ? inRect(rect, { r, c }) : false;
}

function isFocus(r: number, c: number): boolean {
  const f = store.focus;
  return Boolean(f && f.r === r && f.c === c);
}

function isEditing(r: number, c: number): boolean {
  const e = store.editingCell;
  return Boolean(e && e.r === r && e.c === c);
}

function isLocated(r: number): boolean {
  const emp = rows.value[r];
  return Boolean(emp && store.locatedEmployeeId === emp.employeeId);
}

function rowTotal(empId: number): number {
  return store.rowTotalBp(empId);
}

function rowStatusLabel(empId: number): string | null {
  const total = rowTotal(empId);
  if (total === 0) return $t('page.deptProjectDist.unassigned');
  if (total > 10000 + 1) return $t('page.deptProjectDist.over100');
  if (total < 10000 - 1) return $t('page.deptProjectDist.under100');
  return null;
}

function rowStatusPillClass(label: string): string {
  if (label === $t('page.deptProjectDist.over100')) return 'pill-danger';
  if (label === $t('page.deptProjectDist.under100')) return 'pill-warning';
  return 'pill-neutral';
}

// ---------- 选区与编辑 ----------

function cellFromEvent(ev: MouseEvent): GridCell | null {
  const target = ev.target as HTMLElement;
  const td = target.closest('td[data-r]') as HTMLElement | null;
  if (!td) return null;
  const r = Number(td.dataset.r);
  const c = Number(td.dataset.c);
  if (Number.isNaN(r) || Number.isNaN(c)) return null;
  return { r, c };
}

function onCellMouseDown(ev: MouseEvent) {
  if (ev.button !== 0) return;
  if (fillDragging) return;
  const cell = cellFromEvent(ev);
  if (!cell) return;
  // 编辑中点其他格：先结束编辑
  if (store.editingCell && !isEditing(cell.r, cell.c)) {
    commitEdit();
  }
  mouseDown = true;
  if (ev.shiftKey && store.anchor) {
    store.focus = cell;
  } else {
    store.anchor = cell;
    store.focus = cell;
  }
}

function onCellMouseMove(ev: MouseEvent) {
  const cell = cellFromEvent(ev);
  if (!cell) return;
  if (fillDragging) {
    // 拖拽填充预览：从选区左上角延展到当前格（向下/向右）
    const rect = selection.value;
    if (!rect) return;
    store.fillPreview = normalizeRect({ r: rect.r1, c: rect.c1 }, cell);
    return;
  }
  if (mouseDown && store.anchor) {
    store.focus = cell;
  }
}

function onTableMouseUp() {
  mouseDown = false;
  if (fillDragging) {
    fillDragging = false;
    store.applyFillPreview();
  }
}

function onCellDoubleClick(cell: GridCell) {
  if (!store.editing) return;
  startEdit(cell);
}

function onFillHandleMouseDown(ev: MouseEvent) {
  if (!store.editing) return;
  ev.preventDefault();
  ev.stopPropagation();
  fillDragging = true;
}

// ---------- 内联编辑 ----------

const editInputRef = ref<{ focus: () => void; select: () => void } | null>(null);

function startEdit(cell: GridCell, initial?: string) {
  if (!store.editing) return;
  const emp = rows.value[cell.r];
  const proj = cols.value[cell.c];
  if (!emp || !proj) return;
  store.editingCell = cell;
  const bp = store.draftBp(emp.employeeId, proj.id);
  editValue.value = initial ?? (bp > 0 ? String(Number((bp / 100).toFixed(2))) : '');
  void nextTick(() => {
    editInputRef.value?.focus();
    editInputRef.value?.select();
  });
}

function commitEdit(moveDown = false) {
  const cell = store.editingCell;
  if (!cell) return;
  const parsed = parseRatioInput(editValue.value);
  if (!parsed.ok) {
    window.$message?.error($t('page.deptProjectDist.invalidInput'));
    return;
  }
  const emp = rows.value[cell.r];
  const proj = cols.value[cell.c];
  if (emp && proj) {
    store.setCellBp(emp.employeeId, proj.id, parsed.bp ?? 0);
  }
  store.editingCell = null;
  if (moveDown) {
    store.focus = moveFocus(cell, 1, 0, rows.value.length, cols.value.length);
  }
}

function cancelEdit() {
  store.editingCell = null;
}

function onEditKeydown(ev: KeyboardEvent, cell: GridCell) {
  if (ev.key === 'Enter') {
    ev.preventDefault();
    commitEdit(true);
  } else if (ev.key === 'Tab') {
    ev.preventDefault();
    const before = ev.shiftKey;
    commitEdit(false);
    const next = moveFocus(cell, 0, before ? -1 : 1, rows.value.length, cols.value.length);
    store.focus = next;
  } else if (ev.key === 'Escape') {
    ev.preventDefault();
    cancelEdit();
  }
}

// ---------- 键盘导航（容器级） ----------

function onWrapperKeydown(ev: KeyboardEvent) {
  if (!store.focus) return;
  const editing = Boolean(store.editingCell);
  const meta = ev.ctrlKey || ev.metaKey;

  // 撤销 / 重做（编辑输入框内不处理，由输入框自身处理）
  if (meta && !ev.shiftKey && ev.key.toLowerCase() === 'z') {
    ev.preventDefault();
    if (!editing) store.undo();
    return;
  }
  if ((meta && ev.shiftKey && ev.key.toLowerCase() === 'z') || (meta && ev.key.toLowerCase() === 'y')) {
    ev.preventDefault();
    if (!editing) store.redo();
    return;
  }
  if (meta && ev.key.toLowerCase() === 'd') {
    ev.preventDefault();
    store.fillDown();
    return;
  }
  if (editing) return;

  if (ev.key === 'F2') {
    ev.preventDefault();
    startEdit(store.focus);
    return;
  }
  if (ev.key === 'Delete' || ev.key === 'Backspace') {
    ev.preventDefault();
    store.applyToSelection(0);
    return;
  }
  if (ev.key === 'Enter') {
    ev.preventDefault();
    store.focus = moveFocus(store.focus, 1, 0, rows.value.length, cols.value.length);
    return;
  }
  if (ev.key === 'Tab') {
    ev.preventDefault();
    store.focus = moveFocus(store.focus, 0, ev.shiftKey ? -1 : 1, rows.value.length, cols.value.length);
    return;
  }
  const moves: Record<string, [number, number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1]
  };
  if (moves[ev.key]) {
    ev.preventDefault();
    if (ev.shiftKey) {
      // Shift+方向键：扩展选区（无锚点时以当前焦点为锚）
      if (!store.anchor) store.anchor = store.focus;
      store.focus = moveFocus(store.focus, moves[ev.key][0], moves[ev.key][1], rows.value.length, cols.value.length);
    } else {
      // 方向键：移动焦点并收起选区
      store.anchor = null;
      store.focus = moveFocus(store.focus, moves[ev.key][0], moves[ev.key][1], rows.value.length, cols.value.length);
    }
    return;
  }
  // 直接输入数字进入编辑
  if (/^[\d.%]$/.test(ev.key)) {
    startEdit(store.focus, ev.key);
    ev.preventDefault();
  }
}

// 滚动到焦点格（键盘导航时保持可见）
watch(
  () => store.focus,
  async focusCell => {
    if (!focusCell || !wrapperRef.value) return;
    await nextTick();
    const td = wrapperRef.value.querySelector<HTMLElement>(`td[data-r="${focusCell.r}"][data-c="${focusCell.c}"]`);
    td?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
);

// ---------- 合计栏：列宽实测对齐 + 横向滚动同步 ----------

const totalsInnerRef = ref<HTMLElement | null>(null);
/** 主表实测列宽（成员/团队/总工作量/参与数/各项目列） */
const colWidths = ref<number[]>([]);

function measureColWidths() {
  if (!wrapperRef.value) return;
  const headCells = wrapperRef.value.querySelectorAll<HTMLElement>('.dist-grid thead tr:nth-child(2) th');
  const widths: number[] = [];
  headCells.forEach(cell => widths.push(cell.offsetWidth));
  // 表头第一行 corner 列在 thead 首行（rowspan），第二行从项目列开始；补上前四列宽度
  const firstRowCells = wrapperRef.value.querySelectorAll<HTMLElement>('.dist-grid thead tr:first-child th');
  const fixed: number[] = [];
  for (let i = 0; i < 4 && i < firstRowCells.length; i += 1) {
    fixed.push(firstRowCells[i].offsetWidth);
  }
  colWidths.value = [...fixed, ...widths];
}

function syncTotalsScroll() {
  if (!wrapperRef.value || !totalsInnerRef.value) return;
  totalsInnerRef.value.style.transform = `translateX(${-wrapperRef.value.scrollLeft}px)`;
}

function onWrapperScroll() {
  syncTotalsScroll();
}

// 数据/列变化与容器尺寸变化时重新测量列宽
watch([rows, cols], () => {
  void nextTick(measureColWidths);
});

let colResizeObserver: ResizeObserver | null = null;

onMounted(() => {
  void nextTick(measureColWidths);
  colResizeObserver = new ResizeObserver(() => {
    measureColWidths();
  });
  if (wrapperRef.value) {
    colResizeObserver.observe(wrapperRef.value);
  }
});

onBeforeUnmount(() => {
  colResizeObserver?.disconnect();
  colResizeObserver = null;
});

// 定位行（保存拦截点击）
watch(
  () => store.locatedEmployeeId,
  async () => {
    if (!store.locatedEmployeeId || !wrapperRef.value) return;
    const index = rows.value.findIndex(emp => emp.employeeId === store.locatedEmployeeId);
    if (index < 0) return;
    await nextTick();
    const td = wrapperRef.value.querySelector<HTMLElement>(`td[data-r="${index}"]`);
    td?.scrollIntoView({ block: 'center' });
  }
);
</script>

<template>
  <div class="flex flex-col flex-1 min-h-0 overflow-hidden">
    <div
      ref="wrapperRef"
      tabindex="0"
      class="dist-grid-wrapper min-h-0 flex-1 overflow-auto outline-none"
      @keydown="onWrapperKeydown"
      @mouseup="onTableMouseUp"
      @scroll="onWrapperScroll"
    >
      <table v-if="rows.length && cols.length" class="dist-grid" @mouseup="onTableMouseUp">
        <thead>
          <tr>
            <th rowspan="2" class="corner sticky-col" :style="{ left: 0 }">
              {{ $t('page.deptProjectDist.member') }}
            </th>
            <th rowspan="2" class="corner">{{ $t('page.deptProjectDist.team') }}</th>
            <th rowspan="2" class="corner">{{ $t('page.deptProjectDist.totalWorkload') }}</th>
            <th rowspan="2" class="corner">{{ $t('page.deptProjectDist.projectCount') }}</th>
            <th :colspan="cols.length" class="group-head">{{ $t('page.deptProjectDist.projectDist') }}</th>
          </tr>
          <tr>
            <th
              v-for="(proj, c) in cols"
              :key="proj.id"
              class="proj-head"
              :class="{ 'is-selected-head': inSelection(0, c) && selection }"
            >
              {{ proj.projectName }}
              <span v-if="proj.projectType === 2" class="text-11px op-60">
                {{ $t('page.deptProjectDist.category') }}
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(emp, r) in rows"
            :key="emp.employeeId"
            :class="{
              'row-over': rowTotal(emp.employeeId) > 10000 + 1,
              'row-under': rowTotal(emp.employeeId) < 10000 - 1,
              'row-located': isLocated(r)
            }"
          >
            <td
              class="member sticky-col"
              :class="{
                'cell-located': isLocated(r),
                'row-over-bg': rowTotal(emp.employeeId) > 10000 + 1,
                'row-under-bg': rowTotal(emp.employeeId) < 10000 - 1
              }"
              :data-r="r"
              :style="{ left: 0 }"
              @mousedown="onCellMouseDown"
            >
              <span class="flex items-center gap-8px">
                <EmployeeAvatar :src="emp.avatarUrl" :name="emp.empName" :emp-no="emp.empNo" :size="24" />
                <span class="font-500">{{ emp.empName }}</span>
              </span>
              <span
                v-if="store.changedEmployeeIds.has(emp.employeeId)"
                class="ml-4px changed-dot-text"
                :title="$t('page.deptProjectDist.changedTip')"
              >
                ●
              </span>
            </td>
            <td class="team-cell" @mousedown="onCellMouseDown">{{ emp.deptName }}</td>
            <td class="total-cell" @mousedown="onCellMouseDown">
              <span>{{ formatBp(rowTotal(emp.employeeId)) || '0%' }}</span>
              <span
                v-if="rowStatusLabel(emp.employeeId)"
                class="pill-tag ml-4px"
                :class="rowStatusPillClass(rowStatusLabel(emp.employeeId)!)"
              >
                <i class="pill-dot" />
                {{ rowStatusLabel(emp.employeeId) }}
              </span>
            </td>
            <td
              class="count-cell"
              :class="{ 'cell-over-count': store.rowProjectCount(emp.employeeId) > 3 }"
              @mousedown="onCellMouseDown"
            >
              {{ store.rowProjectCount(emp.employeeId) }}
            </td>
            <td
              v-for="(proj, c) in cols"
              :key="proj.id"
              :data-r="r"
              :data-c="c"
              class="ratio-cell"
              :class="{
                'cell-filled': store.draftBp(emp.employeeId, proj.id) > 0,
                'cell-dirty': store.isCellDirty(emp.employeeId, proj.id),
                'cell-selected': inSelection(r, c),
                'cell-preview': inPreview(r, c),
                'cell-focus': isFocus(r, c)
              }"
              @mousedown="onCellMouseDown"
              @mousemove="onCellMouseMove"
              @dblclick="onCellDoubleClick({ r, c })"
            >
              <template v-if="isEditing(r, c)">
                <div class="cell-edit-box">
                  <NInput
                    ref="editInputRef"
                    v-model:value="editValue"
                    size="tiny"
                    @keydown="(ev: KeyboardEvent) => onEditKeydown(ev, { r, c })"
                    @blur="commitEdit(false)"
                  />
                </div>
              </template>
              <template v-else>{{ formatBp(store.draftBp(emp.employeeId, proj.id)) }}</template>
              <span v-if="store.isCellDirty(emp.employeeId, proj.id)" class="dirty-dot" />
              <span
                v-if="isFocus(r, c) && store.editing"
                class="fill-handle"
                title=""
                @mousedown="onFillHandleMouseDown"
              />
            </td>
          </tr>
        </tbody>
      </table>
      <NEmpty v-else-if="!rows.length" class="py-24px" :description="$t('page.deptProjectDist.emptyNoMember')" />
      <NEmpty v-else class="py-24px">
        {{ $t('page.deptProjectDist.emptyNoProject') }}
        <RouterLink to="/dept/project" class="text-primary">
          {{ $t('page.deptProjectDist.goProject') }}
        </RouterLink>
      </NEmpty>
    </div>
  </div>
  <!-- 合计栏：固定在网格滚动区外（Chromium 表格单元格不支持 bottom 方向 sticky，移出滚动区保证常显） -->
  <div v-if="rows.length && cols.length" class="dist-totals-bar">
    <div ref="totalsInnerRef" class="dist-totals-inner">
      <table class="dist-grid dist-totals-table">
        <colgroup>
          <col v-for="(w, i) in colWidths" :key="i" :style="{ width: `${w}px` }" />
        </colgroup>
        <tbody>
          <tr>
            <td class="member">
              {{ $t('page.deptProjectDist.totalRow', { n: rows.length }) }}
            </td>
            <td class="team-cell">—</td>
            <td class="total-cell">{{ store.grandTotal }}</td>
            <td class="count-cell">—</td>
            <td v-for="(proj, c) in cols" :key="proj.id" class="ratio-cell total-cell">
              <div>{{ formatBp(store.columnTotals[c]?.totalBp ?? 0) || '0%' }}</div>
              <div class="foot-sub">
                {{ $t('page.deptProjectDist.participants', { n: store.columnTotals[c]?.participants ?? 0 }) }}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style>
/* 人员项目分布网格：全局样式（需跨层选择器），颜色变量区分亮暗 */
:root {
  --dist-border: rgba(20, 20, 20, 0.15);
  --dist-head-bg: #f7f7f7;
  --dist-head-text: rgba(20, 20, 20, 0.6);
  --dist-tertiary: rgba(20, 20, 20, 0.4);
  --dist-focus: rgba(20, 20, 20, 0.4);
  --dist-accent: #0c64c1;
}
html.dark {
  --dist-border: rgba(255, 255, 255, 0.15);
  --dist-head-bg: #26262b;
  --dist-head-text: rgba(255, 255, 255, 0.6);
  --dist-tertiary: rgba(255, 255, 255, 0.4);
  --dist-focus: rgba(255, 255, 255, 0.4);
  --dist-accent: #6ab0f3;
}
.dist-grid-wrapper {
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--dist-border);
  border-radius: 10px;
}
.dist-grid {
  width: 100%;
  min-width: 720px;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 15px;
  line-height: 22px;
  letter-spacing: 0.1px;
}
.dist-grid th,
.dist-grid td {
  box-sizing: content-box;
  border-top: 1px solid var(--dist-border);
  border-left: 1px solid var(--dist-border);
  padding: 8px 10px;
  text-align: center;
  vertical-align: top;
  white-space: nowrap;
}
.dist-grid th:first-child {
  border-left: none;
}
.dist-grid thead tr:first-child th {
  border-top: none;
}
.dist-grid thead th {
  position: sticky;
  z-index: 3;
  background: var(--dist-head-bg);
  font-size: 11px;
  line-height: 20px;
  font-weight: 500;
  color: var(--dist-head-text);
}
.dist-grid thead tr:first-child th {
  top: 0;
  height: 36px;
}
.dist-grid thead tr:nth-child(2) th {
  top: 36px;
}
.dist-grid .corner,
.dist-grid .member {
  position: sticky;
  z-index: 2;
}
.dist-grid .corner {
  z-index: 4;
  background: var(--dist-head-bg);
}
.dist-grid .member {
  min-width: 110px;
  text-align: left;
  background: rgb(var(--container-bg-color));
}
.dist-grid tr.row-over td.member {
  background: #fbf0f1;
}
.dist-grid tr.row-under td.member {
  background: #fff5ea;
}
html.dark .dist-grid tr.row-over td.member {
  background: #2b2022;
}
html.dark .dist-grid tr.row-under td.member {
  background: #2b2720;
}
.dist-grid .team-cell {
  color: var(--dist-head-text);
}
.dist-grid .ratio-cell {
  position: relative;
  min-width: 64px;
  cursor: cell;
  user-select: none;
}
.dist-grid td.cell-filled {
  background: rgba(0, 201, 114, 0.09);
}
.dist-grid tr.row-over td {
  background: rgba(255, 38, 60, 0.09);
}
.dist-grid tr.row-under td {
  background: rgba(255, 152, 0, 0.09);
}
.dist-grid tr.row-over td.member {
  background-image: linear-gradient(rgba(255, 38, 60, 0.09), rgba(255, 38, 60, 0.09));
}
.dist-grid tr.row-under td.member {
  background-image: linear-gradient(rgba(255, 152, 0, 0.09), rgba(255, 152, 0, 0.09));
}
.dist-grid td.cell-over-count {
  background: rgba(255, 38, 60, 0.09);
}
.dist-grid td.cell-selected {
  background: rgba(16, 132, 254, 0.09);
}
.dist-grid td.cell-preview {
  background: rgba(20, 20, 20, 0.06);
  outline: 1px dashed rgba(20, 20, 20, 0.3);
  outline-offset: -2px;
}
.dist-grid td.cell-focus {
  outline: 2px solid var(--dist-focus);
  outline-offset: -2px;
}
.dist-grid td.cell-dirty {
  font-weight: 600;
}
.dist-grid .dirty-dot {
  position: absolute;
  top: 2px;
  right: 3px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #0c64c1;
}
.dist-grid .changed-dot-text {
  color: #0c64c1;
  font-size: 12px;
}
.dist-grid .fill-handle {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 8px;
  height: 8px;
  background: #0c64c1;
  cursor: crosshair;
  z-index: 2;
}
.dist-grid .cell-edit-box {
  width: 52px;
  margin: 0 auto;
}
.dist-grid .cell-edit-box .n-input {
  --n-border-radius: 4px;
}
.dist-grid .proj-head span {
  font-size: 11px;
  font-weight: 400;
  color: var(--dist-tertiary);
}
.dist-grid .row-located td.member {
  outline: 2px solid #c21d2e;
  outline-offset: -2px;
}
/* 状态胶囊（高 20、全圆、无边框、带 6px 圆点） */
.pill-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.pill-tag .pill-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentcolor;
}
.pill-tag.pill-success {
  background: rgba(0, 201, 114, 0.09);
  color: #009957;
}
.pill-tag.pill-warning {
  background: rgba(255, 152, 0, 0.09);
  color: #c27400;
}
.pill-tag.pill-danger {
  background: rgba(255, 38, 60, 0.09);
  color: #c21d2e;
}
.pill-tag.pill-neutral {
  background: rgba(119, 119, 119, 0.09);
  color: var(--dist-head-text);
}
html.dark .pill-tag.pill-success {
  color: #3ddc97;
}
html.dark .pill-tag.pill-warning {
  color: #e8b73a;
}
html.dark .pill-tag.pill-danger {
  color: #ff8189;
}
</style>
