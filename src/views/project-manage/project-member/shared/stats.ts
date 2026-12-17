import { $t } from '@/locales';

/**
 * 统计页签纯函数（DESIGN §14 / UI-SPEC §12）：输入 getOverview 结果，输出统计表行与饼图块。
 * 口径：只含在职；分母 = 已挂 + 未挂 = 投入该项目的在职人数；
 * 投入折算人力 = Σ ratioBp / 10000（2 位小数）；平均投入比例 = 折算人力 ÷ 人数（1 位小数，人数 0 → —）；
 * 占比 = 人数 ÷ 分母（1 位小数，分母 0 → —）；分组 / 合计行的缺编超编按小计（D32）。
 */

export type StatsRowKind = 'group' | 'post' | 'unassigned' | 'total' | 'invested';

export interface StatsTableRow {
  /** g{id} / p{id} / un / total / invested */
  key: string;
  kind: StatsRowKind;
  /** 所属分组 key（岗位行按展开态过滤、饼图联动用） */
  groupKey: string | null;
  name: string;
  /** 名称后缀标签：分组行「小计」、项目合计行「已挂岗位」 */
  tag: string;
  /** 未挂岗位行名称后的灰色小方块 */
  grayDot: boolean;
  headcountText: string;
  attachedText: string;
  deltaText: string;
  /** 超编（红色样式） */
  over: boolean;
  ratioText: string;
  fteText: string;
  avgText: string;
}

export interface StatsBuild {
  /** 顺序：分组行 + 岗位行 + 未挂岗位行 + 项目合计行 + 投入合计行（岗位行由面板按展开态过滤） */
  rows: StatsTableRow[];
  denominator: number;
  /** 无分组且无投入人员（表格空态） */
  empty: boolean;
}

const pct1 = (n: number) => `${(n * 100).toFixed(1)}%`;

function deltaInfo(delta: number): { text: string; over: boolean } {
  if (delta > 0) return { text: $t('page.projectManage.projectMember.stats.over', { n: delta }), over: true };
  if (delta < 0) return { text: $t('page.projectManage.projectMember.stats.lack', { n: -delta }), over: false };
  return { text: $t('page.projectManage.projectMember.stats.full'), over: false };
}

function sumFte(members: Api.DeptProjectMember.MemberItem[]): number {
  return members.reduce((acc, m) => acc + m.ratioBp, 0) / 10000;
}

export function buildStats(overview: Api.DeptProjectMember.Overview): StatsBuild {
  const groups = overview.groups;
  const unassigned = overview.unassigned;
  const denominator = overview.stats.attachedCount + overview.stats.unassignedCount;
  const rows: StatsTableRow[] = [];

  for (const g of groups) {
    const members = g.posts.flatMap(p => p.members);
    const fte = sumFte(members);
    const delta = deltaInfo(g.attachedCount - g.headcount);
    rows.push({
      key: `g${g.id}`,
      kind: 'group',
      groupKey: `g${g.id}`,
      name: g.groupName,
      tag: $t('page.projectManage.projectMember.stats.groupTag'),
      grayDot: false,
      headcountText: `${g.headcount}`,
      attachedText: `${g.attachedCount}`,
      deltaText: delta.text,
      over: delta.over,
      ratioText: denominator > 0 ? pct1(g.attachedCount / denominator) : '—',
      fteText: fte.toFixed(2),
      avgText: g.attachedCount > 0 ? pct1(fte / g.attachedCount) : '—'
    });
    for (const p of g.posts) {
      const fte2 = sumFte(p.members);
      const delta2 = deltaInfo(p.attachedCount - p.headcount);
      rows.push({
        key: `p${p.id}`,
        kind: 'post',
        groupKey: `g${g.id}`,
        name: p.postName,
        tag: '',
        grayDot: false,
        headcountText: `${p.headcount}`,
        attachedText: `${p.attachedCount}`,
        deltaText: delta2.text,
        over: delta2.over,
        ratioText: denominator > 0 ? pct1(p.attachedCount / denominator) : '—',
        fteText: fte2.toFixed(2),
        avgText: p.attachedCount > 0 ? pct1(fte2 / p.attachedCount) : '—'
      });
    }
  }

  const unFte = sumFte(unassigned);
  rows.push({
    key: 'un',
    kind: 'unassigned',
    groupKey: null,
    name: $t('page.projectManage.projectMember.stats.unassignedRow'),
    tag: '',
    grayDot: true,
    headcountText: '—',
    attachedText: `${unassigned.length}`,
    deltaText: '—',
    over: false,
    ratioText: denominator > 0 ? pct1(unassigned.length / denominator) : '—',
    fteText: unFte.toFixed(2),
    avgText: unassigned.length > 0 ? pct1(unFte / unassigned.length) : '—'
  });

  const allMembers = groups.flatMap(g => g.posts.flatMap(p => p.members));
  const totalFte = sumFte(allMembers);
  const totalAttached = groups.reduce((acc, g) => acc + g.attachedCount, 0);
  const totalHeadcount = groups.reduce((acc, g) => acc + g.headcount, 0);
  const totalDelta = deltaInfo(totalAttached - totalHeadcount);
  rows.push({
    key: 'total',
    kind: 'total',
    groupKey: null,
    name: $t('page.projectManage.projectMember.stats.totalRow'),
    tag: $t('page.projectManage.projectMember.stats.totalTag'),
    grayDot: false,
    headcountText: `${totalHeadcount}`,
    attachedText: `${totalAttached}`,
    deltaText: totalDelta.text,
    over: totalDelta.over,
    ratioText: denominator > 0 ? pct1(totalAttached / denominator) : '—',
    fteText: totalFte.toFixed(2),
    avgText: totalAttached > 0 ? pct1(totalFte / totalAttached) : '—'
  });

  rows.push({
    key: 'invested',
    kind: 'invested',
    groupKey: null,
    name: $t('page.projectManage.projectMember.stats.investedRow'),
    tag: '',
    grayDot: false,
    headcountText: '—',
    attachedText: `${denominator}`,
    deltaText: '',
    over: false,
    ratioText: denominator > 0 ? '100.0%' : '—',
    fteText: (totalFte + unFte).toFixed(2),
    avgText: ''
  });

  return { rows, denominator, empty: groups.length === 0 && denominator === 0 };
}

// ---------- 饼图（人数占比，DESIGN §14.4 / UI-SPEC §12.4-12.5） ----------

export type DonutMode = 'group' | 'post';

export interface DonutSlice {
  /** g{id} / p{id} / other / un */
  key: string;
  name: string;
  value: number;
  color: string;
  /** 悬停第三行说明（组内岗位 / 被合并分组） */
  detail: string;
  /** 按岗位块的所属分组 key（点击自动展开用） */
  groupKey: string | null;
}

export const GROUP_COLORS = ['#4c7df9', '#26deca', '#f0a020', '#f56a6a', '#8e9dff', '#5da8ff'] as const;
export const DONUT_GRAY = '#bfbfbf';
/** 分组超过 6 个：第 1–5 个照常（索引 0–4），第 6 个起合并为灰色「其他分组」（D34） */
const MAX_COLOR_GROUPS = 5;

/** 十六进制色向白色混合（ratio 0–1），按岗位的同组深浅用 */
function mixWhite(hex: string, ratio: number): string {
  const n = hex.replace('#', '');
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * ratio);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

export function buildDonutSlices(overview: Api.DeptProjectMember.Overview, mode: DonutMode): DonutSlice[] {
  const slices: DonutSlice[] = [];
  const normalGroups = overview.groups.slice(0, MAX_COLOR_GROUPS);
  const mergedGroups = overview.groups.slice(MAX_COLOR_GROUPS);
  const otherName = $t('page.projectManage.projectMember.stats.otherGroups');

  if (mode === 'group') {
    normalGroups.forEach((g, i) => {
      if (g.attachedCount <= 0) return;
      slices.push({
        key: `g${g.id}`,
        name: g.groupName,
        value: g.attachedCount,
        color: GROUP_COLORS[i],
        groupKey: `g${g.id}`,
        detail: g.posts
          .filter(p => p.members.length > 0)
          .map(p => `${p.postName} ${p.members.length}`)
          .join(' · ')
      });
    });
    const mergedValue = mergedGroups.reduce((acc, g) => acc + g.attachedCount, 0);
    if (mergedGroups.length && mergedValue > 0) {
      slices.push({
        key: 'other',
        name: otherName,
        value: mergedValue,
        color: DONUT_GRAY,
        groupKey: null,
        detail: mergedGroups
          .filter(g => g.attachedCount > 0)
          .map(g => `${g.groupName} ${g.attachedCount}`)
          .join(' · ')
      });
    }
  } else {
    overview.groups.forEach((g, gi) => {
      const colored = gi < MAX_COLOR_GROUPS;
      const withPeople = g.posts.filter(p => p.members.length > 0);
      const k = withPeople.length;
      withPeople.forEach((p, j) => {
        slices.push({
          key: `p${p.id}`,
          name: `${g.groupName} / ${p.postName}`,
          value: p.members.length,
          color: colored ? mixWhite(GROUP_COLORS[gi], (j / (k + 1)) * 0.75) : DONUT_GRAY,
          groupKey: `g${g.id}`,
          detail: ''
        });
      });
    });
    const mergedPosts = mergedGroups.flatMap(g =>
      g.posts.filter(p => p.members.length > 0).map(p => ({ groupName: g.groupName, count: p.members.length }))
    );
    const mergedValue = mergedPosts.reduce((acc, item) => acc + item.count, 0);
    if (mergedPosts.length && mergedValue > 0) {
      slices.push({
        key: 'other',
        name: otherName,
        value: mergedValue,
        color: DONUT_GRAY,
        groupKey: null,
        detail: mergedPosts.map(item => `${item.groupName} / ${item.count}`).join(' · ')
      });
    }
  }

  if (overview.unassigned.length > 0) {
    slices.push({
      key: 'un',
      name: $t('page.projectManage.projectMember.stats.unassignedRow'),
      value: overview.unassigned.length,
      color: DONUT_GRAY,
      groupKey: null,
      detail: ''
    });
  }

  return slices;
}
