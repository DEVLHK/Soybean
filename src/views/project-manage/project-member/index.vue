<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { localStg } from '@/utils/storage';
import {
  fetchProjectMemberAddMembers,
  fetchProjectMemberCopyStructure,
  fetchProjectMemberDeleteGroup,
  fetchProjectMemberDeletePost,
  fetchProjectMemberMoveGroup,
  fetchProjectMemberMovePost,
  fetchProjectMemberOverview,
  fetchProjectMemberProjects,
  fetchProjectMemberRemoveMember
} from '@/service/api';
import { $t } from '@/locales';
import { getLastProjectId, setLastProjectId } from './shared/last-project';
import AddMemberModal from './modules/add-member-modal.vue';
import GroupOperateModal from './modules/group-operate-modal.vue';
import type { OperateType } from './modules/group-operate-modal.vue';
import MemberPanel from './modules/member-panel.vue';
import PostOperateModal from './modules/post-operate-modal.vue';
import StatsPanel from './modules/stats-panel.vue';
import StructureTree from './modules/structure-tree.vue';

/** 组件名必须与路由名完全一致（Vue KeepAlive include 精确匹配 name）才能被页签缓存 */
defineOptions({ name: 'project-manage_project-member' });

const route = useRoute();
const router = useRouter();

// ---------- 项目列表与当前项目 ----------

const projects = ref<Api.DeptProjectMember.ProjectOption[]>([]);
const projectsLoading = ref(false);

const currentProjectId = ref<number | null>(null);
const currentProjectName = computed(() => projects.value.find(p => p.id === currentProjectId.value)?.projectName ?? '');

const projectOptions = computed(() => projects.value.map(p => ({ label: p.projectName, value: p.id })));

/** 空项目复制结构的来源列表：其他已有分组的启用普通项目 */
const structureSources = computed(() => projects.value.filter(p => p.hasStructure && p.id !== currentProjectId.value));

// ---------- 跳转提示条 ----------

const showJumped = ref(false);
const projectChangedInPage = ref(false);
const jumpedProject = computed(() => projects.value.find(p => p.id === currentProjectId.value)?.projectName ?? '');

// ---------- 左栏选中 ----------

const selected = ref<{ type: 'group' | 'post'; id: number } | null>(null);

// ---------- 概览 ----------

const overview = ref<Api.DeptProjectMember.Overview | null>(null);
const overviewLoading = ref(false);
const overviewLoadFailed = ref(false);

// ---------- 页签：成员维护 / 统计（只存组件内存，D27、D34） ----------

const activeTab = ref<'members' | 'stats'>('members');

// ---------- 项目级岗位名过滤 ----------

/** 选岗位名 → 展示全项目该岗位名下所有人员；与左树选择互斥（一方生效清另一方） */
const postNameFilter = ref<string | null>(null);

const postNameOptions = computed(() => {
  // 同名岗位跨分组汇总挂岗人数（attachedCount 为在职成员数）
  const counts = new Map<string, number>();
  for (const g of overview.value?.groups ?? []) {
    for (const p of g.posts) {
      counts.set(p.postName, (counts.get(p.postName) ?? 0) + p.attachedCount);
    }
  }
  return [...counts.entries()].map(([name, count]) => ({
    label: $t('page.projectManage.projectMember.postNameOption', { name, n: count }),
    value: name
  }));
});

/** 默认选中：第一个岗位；无岗位则第一个分组 */
function defaultSelection(): { type: 'group' | 'post'; id: number } | null {
  const data = overview.value;
  if (!data) return null;
  const firstPost = data.groups[0]?.posts[0];
  if (firstPost) return { type: 'post', id: firstPost.id };
  return data.groups[0] ? { type: 'group', id: data.groups[0].id } : null;
}

/** 点左树：清空岗位名过滤 */
function onTreeSelect(sel: { type: 'group' | 'post'; id: number }) {
  postNameFilter.value = null;
  selected.value = sel;
}

/** 选/清岗位名：选中时清左树；清空时若左树无选中则回默认 */
function onPostNameFilter(value: string | null) {
  postNameFilter.value = value;
  if (value) {
    selected.value = null;
    return;
  }
  if (!selected.value) selected.value = defaultSelection();
}

async function loadOverview() {
  if (!currentProjectId.value) return;
  overviewLoading.value = true;
  overviewLoadFailed.value = false;
  const { data, error } = await fetchProjectMemberOverview({ deptProjectId: currentProjectId.value });
  overviewLoading.value = false;
  if (error || !data) {
    overviewLoadFailed.value = true;
    return;
  }
  overview.value = data;
  // 项目级岗位名过滤激活：树选中保持为空，不影响过滤视图
  if (postNameFilter.value) return;
  // 已有选中且在新概览中仍存在（挂岗/移除等刷新后 id 不变）→ 保持，不重置回第一个岗位
  const cur = selected.value;
  const kept =
    cur?.type === 'post'
      ? data.groups.some(g => g.posts.some(p => p.id === cur.id))
      : cur?.type === 'group'
        ? data.groups.some(g => g.id === cur.id)
        : false;
  if (kept) return;
  selected.value = defaultSelection();
}

async function loadProjects() {
  projectsLoading.value = true;
  const { data, error } = await fetchProjectMemberProjects();
  projectsLoading.value = false;
  if (error || !data) return;

  projects.value = data.projects;
  if (!data.projects.length) {
    currentProjectId.value = null;
    overview.value = null;
    return;
  }

  // 默认项目（D12、D16）：URL projectId → 本地记录 → 第一个启用的普通项目；失效静默退回
  const urlProjectId = Number(route.query.projectId);
  const fromUrl = Number.isFinite(urlProjectId) && data.projects.some(p => p.id === urlProjectId);
  const lastId = getLastProjectId(Number(localStg.get('lastLoginUserId') ?? 0));
  let target: number | null = null;
  if (fromUrl) {
    target = urlProjectId;
  } else if (lastId && data.projects.some(p => p.id === lastId)) {
    target = lastId;
  } else {
    target = data.projects[0]?.id ?? null;
  }
  showJumped.value = fromUrl;
  projectChangedInPage.value = false;
  selectProject(target, { fromInit: true });
}

function selectProject(projectId: number | null, opts?: { fromInit?: boolean }) {
  currentProjectId.value = projectId;
  selected.value = null;
  postNameFilter.value = null;
  if (!opts?.fromInit) {
    // 换项目：更新 URL 的 projectId 并写本地记录；提示条消失
    projectChangedInPage.value = true;
    showJumped.value = false;
    if (projectId) {
      router.replace({ query: { ...route.query, projectId: String(projectId) } });
      const userId = Number(localStg.get('lastLoginUserId') ?? 0);
      if (userId) setLastProjectId(userId, projectId);
    }
  }
  void loadOverview();
}

function onProjectSelect(value: number | null) {
  // 页面内换项目：提示条消失，URL 与本地记录同步（selectProject 内处理）
  selectProject(value);
}

function backToDist() {
  showJumped.value = false;
  void router.push({ name: 'dept_project-dist' });
}

// ---------- 错误处理 ----------

function readErrorCode(error: unknown): string | null {
  return (error as { response?: { data?: { code?: string } } }).response?.data?.code ?? null;
}

function reloadAfterE7426() {
  // E7426：回到默认项目并刷新
  projectChangedInPage.value = false;
  loadProjects();
}

function handleOperationError(error: unknown) {
  const code = readErrorCode(error);
  if (code === 'E7426') {
    window.$message?.error($t('page.projectManage.projectMember.errors.E7426'));
    reloadAfterE7426();
    return;
  }
  if (code === 'E7427') {
    window.$message?.error($t('page.projectManage.projectMember.errors.E7427'));
    loadOverview();
    return;
  }
  if (code === 'E7425') {
    window.$message?.error($t('page.projectManage.projectMember.errors.E7425'));
    loadOverview();
    return;
  }
  if (code === 'E3008') {
    window.$message?.error($t('page.projectManage.projectMember.errors.E3008'));
  }
}

// ---------- 结构操作 ----------

const groupModalVisible = ref(false);
const groupOperateType = ref<OperateType>('add');
const editingGroup = ref<Api.DeptProjectMember.Group | null>(null);

function openAddGroup() {
  groupOperateType.value = 'add';
  editingGroup.value = null;
  groupModalVisible.value = true;
}

function openEditGroup(group: Api.DeptProjectMember.Group) {
  groupOperateType.value = 'edit';
  editingGroup.value = group;
  groupModalVisible.value = true;
}

async function handleGroupSubmitted() {
  await loadOverview();
}

function onDeleteGroup(group: Api.DeptProjectMember.Group) {
  window.$dialog?.warning({
    title: $t('page.projectManage.projectMember.modal.deleteGroupTitle', { name: group.groupName }),
    content:
      group.postCount > 0
        ? $t('page.projectManage.projectMember.modal.deleteGroupWithPosts', { n: group.postCount })
        : $t('page.projectManage.projectMember.modal.deleteGroupNoPosts'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error, data } = await fetchProjectMemberDeleteGroup({ id: group.id });
      if (error) {
        if (readErrorCode(error) === 'E7423') {
          const memberCount =
            (error.response?.data?.data as unknown as { memberCount?: number } | undefined)?.memberCount ?? 0;
          window.$dialog?.error({
            title: $t('page.projectManage.projectMember.modal.blockedTitle'),
            content: $t('page.projectManage.projectMember.modal.blockedGroup', {
              name: group.groupName,
              n: memberCount
            }),
            positiveText: $t('page.projectManage.projectMember.modal.blockedOk')
          });
          return;
        }
        handleOperationError(error);
        return;
      }
      void data;
      await loadOverview();
    }
  });
}

async function onMoveGroup(group: Api.DeptProjectMember.Group, direction: 'up' | 'down') {
  const { error } = await fetchProjectMemberMoveGroup({ id: group.id, direction });
  if (error) {
    handleOperationError(error);
    return;
  }
  await loadOverview();
}

// ---------- 岗位操作 ----------

const postModalVisible = ref(false);
const postOperateType = ref<OperateType>('add');
const editingPost = ref<Api.DeptProjectMember.Post | null>(null);
const postModalGroup = ref<Api.DeptProjectMember.Group | null>(null);

function openAddPost(group: Api.DeptProjectMember.Group) {
  postOperateType.value = 'add';
  editingPost.value = null;
  postModalGroup.value = group;
  postModalVisible.value = true;
}

function openEditPost(post: Api.DeptProjectMember.Post, group: Api.DeptProjectMember.Group) {
  postOperateType.value = 'edit';
  editingPost.value = post;
  postModalGroup.value = group;
  postModalVisible.value = true;
}

async function handlePostSubmitted() {
  await loadOverview();
}

function onDeletePost(post: Api.DeptProjectMember.Post) {
  window.$dialog?.warning({
    title: $t('page.projectManage.projectMember.modal.deletePostTitle', { name: post.postName }),
    content: $t('page.projectManage.projectMember.modal.deletePostEmpty'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchProjectMemberDeletePost({ id: post.id });
      if (error) {
        if (readErrorCode(error) === 'E7424') {
          const memberCount =
            (error.response?.data?.data as unknown as { memberCount?: number } | undefined)?.memberCount ?? 0;
          window.$dialog?.error({
            title: $t('page.projectManage.projectMember.modal.blockedTitle'),
            content: $t('page.projectManage.projectMember.modal.blockedPost', {
              name: post.postName,
              n: memberCount
            }),
            positiveText: $t('page.projectManage.projectMember.modal.blockedOk')
          });
          return;
        }
        handleOperationError(error);
        return;
      }
      await loadOverview();
    }
  });
}

async function onMovePost(post: Api.DeptProjectMember.Post, direction: 'up' | 'down') {
  const { error } = await fetchProjectMemberMovePost({ id: post.id, direction });
  if (error) {
    handleOperationError(error);
    return;
  }
  await loadOverview();
}

// ---------- 复制结构 ----------

const copySourceId = ref<number | null>(null);
const copying = ref(false);

async function handleCopyStructure() {
  if (!currentProjectId.value || !copySourceId.value) return;
  copying.value = true;
  const { error } = await fetchProjectMemberCopyStructure({
    sourceProjectId: copySourceId.value,
    targetProjectId: currentProjectId.value
  });
  copying.value = false;
  if (error) {
    handleOperationError(error);
    return;
  }
  window.$message?.success($t('common.updateSuccess'));
  await loadOverview();
}

// ---------- 成员操作 ----------

const addMemberVisible = ref(false);
const addMemberPost = ref<Api.DeptProjectMember.Post | null>(null);
const addMemberGroup = ref<Api.DeptProjectMember.Group | null>(null);

function openAddMembers(post: Api.DeptProjectMember.Post, group: Api.DeptProjectMember.Group) {
  addMemberPost.value = post;
  addMemberGroup.value = group;
  addMemberVisible.value = true;
}

async function handleMembersAdded() {
  await loadOverview();
}

async function onAttach(member: { employeeId: number }, post: Api.DeptProjectMember.Post) {
  const { error } = await fetchProjectMemberAddMembers({ postId: post.id, employeeIds: [member.employeeId] });
  if (error) {
    handleOperationError(error);
    return;
  }
  await loadOverview();
}

function onRemoveMember(
  member: Api.DeptProjectMember.MemberItem,
  post: Api.DeptProjectMember.Post,
  group: Api.DeptProjectMember.Group
) {
  window.$dialog?.warning({
    title: $t('page.projectManage.projectMember.modal.removeTitle'),
    content: $t('page.projectManage.projectMember.modal.removeContent', {
      member: member.empName,
      path: `${group.groupName} / ${post.postName}`,
      project: currentProjectName.value
    }),
    positiveText: $t('page.projectManage.projectMember.modal.removeConfirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      if (!currentProjectId.value) return;
      const { error } = await fetchProjectMemberRemoveMember({
        deptProjectId: currentProjectId.value,
        employeeId: member.employeeId
      });
      if (error) {
        handleOperationError(error);
        return;
      }
      await loadOverview();
    }
  });
}

// ---------- 初始化 ----------

onMounted(() => {
  loadProjects();
});
</script>

<template>
  <div class="h-full min-h-500px flex-col-stretch gap-12px overflow-y-auto overflow-x-hidden">
    <!-- 加载失败 -->
    <NResult v-if="overviewLoadFailed" status="error" :title="$t('page.projectManage.projectMember.loadFail')">
      <template #footer>
        <NButton type="primary" @click="loadProjects">{{ $t('page.projectManage.projectMember.retry') }}</NButton>
      </template>
    </NResult>

    <template v-else>
      <!-- 跳转提示条 -->
      <NAlert v-if="showJumped" type="info">
        <template #header>{{ $t('page.projectManage.projectMember.jumpedTitle') }}</template>
        {{
          $t('page.projectManage.projectMember.jumpedDesc', {
            project: jumpedProject,
            url: `/project-manage/project-member?projectId=${currentProjectId ?? ''}`
          })
        }}
        <NButton text type="primary" size="tiny" class="ml-8px" @click="backToDist">
          {{ $t('page.projectManage.projectMember.backToDist') }}
        </NButton>
      </NAlert>

      <!-- 项目选择条 -->
      <NCard :bordered="false" size="small" class="card-wrapper">
        <div class="flex flex-wrap items-center gap-10px">
          <span class="text-12px op-60">{{ $t('page.projectManage.projectMember.project') }}</span>
          <NSelect
            v-model:value="currentProjectId"
            class="w-200px"
            :options="projectOptions"
            :placeholder="$t('page.projectManage.projectMember.projectPlaceholder')"
            @update:value="onProjectSelect"
          />
          <template v-if="activeTab === 'members'">
            <span class="text-12px op-60 whitespace-nowrap">{{ $t('page.projectManage.projectMember.postName') }}</span>
            <NSelect
              class="w-200px"
              clearable
              filterable
              :value="postNameFilter"
              :options="postNameOptions"
              :placeholder="$t('page.projectManage.projectMember.postNamePlaceholder')"
              @update:value="onPostNameFilter"
            />
          </template>
          <span class="text-12px op-60 whitespace-nowrap">
            {{
              $t('page.projectManage.projectMember.summary', {
                invested: overview?.stats.investedCount ?? 0,
                attached: overview?.stats.attachedCount ?? 0,
                unassigned: overview?.stats.unassignedCount ?? 0,
                over: overview?.stats.overPostCount ?? 0
              })
            }}
          </span>
        </div>
      </NCard>

      <!-- 页签：成员维护 / 统计（只存组件内存，D27、D34） -->
      <NTabs v-model:value="activeTab" type="line">
        <NTabPane name="members" :tab="$t('page.projectManage.projectMember.tabMembers')" display-directive="show">
          <!-- 两栏 -->
          <NSpin :show="overviewLoading" class="flex-1 min-h-0" content-class="h-full">
            <NGrid
              cols="1 l:3"
              responsive="screen"
              item-responsive
              :x-gap="16"
              :y-gap="16"
              class="member-grid h-full min-h-0"
            >
              <NGridItem span="1 l:1" class="h-full min-h-0 overflow-hidden">
                <StructureTree
                  :project="{ id: currentProjectId ?? 0, projectName: currentProjectName }"
                  :overview="overview"
                  :loading="overviewLoading"
                  :selected="selected"
                  @select="onTreeSelect"
                  @add-group="openAddGroup"
                  @add-post="openAddPost"
                  @edit-group="openEditGroup"
                  @delete-group="onDeleteGroup"
                  @edit-post="openEditPost"
                  @delete-post="onDeletePost"
                  @move-group="onMoveGroup"
                  @move-post="onMovePost"
                >
                  <template #copy-structure>
                    <div v-if="structureSources.length" class="flex items-center gap-8px">
                      <NSelect
                        v-model:value="copySourceId"
                        size="small"
                        class="w-130px"
                        :options="structureSources.map(p => ({ label: p.projectName, value: p.id }))"
                      />
                      <NButton secondary :loading="copying" @click="handleCopyStructure">
                        {{ $t('page.projectManage.projectMember.empty.copyStructure') }}
                      </NButton>
                    </div>
                  </template>
                </StructureTree>
              </NGridItem>
              <NGridItem span="1 l:2" class="h-full min-h-0 overflow-hidden">
                <MemberPanel
                  :project-name="currentProjectName"
                  :overview="overview"
                  :selected="selected"
                  :post-name-filter="postNameFilter"
                  @add-members="openAddMembers"
                  @remove-member="onRemoveMember"
                  @attach="onAttach"
                />
              </NGridItem>
            </NGrid>
          </NSpin>
        </NTabPane>
        <NTabPane name="stats" :tab="$t('page.projectManage.projectMember.tabStats')" display-directive="show">
          <StatsPanel :overview="overview" />
        </NTabPane>
      </NTabs>

      <!-- 没有可维护的项目 -->
      <NCard v-if="!projectsLoading && !projects.length" :bordered="false" size="small" class="card-wrapper">
        <NEmpty :description="$t('page.projectManage.projectMember.noProjects')">
          <template #extra>
            <NButton secondary @click="() => router.push({ name: 'dept_project' })">
              {{ $t('page.projectManage.projectMember.goDeptProject') }}
            </NButton>
          </template>
        </NEmpty>
      </NCard>
    </template>

    <!-- 新增 / 编辑分组 -->
    <GroupOperateModal
      v-model:visible="groupModalVisible"
      :operate-type="groupOperateType"
      :dept-project-id="currentProjectId ?? 0"
      :project-name="currentProjectName"
      :group-name="editingGroup?.groupName"
      :group-id="editingGroup?.id"
      @submitted="handleGroupSubmitted"
    />

    <!-- 新增 / 编辑岗位 -->
    <PostOperateModal
      v-model:visible="postModalVisible"
      :operate-type="postOperateType"
      :group-id="postModalGroup?.id ?? 0"
      :group-name="postModalGroup?.groupName ?? ''"
      :post-id="editingPost?.id"
      :post-name="editingPost?.postName"
      :headcount="editingPost?.headcount"
      @submitted="handlePostSubmitted"
    />

    <!-- 添加成员 -->
    <AddMemberModal
      v-model:visible="addMemberVisible"
      :post-id="addMemberPost?.id ?? 0"
      :group-name="addMemberGroup?.groupName ?? ''"
      :post-name="addMemberPost?.postName ?? ''"
      :headcount="addMemberPost?.headcount ?? 0"
      :project-name="currentProjectName"
      @submitted="handleMembersAdded"
    />
  </div>
</template>

<style scoped>
/* NGrid 隐式行默认 auto，会切断 h-full 高度链；改为每行撑满剩余高度（窄屏两行时各占一半） */
.member-grid {
  grid-auto-rows: minmax(0, 1fr);
}
.text-danger {
  color: #c21d2e;
}
html.dark .text-danger {
  color: #ff8189;
}
</style>
