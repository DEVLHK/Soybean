<script setup lang="ts">
/**
 * 右栏：成员表（岗位名过滤 = 全项目同名岗位成员；选中岗位 = 该岗位成员；选中分组 = 全组各岗位成员）
 * + 「项目内尚未挂岗位的人员」卡片。
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import EmployeeAvatar from '@/components/custom/employee-avatar.vue';
import { isOver, formatRatio, overCount } from '../shared/headcount';

defineOptions({ name: 'MemberPanel' });

interface Props {
  projectName: string;
  overview: Api.DeptProjectMember.Overview | null;
  selected: { type: 'group' | 'post'; id: number } | null;
  /** 项目级岗位名过滤（与树选择互斥）：展示全项目该岗位名下所有人员 */
  postNameFilter: string | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'add-members', post: Api.DeptProjectMember.Post, group: Api.DeptProjectMember.Group): void;
  (
    e: 'remove-member',
    member: Api.DeptProjectMember.MemberItem,
    post: Api.DeptProjectMember.Post,
    group: Api.DeptProjectMember.Group
  ): void;
  (
    e: 'attach',
    member: Api.DeptProjectDist.MatrixEmployee | Api.DeptProjectMember.MemberItem,
    post: Api.DeptProjectMember.Post,
    group: Api.DeptProjectMember.Group
  ): void;
}

const emit = defineEmits<Emits>();

const { hasAuth } = useAuth();

const canMemberAdd = computed(() => hasAuth('B_PROJECT_MEMBER::BTN_MEMBER_ADD'));
const canMemberRemove = computed(() => hasAuth('B_PROJECT_MEMBER::BTN_MEMBER_REMOVE'));

const groups = computed(() => props.overview?.groups ?? []);

/** 选中岗位 */
const selectedPost = computed(() => {
  if (props.selected?.type !== 'post') return null;
  for (const g of groups.value) {
    const p = g.posts.find(item => item.id === props.selected!.id);
    if (p) return { post: p, group: g };
  }
  return null;
});

/** 选中分组 */
const selectedGroup = computed(() => {
  if (props.selected?.type !== 'group') return null;
  return groups.value.find(g => g.id === props.selected!.id) ?? null;
});

interface MemberRow extends Api.DeptProjectMember.MemberItem {
  /** 分组视图下的岗位名 */
  postName: string;
  /** 所属分组（移除确认/删除用） */
  group: Api.DeptProjectMember.Group;
  post: Api.DeptProjectMember.Post;
}

/** 成员行（按选中状态计算）：岗位名过滤取全项目同名岗位成员；岗位视图只取该岗位成员；分组视图取全组 */
const memberRows = computed<MemberRow[]>(() => {
  const rows: MemberRow[] = [];
  if (props.postNameFilter) {
    for (const g of groups.value) {
      for (const p of g.posts) {
        if (p.postName !== props.postNameFilter) continue;
        for (const m of p.members) {
          rows.push({ ...m, postName: p.postName, group: g, post: p });
        }
      }
    }
    return rows;
  }
  if (selectedPost.value) {
    const { post, group } = selectedPost.value;
    for (const m of post.members) {
      rows.push({ ...m, postName: post.postName, group, post });
    }
    return rows;
  }
  const g = selectedGroup.value;
  if (g) {
    for (const p of g.posts) {
      for (const m of p.members) {
        rows.push({ ...m, postName: p.postName, group: g, post: p });
      }
    }
  }
  return rows;
});

const memberColumns = computed(() => {
  const cols: { key: string; title: string; align: 'left' | 'right' | 'center'; secondary?: boolean }[] = [
    { key: 'empName', title: $t('page.projectManage.projectMember.member.colMember'), align: 'left' },
    { key: 'deptName', title: $t('page.projectManage.projectMember.member.colTeam'), align: 'left', secondary: true }
  ];
  cols.push({
    key: 'ratio',
    title: $t('page.projectManage.projectMember.member.colInvest', { project: props.projectName }),
    align: 'right'
  });
  cols.push({
    key: 'groupName',
    title: $t('page.projectManage.projectMember.member.colGroup'),
    align: 'left',
    secondary: true
  });
  cols.push({
    key: 'postName',
    title: $t('page.projectManage.projectMember.member.colPost'),
    align: 'left',
    secondary: true
  });
  cols.push({ key: 'action', title: $t('page.projectManage.projectMember.member.colAction'), align: 'left' });
  return cols;
});

function postLabel(post: Api.DeptProjectMember.Post) {
  const hc = post.headcount;
  if (isOver(post.attachedCount, hc)) {
    return $t('page.projectManage.projectMember.member.summaryOver', {
      n: post.attachedCount,
      hc,
      over: overCount(post.attachedCount, hc)
    });
  }
  return $t('page.projectManage.projectMember.member.summary', { n: post.attachedCount, hc });
}

function summaryText(): { text: string; over: boolean } {
  if (props.postNameFilter) {
    return {
      text: $t('page.projectManage.projectMember.member.postNameSummary', { n: memberRows.value.length }),
      over: false
    };
  }
  if (selectedPost.value) {
    const { post } = selectedPost.value;
    return { text: postLabel(post), over: isOver(post.attachedCount, post.headcount) };
  }
  if (selectedGroup.value) {
    const g = selectedGroup.value;
    return {
      text: $t('page.projectManage.projectMember.member.groupSummary', { n: g.attachedCount, hc: g.headcount }),
      over: false
    };
  }
  return { text: $t('page.projectManage.projectMember.member.pickFirst'), over: false };
}

const summary = computed(() => summaryText());

const cardTitle = computed(() => {
  if (props.postNameFilter) {
    return $t('page.projectManage.projectMember.member.postNameTitle', { name: props.postNameFilter });
  }
  if (selectedPost.value) {
    return `${selectedPost.value.group.groupName} / ${selectedPost.value.post.postName}`;
  }
  if (selectedGroup.value) {
    return `${selectedGroup.value.groupName}${$t('page.projectManage.projectMember.member.allPosts')}`;
  }
  return $t('page.projectManage.projectMember.member.pickFirst');
});

const emptyText = computed(() => {
  if (props.postNameFilter) {
    return $t('page.projectManage.projectMember.member.emptyPostName');
  }
  if (selectedPost.value) {
    return $t('page.projectManage.projectMember.member.emptyPost');
  }
  if (selectedGroup.value) {
    return $t('page.projectManage.projectMember.member.emptyGroup');
  }
  return $t('page.projectManage.projectMember.member.pickFirst');
});

const unassigned = computed(() => props.overview?.unassigned ?? []);

const unattachedCount = computed(() => unassigned.value.length);

function onAttach(member: Api.DeptProjectMember.MemberItem) {
  if (!selectedPost.value) return;
  const { post, group } = selectedPost.value;
  emit('attach', member, post, group);
}
</script>

<template>
  <div class="h-full min-h-0 flex flex-col gap-12px">
    <!-- 成员表卡片 -->
    <NCard
      :bordered="false"
      size="small"
      class="card-wrapper member-card min-h-0 flex-1"
      :content-style="{ padding: 0, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }"
    >
      <div class="member-card-head">
        <span class="member-card-title">{{ cardTitle }}</span>
        <span class="pill-tag" :class="summary.over ? 'pill-danger' : 'pill-neutral'">
          <i class="pill-dot" />
          {{ summary.text }}
        </span>
        <NButton
          v-if="selectedPost && canMemberAdd"
          secondary
          class="member-add-btn"
          @click="selectedPost && $emit('add-members', selectedPost.post, selectedPost.group)"
        >
          <template #icon>
            <icon-ic-round-plus class="text-icon" />
          </template>
          {{ $t('page.projectManage.projectMember.member.add') }}
        </NButton>
      </div>
      <div v-if="memberRows.length" class="member-table-wrap">
        <table class="member-table">
          <thead>
            <tr>
              <th
                v-for="col in memberColumns.filter(item => item.key !== 'action')"
                :key="col.key"
                :class="{ 'col-secondary': col.secondary, 'col-right': col.align === 'right' }"
              >
                {{ col.title }}
              </th>
              <th class="col-action-head">{{ $t('page.projectManage.projectMember.member.colAction') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in memberRows" :key="row.employeeId">
              <td>
                <span class="flex items-center gap-10px">
                  <EmployeeAvatar :src="row.avatarUrl" :name="row.empName" :emp-no="row.empNo" :size="36" previewable />
                  <span>{{ row.empName }}</span>
                </span>
              </td>
              <td class="col-secondary">{{ row.deptName }}</td>
              <td class="col-right">{{ formatRatio(row.ratioBp) }}</td>
              <td class="col-secondary">{{ row.group.groupName }}</td>
              <td class="col-secondary">{{ row.postName }}</td>
              <td class="col-action-cell">
                <NButton
                  v-if="canMemberRemove"
                  text
                  type="error"
                  size="tiny"
                  class="structure-text-btn"
                  @click="$emit('remove-member', row, row.post, row.group)"
                >
                  {{ $t('page.projectManage.projectMember.member.remove') }}
                </NButton>
                <span v-else class="text-12px op-60">
                  {{ $t('page.projectManage.projectMember.member.readonly') }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="member-empty">{{ emptyText }}</div>
    </NCard>

    <!-- 未挂岗位卡片 -->
    <NCard
      :bordered="false"
      size="small"
      class="card-wrapper unassigned-card min-h-0"
      :content-style="{ padding: 0 }"
      :class="{ 'unassigned-card-warn': unattachedCount > 0 }"
    >
      <div class="unassigned-head">
        <span class="member-card-title">
          {{ $t('page.projectManage.projectMember.unassigned.title', { n: unattachedCount }) }}
        </span>
        <span class="text-12px op-60">
          {{ $t('page.projectManage.projectMember.unassigned.hint', { project: props.projectName }) }}
        </span>
      </div>
      <div v-if="unassigned.length" class="unassigned-list">
        <div v-for="member in unassigned" :key="member.employeeId" class="unassigned-row">
          <span class="flex items-center gap-10px">
            <EmployeeAvatar
              :src="member.avatarUrl"
              :name="member.empName"
              :emp-no="member.empNo"
              :size="36"
              previewable
            />
            <span class="font-500">{{ member.empName }}</span>
          </span>
          <span class="text-13px op-60 ml-8px">{{ member.deptName }}</span>
          <span class="ml-auto col-right-strong">{{ formatRatio(member.ratioBp) }}</span>
          <NButton
            v-if="canMemberAdd"
            text
            type="primary"
            size="tiny"
            class="structure-text-btn"
            :disabled="!selectedPost"
            @click="onAttach(member)"
          >
            {{
              selectedPost
                ? $t('page.projectManage.projectMember.unassigned.attach', { post: selectedPost.post.postName })
                : $t('page.projectManage.projectMember.unassigned.pickPostFirst')
            }}
          </NButton>
        </div>
      </div>
      <div class="unassigned-empty">
        {{ $t('page.projectManage.projectMember.unassigned.allAttached', { project: props.projectName }) }}
      </div>
    </NCard>
  </div>
</template>

<style scoped>
/* 卡片根转 flex 列：header 固定高，content（flex:1）撑满剩余空间供表格内滚 */
.member-card {
  display: flex;
  flex-direction: column;
}
.member-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: #f7f7f7;
  border-bottom: 1px solid rgba(20, 20, 20, 0.05);
}
html.dark .member-card-head {
  background: #26262b;
  border-bottom-color: rgba(255, 255, 255, 0.05);
}
.member-card-title {
  font-size: 13px;
  font-weight: 600;
}
.member-add-btn {
  margin-left: auto;
}
.member-table-wrap {
  flex: 1 1 0;
  min-height: 200px;
  max-height: calc(100vh - 620px);
  overflow: auto;
}
.member-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 14px;
  line-height: 22px;
  letter-spacing: 0.1px;
}
.member-table th {
  padding: 8px 10px;
  font-size: 11px;
  line-height: 20px;
  font-weight: 500;
  text-align: left;
  color: rgba(20, 20, 20, 0.6);
  background: #f7f7f7;
}
html.dark .member-table th {
  color: rgba(255, 255, 255, 0.6);
  background: #26262b;
}
.member-table td {
  padding: 8px 10px;
  border-top: 1px solid rgba(20, 20, 20, 0.15);
  text-align: left;
  vertical-align: top;
}
html.dark .member-table td {
  border-top-color: rgba(255, 255, 255, 0.15);
}
.col-secondary {
  color: rgba(20, 20, 20, 0.6);
}
html.dark .col-secondary {
  color: rgba(255, 255, 255, 0.6);
}
.col-right,
.col-right-strong {
  text-align: right;
}
.col-right-strong {
  font-weight: 500;
}
.col-action-head {
  text-align: left;
}
.member-empty {
  padding: 14px;
  font-size: 12px;
  color: rgba(20, 20, 20, 0.6);
}
html.dark .member-empty {
  color: rgba(255, 255, 255, 0.6);
}
.unassigned-card-warn {
  background: rgba(255, 152, 0, 0.09);
}
.unassigned-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
}
.unassigned-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-top: 1px solid rgba(20, 20, 20, 0.05);
  font-size: 14px;
}
/* 未挂岗人员多时限高滚动，避免卡片无限撑高页面 */
.unassigned-list {
  max-height: 260px;
  overflow-y: auto;
}
html.dark .unassigned-row {
  border-top-color: rgba(255, 255, 255, 0.05);
}
.unassigned-empty {
  padding: 0 12px 12px;
  font-size: 12px;
  color: rgba(20, 20, 20, 0.6);
}
html.dark .unassigned-empty {
  color: rgba(255, 255, 255, 0.6);
}
</style>
