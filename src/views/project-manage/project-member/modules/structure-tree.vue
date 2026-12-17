<script setup lang="ts">
/** 左栏结构树：自定义行渲染分组→岗位，折叠/展开、选中高亮、超编红标、排序按钮边界置灰，操作显隐按按钮码 */
import { computed, ref } from 'vue';
import { NButton } from 'naive-ui';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import { formatHeadcount, isOver } from '../shared/headcount';

defineOptions({ name: 'StructureTree' });

interface Props {
  /** 空结构提示用项目标识 */
  project: { id: number; projectName: string } | null;
  overview: Api.DeptProjectMember.Overview | null;
  loading: boolean;
  selected: { type: 'group' | 'post'; id: number } | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'select', sel: { type: 'group' | 'post'; id: number }): void;
  (e: 'add-group'): void;
  (e: 'add-post', group: Api.DeptProjectMember.Group): void;
  (e: 'edit-group', group: Api.DeptProjectMember.Group): void;
  (e: 'delete-group', group: Api.DeptProjectMember.Group): void;
  (e: 'edit-post', post: Api.DeptProjectMember.Post, group: Api.DeptProjectMember.Group): void;
  (e: 'delete-post', post: Api.DeptProjectMember.Post, group: Api.DeptProjectMember.Group): void;
  (e: 'move-group', group: Api.DeptProjectMember.Group, direction: 'up' | 'down'): void;
  (e: 'move-post', post: Api.DeptProjectMember.Post, direction: 'up' | 'down'): void;
}

const emit = defineEmits<Emits>();

const { hasAuth } = useAuth();

const canStructAdd = computed(() => hasAuth('B_PROJECT_MEMBER::BTN_STRUCT_ADD'));
const canStructEdit = computed(() => hasAuth('B_PROJECT_MEMBER::BTN_STRUCT_EDIT'));
const canStructDelete = computed(() => hasAuth('B_PROJECT_MEMBER::BTN_STRUCT_DELETE'));
const canStructSort = computed(() => hasAuth('B_PROJECT_MEMBER::BTN_STRUCT_SORT'));

/** 折叠的分组 id 集合 */
const collapsedIds = ref(new Set<number>());

function toggleCollapse(groupId: number) {
  const next = new Set(collapsedIds.value);
  if (next.has(groupId)) {
    next.delete(groupId);
  } else {
    next.add(groupId);
  }
  collapsedIds.value = next;
}

function isSelected(type: 'group' | 'post', id: number) {
  return props.selected?.type === type && props.selected.id === id;
}

function onRowClick(type: 'group' | 'post', id: number) {
  emit('select', { type, id });
}

function postLabel(post: Api.DeptProjectMember.Post) {
  const text = formatHeadcount(post.attachedCount, post.headcount);
  return isOver(post.attachedCount, post.headcount)
    ? `${text} ${$t('page.projectManage.projectMember.tree.over')}`
    : text;
}

function groupSummary(group: Api.DeptProjectMember.Group) {
  return $t('page.projectManage.projectMember.tree.groupSummary', {
    posts: group.postCount,
    attached: group.attachedCount,
    headcount: group.headcount
  });
}

const groups = computed(() => props.overview?.groups ?? []);
</script>

<template>
  <NCard
    :title="$t('page.projectManage.projectMember.tree.title')"
    :bordered="false"
    size="small"
    class="card-wrapper h-full min-h-0 structure-card"
    :content-style="{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }"
  >
    <template #header-extra>
      <NButton v-if="canStructAdd" secondary @click="$emit('add-group')">
        <template #icon>
          <icon-ic-round-plus class="text-icon" />
        </template>
        {{ $t('page.projectManage.projectMember.tree.addGroup') }}
      </NButton>
    </template>

    <div v-if="groups.length" class="min-h-0 flex-1 flex flex-col">
      <div class="tree-scroll flex-1 min-h-0 overflow-y-auto">
        <div v-for="(group, gi) in groups" :key="group.id">
          <!-- 分组行 -->
          <div
            class="tree-row group-row"
            :class="{ 'tree-row-selected': isSelected('group', group.id) }"
            @click="onRowClick('group', group.id)"
          >
            <span
              class="tree-arrow"
              :class="{ 'tree-arrow-collapsed': collapsedIds.has(group.id) }"
              @click.stop="toggleCollapse(group.id)"
            >
              ▾
            </span>
            <span class="group-name">{{ group.groupName }}</span>
            <span class="text-12px op-60 ml-4px whitespace-nowrap">{{ groupSummary(group) }}</span>
            <span class="tree-actions" @click.stop>
              <NButton
                v-if="canStructAdd"
                text
                type="primary"
                size="tiny"
                class="structure-text-btn"
                @click="$emit('add-post', group)"
              >
                {{ $t('page.projectManage.projectMember.tree.addPost') }}
              </NButton>
              <NButton
                v-if="canStructEdit"
                text
                type="primary"
                size="tiny"
                class="structure-text-btn"
                @click="$emit('edit-group', group)"
              >
                {{ $t('page.projectManage.projectMember.tree.edit') }}
              </NButton>
              <NButton
                v-if="canStructDelete"
                text
                type="error"
                size="tiny"
                class="structure-text-btn"
                @click="$emit('delete-group', group)"
              >
                {{ $t('page.projectManage.projectMember.tree.delete') }}
              </NButton>
              <NButton
                v-if="canStructSort"
                text
                size="tiny"
                class="structure-text-btn text-op-60"
                :disabled="gi === 0"
                @click="$emit('move-group', group, 'up')"
              >
                {{ $t('page.projectManage.projectMember.tree.moveUp') }}
              </NButton>
              <NButton
                v-if="canStructSort"
                text
                size="tiny"
                class="structure-text-btn text-op-60"
                :disabled="gi === groups.length - 1"
                @click="$emit('move-group', group, 'down')"
              >
                {{ $t('page.projectManage.projectMember.tree.moveDown') }}
              </NButton>
            </span>
          </div>
          <!-- 岗位行（分组未折叠时） -->
          <template v-if="!collapsedIds.has(group.id)">
            <div
              v-for="post in group.posts"
              :key="post.id"
              class="tree-row post-row"
              :class="{ 'tree-row-selected': isSelected('post', post.id) }"
              @click="onRowClick('post', post.id)"
            >
              <span class="post-name">{{ post.postName }}</span>
              <span
                class="text-12px ml-4px whitespace-nowrap"
                :class="isOver(post.attachedCount, post.headcount) ? 'text-danger' : 'op-60'"
              >
                {{ postLabel(post) }}
              </span>
              <span class="tree-actions" @click.stop>
                <NButton
                  v-if="canStructEdit"
                  text
                  type="primary"
                  size="tiny"
                  class="structure-text-btn"
                  @click="$emit('edit-post', post, group)"
                >
                  {{ $t('page.projectManage.projectMember.tree.edit') }}
                </NButton>
                <NButton
                  v-if="canStructDelete"
                  text
                  type="error"
                  size="tiny"
                  class="structure-text-btn"
                  @click="$emit('delete-post', post, group)"
                >
                  {{ $t('page.projectManage.projectMember.tree.delete') }}
                </NButton>
                <NButton
                  v-if="canStructSort"
                  text
                  size="tiny"
                  class="structure-text-btn text-op-60"
                  :disabled="post.sort <= group.posts[0]?.sort"
                  @click="$emit('move-post', post, 'up')"
                >
                  {{ $t('page.projectManage.projectMember.tree.moveUp') }}
                </NButton>
                <NButton
                  v-if="canStructSort"
                  text
                  size="tiny"
                  class="structure-text-btn text-op-60"
                  :disabled="post.sort >= group.posts[group.posts.length - 1]?.sort"
                  @click="$emit('move-post', post, 'down')"
                >
                  {{ $t('page.projectManage.projectMember.tree.moveDown') }}
                </NButton>
              </span>
            </div>
            <div v-if="!group.posts.length" class="tree-empty">
              {{ $t('page.projectManage.projectMember.tree.noPost') }}
            </div>
          </template>
        </div>
      </div>
      <div class="tree-hint flex-none">{{ $t('page.projectManage.projectMember.tree.hint') }}</div>
    </div>
    <div v-else class="flex-1 flex flex-col gap-10px py-14px px-14px">
      <div class="text-12px op-60 leading-16.6px">
        {{ $t('page.projectManage.projectMember.empty.noGroup', { project: props.project?.projectName ?? '' }) }}
      </div>
      <slot name="copy-structure" />
    </div>
  </NCard>
</template>

<style scoped>
/* NCard 根转 flex 列，让 content 在 header 之下占满剩余高度（height:100% 会把 header 顶出） */
.structure-card {
  display: flex;
  flex-direction: column;
}
/* 内容滚动：确定 max-height 不依赖父级高度链，保证长列表一定可滚 */
.tree-scroll {
  max-height: calc(100vh - 300px);
  min-height: 200px;
}
.tree-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 10px;
  border-bottom: 1px solid rgba(20, 20, 20, 0.05);
  cursor: pointer;
}
.tree-row.post-row {
  padding-left: 36px;
}
.tree-row:hover {
  background: rgba(119, 119, 119, 0.06);
}
.tree-row-selected,
.tree-row-selected:hover {
  background: rgba(16, 132, 254, 0.09);
}
.tree-arrow {
  font-size: 14px;
  color: rgba(20, 20, 20, 0.6);
  margin-right: 4px;
  cursor: pointer;
  user-select: none;
}
html.dark .tree-arrow {
  color: rgba(255, 255, 255, 0.6);
}
.tree-arrow-collapsed {
  transform: rotate(-90deg);
}
.group-name {
  font-size: 14px;
  font-weight: 600;
}
.post-name {
  font-size: 14px;
}
.tree-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  white-space: nowrap;
}
.tree-empty {
  padding: 6px 10px 6px 36px;
  font-size: 12px;
  color: rgba(20, 20, 20, 0.6);
}
html.dark .tree-empty {
  color: rgba(255, 255, 255, 0.6);
}
.tree-hint {
  padding: 8px 12px;
  font-size: 12px;
  line-height: 16.6px;
  color: rgba(20, 20, 20, 0.6);
  border-top: 1px solid rgba(20, 20, 20, 0.05);
}
html.dark .tree-hint {
  color: rgba(255, 255, 255, 0.6);
  border-top-color: rgba(255, 255, 255, 0.05);
}
.structure-text-btn {
  font-size: 12px;
  padding: 0 4px;
}
</style>
