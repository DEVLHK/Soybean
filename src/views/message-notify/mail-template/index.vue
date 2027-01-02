<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NConfigProvider,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';
import {
  fetchAddMailTemplateScene,
  fetchAddMailTemplateVariable,
  fetchDeleteMailTemplateVariable,
  fetchMailTemplateDetail,
  fetchMailTemplateScenes,
  fetchPreviewMailTemplate,
  fetchSaveMailTemplate,
  fetchToggleMailTemplateStatus,
  fetchUpdateMailTemplateVariable
} from '@/service/api';
import type { MailTemplateSceneItem, MailTemplateVariable } from '@/service/api';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import { useMailTemplateThemeOverrides } from './modules/theme-overrides';

const { hasAuth } = useAuth();

function formatVarToken(key: string) {
  return `{{${key}}}`;
}
const themeOverrides = useMailTemplateThemeOverrides();
const message = useMessage();

const loadingScenes = ref(false);
const loadingDetail = ref(false);
const saving = ref(false);
const scenes = ref<MailTemplateSceneItem[]>([]);
const keyword = ref('');
const statusFilter = ref<'all' | 'enabled' | 'disabled' | 'unconfigured'>('all');
const activeCode = ref('');

const subject = ref('');
const bodyHtml = ref('');
const status = ref(0);
const variables = ref<MailTemplateVariable[]>([]);
const editing = ref(false);
const sceneName = ref('');

const editorHost = ref<HTMLDivElement | null>(null);
let quill: Quill | null = null;

const mentionVisible = ref(false);
const mentionQuery = ref('');
const mentionIndex = ref(0);
const mentionPos = ref({ top: 0, left: 0 });

const editKey = ref<string | null>(null);
const editForm = ref({ key: '', description: '' });

const addSceneVisible = ref(false);
const addSceneForm = ref({ sceneName: '', sceneCode: '' });
const addVarVisible = ref(false);
const addVarForm = ref({ key: '', description: '' });
const previewVisible = ref(false);
const previewSubject = ref('');
const previewBody = ref('');

const filteredMentions = computed(() => {
  const q = mentionQuery.value.toLowerCase();
  return variables.value.filter(v => !q || v.key.toLowerCase().includes(q) || v.description.toLowerCase().includes(q));
});

const uniqueMention = computed(() => (filteredMentions.value.length === 1 ? filteredMentions.value[0] : null));

async function loadScenes(selectCode?: string) {
  loadingScenes.value = true;
  const { data, error } = await fetchMailTemplateScenes({
    keyword: keyword.value || null,
    statusFilter: statusFilter.value
  });
  loadingScenes.value = false;
  if (error) return;
  scenes.value = data?.scenes || [];
  const next = selectCode || activeCode.value || scenes.value[0]?.sceneCode || '';
  if (next) {
    await selectScene(next);
  } else {
    activeCode.value = '';
  }
}

async function selectScene(code: string) {
  activeCode.value = code;
  editing.value = false;
  editKey.value = null;
  loadingDetail.value = true;
  const { data, error } = await fetchMailTemplateDetail(code);
  loadingDetail.value = false;
  if (error || !data) return;
  sceneName.value = data.sceneName;
  subject.value = data.subject;
  bodyHtml.value = data.bodyHtml;
  status.value = data.status;
  variables.value = data.variables || [];
  await nextTick();
  if (quill) {
    quill.root.innerHTML = data.bodyHtml || '';
    quill.enable(false);
  }
}

function ensureQuill() {
  if (!editorHost.value || quill) return;
  quill = new Quill(editorHost.value, {
    theme: 'snow',
    modules: {
      toolbar: [['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['link'], ['clean']]
    },
    readOnly: true
  });
  quill.root.innerHTML = bodyHtml.value || '';
  quill.on('text-change', () => {
    if (!editing.value) return;
    bodyHtml.value = quill?.root.innerHTML || '';
    detectMention();
  });
  quill.root.addEventListener('keydown', onEditorKeydown as EventListener);
}

function detectMention() {
  if (!quill) return;
  const sel = quill.getSelection();
  if (!sel) {
    mentionVisible.value = false;
    return;
  }
  const textBefore = quill.getText(0, sel.index);
  const at = textBefore.lastIndexOf('@');
  if (at < 0) {
    mentionVisible.value = false;
    return;
  }
  const fragment = textBefore.slice(at + 1);
  if (/\s/.test(fragment) || fragment.length > 32) {
    mentionVisible.value = false;
    return;
  }
  mentionQuery.value = fragment;
  mentionIndex.value = 0;
  mentionVisible.value = filteredMentions.value.length > 0;
  const bounds = quill.getBounds(sel.index);
  if (!bounds) return;
  mentionPos.value = { top: bounds.top + bounds.height + 28, left: Math.max(8, bounds.left) };
}

function insertMention(v: MailTemplateVariable) {
  if (!quill) return;
  const sel = quill.getSelection(true);
  if (!sel) return;
  const textBefore = quill.getText(0, sel.index);
  const at = textBefore.lastIndexOf('@');
  if (at < 0) return;
  const deleteLen = sel.index - at;
  quill.deleteText(at, deleteLen, 'user');
  quill.insertText(at, `{{${v.key}}}`, 'user');
  quill.setSelection(at + v.key.length + 4, 0, 'user');
  mentionVisible.value = false;
  bodyHtml.value = quill.root.innerHTML || '';
}

function onEditorKeydown(ev: KeyboardEvent) {
  if (!mentionVisible.value) return;
  if (ev.key === 'ArrowDown') {
    ev.preventDefault();
    mentionIndex.value = (mentionIndex.value + 1) % Math.max(filteredMentions.value.length, 1);
  } else if (ev.key === 'ArrowUp') {
    ev.preventDefault();
    mentionIndex.value =
      (mentionIndex.value - 1 + filteredMentions.value.length) % Math.max(filteredMentions.value.length, 1);
  } else if (ev.key === 'Enter' || ev.key === 'Tab') {
    const item = uniqueMention.value || filteredMentions.value[mentionIndex.value];
    if (item) {
      ev.preventDefault();
      insertMention(item);
    }
  } else if (ev.key === 'Escape') {
    mentionVisible.value = false;
  }
}

function startEdit() {
  if (!hasAuth('B_MAIL_TEMPLATE::BTN_EDIT')) return;
  editing.value = true;
  quill?.enable(true);
}

async function save() {
  if (!activeCode.value) return;
  saving.value = true;
  bodyHtml.value = quill?.root.innerHTML || bodyHtml.value;
  const { data, error } = await fetchSaveMailTemplate({
    sceneCode: activeCode.value,
    subject: subject.value,
    bodyHtml: bodyHtml.value
  });
  saving.value = false;
  if (error) return;
  status.value = data?.status ?? status.value;
  editing.value = false;
  quill?.enable(false);
  message.success($t('common.updateSuccess'));
  await loadScenes(activeCode.value);
}

async function toggleEnabled(val: boolean) {
  if (!activeCode.value || status.value === 0) return;
  const next = val ? 1 : 2;
  const { error } = await fetchToggleMailTemplateStatus({ sceneCode: activeCode.value, status: next });
  if (error) {
    // revert visual
    return;
  }
  status.value = next;
  await loadScenes(activeCode.value);
}

async function submitAddScene() {
  const code = addSceneForm.value.sceneCode.trim().toUpperCase();
  const name = addSceneForm.value.sceneName.trim();
  if (!name || !code) {
    message.warning($t('page.messageNotify.mailTemplate.sceneRequired'));
    return;
  }
  const { data, error } = await fetchAddMailTemplateScene({ sceneName: name, sceneCode: code });
  if (error) return;
  addSceneVisible.value = false;
  addSceneForm.value = { sceneName: '', sceneCode: '' };
  message.success($t('common.addSuccess'));
  await loadScenes(data?.sceneCode || code);
  startEdit();
}

async function submitAddVar() {
  if (!activeCode.value) return;
  const key = addVarForm.value.key.trim();
  if (!key) return;
  const { error } = await fetchAddMailTemplateVariable({
    sceneCode: activeCode.value,
    key,
    token: key,
    description: addVarForm.value.description.trim()
  });
  if (error) return;
  addVarVisible.value = false;
  addVarForm.value = { key: '', description: '' };
  await selectScene(activeCode.value);
}

function beginEditVar(v: MailTemplateVariable) {
  if (!hasAuth('B_MAIL_TEMPLATE::BTN_EDIT_VARIABLE')) return;
  editKey.value = v.key;
  editForm.value = { key: v.key, description: v.description };
}

async function saveEditVar() {
  if (!activeCode.value || !editKey.value) return;
  const { error } = await fetchUpdateMailTemplateVariable({
    sceneCode: activeCode.value,
    oldKey: editKey.value,
    key: editForm.value.key.trim(),
    token: editForm.value.key.trim(),
    description: editForm.value.description.trim()
  });
  if (error) return;
  editKey.value = null;
  await selectScene(activeCode.value);
}

async function removeVar(v: MailTemplateVariable) {
  if (!activeCode.value) return;
  const { error } = await fetchDeleteMailTemplateVariable({ sceneCode: activeCode.value, key: v.key });
  if (error) return;
  await selectScene(activeCode.value);
}

async function openPreview() {
  if (!activeCode.value) return;
  const sample: Record<string, string> = {};
  variables.value.forEach(v => {
    sample[v.key] = v.key === 'newPassword' ? '********' : `${v.key}_demo`;
  });
  const { data, error } = await fetchPreviewMailTemplate({ sceneCode: activeCode.value, variables: sample });
  if (error) return;
  previewSubject.value = data?.subject || '';
  previewBody.value = data?.bodyHtml || '';
  previewVisible.value = true;
}

const statusOptions = computed(() => [
  { label: $t('page.messageNotify.mailTemplate.filterAll'), value: 'all' },
  { label: $t('page.messageNotify.mailTemplate.filterEnabled'), value: 'enabled' },
  { label: $t('page.messageNotify.mailTemplate.filterDisabled'), value: 'disabled' },
  { label: $t('page.messageNotify.mailTemplate.filterUnconfigured'), value: 'unconfigured' }
]);

function statusLabel(s: number) {
  if (s === 1) return $t('page.messageNotify.mailTemplate.statusEnabled');
  if (s === 2) return $t('page.messageNotify.mailTemplate.statusDisabled');
  return $t('page.messageNotify.mailTemplate.statusUnconfigured');
}

watch(statusFilter, () => loadScenes());

onMounted(async () => {
  await nextTick();
  ensureQuill();
  await loadScenes();
});

onBeforeUnmount(() => {
  quill = null;
});
</script>

<template>
  <NConfigProvider :theme-overrides="themeOverrides" class="h-full">
    <div class="mail-tpl h-full flex gap-12px overflow-hidden px-8px">
      <NCard
        size="small"
        class="left-pane w-300px min-w-280px flex-col"
        content-style="padding: 12px; display:flex; flex-direction:column; height:100%;"
      >
        <div class="mb-8px flex items-center justify-between gap-8px">
          <div class="text-14px font-600">{{ $t('page.messageNotify.mailTemplate.sceneList') }}</div>
          <NButton
            v-if="hasAuth('B_MAIL_TEMPLATE::BTN_ADD_SCENE')"
            round
            size="tiny"
            type="primary"
            @click="addSceneVisible = true"
          >
            {{ $t('page.messageNotify.mailTemplate.addScene') }}
          </NButton>
        </div>
        <NInput
          v-model:value="keyword"
          round
          size="small"
          clearable
          class="mb-8px"
          :placeholder="$t('page.messageNotify.mailTemplate.searchScene')"
          @keyup.enter="loadScenes()"
        />
        <NSelect v-model:value="statusFilter" size="small" class="mb-8px" :options="statusOptions" />
        <NButton
          v-if="hasAuth('B_MAIL_TEMPLATE::BTN_ADD_SCENE')"
          round
          size="small"
          block
          class="mb-8px"
          @click="addSceneVisible = true"
        >
          {{ $t('page.messageNotify.mailTemplate.addScene') }}
        </NButton>
        <NSpin :show="loadingScenes" class="min-h-0 flex-1">
          <div class="min-h-0 flex-1 overflow-auto">
            <button
              v-for="s in scenes"
              :key="s.sceneCode"
              type="button"
              class="scene-item"
              :class="{ active: s.sceneCode === activeCode }"
              @click="selectScene(s.sceneCode)"
            >
              <div class="font-600 truncate">{{ s.sceneName }}</div>
              <div class="mt-4px flex items-center justify-between gap-8px text-12px opacity-70">
                <span class="font-mono">{{ s.sceneCode }}</span>
                <NTag size="tiny" round :bordered="false">{{ statusLabel(s.status) }}</NTag>
              </div>
            </button>
            <NEmpty v-if="!scenes.length" class="py-24px" :description="$t('common.noData')" />
          </div>
        </NSpin>
      </NCard>

      <NCard size="small" class="right-pane min-w-0 flex-1" content-style="padding: 16px; height:100%; overflow:auto;">
        <NSpin :show="loadingDetail">
          <template v-if="activeCode">
            <div class="mb-12px flex flex-wrap items-center justify-between gap-8px">
              <div>
                <div class="text-16px font-600">{{ sceneName }}</div>
                <div class="text-12px text-#636366 font-mono">{{ activeCode }}</div>
              </div>
              <NSpace>
                <div class="flex items-center gap-8px">
                  <span class="text-12px">{{ $t('page.messageNotify.mailTemplate.enabled') }}</span>
                  <NSwitch
                    :value="status === 1"
                    :disabled="status === 0 || !hasAuth('B_MAIL_TEMPLATE::BTN_TOGGLE') || editing"
                    @update:value="toggleEnabled"
                  />
                </div>
                <NButton v-if="hasAuth('B_MAIL_TEMPLATE::BTN_PREVIEW')" round size="small" @click="openPreview">
                  {{ $t('page.messageNotify.mailTemplate.preview') }}
                </NButton>
                <NButton
                  v-if="!editing && hasAuth('B_MAIL_TEMPLATE::BTN_EDIT')"
                  round
                  size="small"
                  type="primary"
                  @click="startEdit"
                >
                  {{ $t('common.edit') }}
                </NButton>
                <template v-if="editing">
                  <NButton round size="small" @click="selectScene(activeCode)">{{ $t('common.cancel') }}</NButton>
                  <NButton
                    v-if="hasAuth('B_MAIL_TEMPLATE::BTN_SAVE')"
                    round
                    size="small"
                    type="primary"
                    :loading="saving"
                    @click="save"
                  >
                    {{ $t('common.save') }}
                  </NButton>
                </template>
              </NSpace>
            </div>

            <div class="mb-12px">
              <div class="mb-6px text-12px font-600 text-#636366">
                {{ $t('page.messageNotify.mailTemplate.subject') }}
              </div>
              <NInput
                v-model:value="subject"
                :disabled="!editing"
                :placeholder="$t('page.messageNotify.mailTemplate.subjectPlaceholder')"
              />
            </div>

            <div class="mb-12px relative">
              <div class="mb-6px text-12px font-600 text-#636366">{{ $t('page.messageNotify.mailTemplate.body') }}</div>
              <div ref="editorHost" class="quill-host" />
              <div
                v-if="mentionVisible"
                class="mention-panel"
                :style="{ top: mentionPos.top + 'px', left: mentionPos.left + 'px' }"
              >
                <div
                  v-for="(v, idx) in filteredMentions"
                  :key="v.key"
                  class="mention-item"
                  :class="{ active: idx === mentionIndex || (uniqueMention && uniqueMention.key === v.key) }"
                  @mousedown.prevent="insertMention(v)"
                >
                  <div class="font-mono">{{ formatVarToken(v.key) }}</div>
                  <div class="text-12px opacity-70">{{ v.description || v.key }}</div>
                </div>
              </div>
            </div>

            <div class="mb-8px flex items-center justify-between">
              <div class="text-12px font-600 text-#636366">{{ $t('page.messageNotify.mailTemplate.variables') }}</div>
              <NButton
                v-if="hasAuth('B_MAIL_TEMPLATE::BTN_ADD_VARIABLE')"
                round
                size="tiny"
                :disabled="!activeCode"
                @click="addVarVisible = true"
              >
                {{ $t('page.messageNotify.mailTemplate.addVariable') }}
              </NButton>
            </div>
            <div class="var-table">
              <div class="var-head">
                <span>{{ $t('page.messageNotify.mailTemplate.colVariable') }}</span>
                <span>{{ $t('page.messageNotify.mailTemplate.colKey') }}</span>
                <span>{{ $t('page.messageNotify.mailTemplate.colDesc') }}</span>
                <span>{{ $t('common.operate') }}</span>
              </div>
              <div v-for="v in variables" :key="v.key" class="var-row">
                <span class="font-mono">{{ formatVarToken(v.key) }}</span>
                <template v-if="editKey === v.key">
                  <NInput v-model:value="editForm.key" size="small" />
                  <NInput v-model:value="editForm.description" size="small" />
                  <NSpace>
                    <NButton size="tiny" @click="editKey = null">{{ $t('common.cancel') }}</NButton>
                    <NButton size="tiny" type="primary" @click="saveEditVar">{{ $t('common.save') }}</NButton>
                  </NSpace>
                </template>
                <template v-else>
                  <span class="font-mono">{{ v.key }}</span>
                  <span>{{ v.description }}</span>
                  <NSpace>
                    <NButton
                      v-if="hasAuth('B_MAIL_TEMPLATE::BTN_EDIT_VARIABLE')"
                      text
                      type="primary"
                      size="tiny"
                      @click="beginEditVar(v)"
                    >
                      {{ $t('page.messageNotify.mailTemplate.editRow') }}
                    </NButton>
                    <NPopconfirm v-if="hasAuth('B_MAIL_TEMPLATE::BTN_DELETE_VARIABLE')" @positive-click="removeVar(v)">
                      <template #trigger>
                        <NButton text type="error" size="tiny">{{ $t('common.delete') }}</NButton>
                      </template>
                      {{ $t('page.messageNotify.mailTemplate.deleteVarConfirm') }}
                    </NPopconfirm>
                  </NSpace>
                </template>
              </div>
              <NEmpty v-if="!variables.length" class="py-16px" :description="$t('common.noData')" />
            </div>
          </template>
          <NEmpty v-else class="py-48px" :description="$t('page.messageNotify.mailTemplate.emptyScene')" />
        </NSpin>
      </NCard>

      <NModal
        v-model:show="addSceneVisible"
        preset="card"
        class="w-480px"
        :title="$t('page.messageNotify.mailTemplate.addScene')"
        :mask-closable="false"
      >
        <NForm label-placement="top">
          <NFormItem :label="$t('page.messageNotify.mailTemplate.sceneName')">
            <NInput v-model:value="addSceneForm.sceneName" />
          </NFormItem>
          <NFormItem :label="$t('page.messageNotify.mailTemplate.sceneCode')">
            <NInput v-model:value="addSceneForm.sceneCode" placeholder="RESET_PASSWORD" />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton round size="small" @click="addSceneVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton round size="small" type="primary" @click="submitAddScene">{{ $t('common.save') }}</NButton>
          </NSpace>
        </template>
      </NModal>

      <NModal
        v-model:show="addVarVisible"
        preset="card"
        class="w-480px"
        :title="$t('page.messageNotify.mailTemplate.addVariable')"
        :mask-closable="false"
      >
        <NForm label-placement="top">
          <NFormItem :label="$t('page.messageNotify.mailTemplate.colKey')">
            <NInput v-model:value="addVarForm.key" />
          </NFormItem>
          <NFormItem :label="$t('page.messageNotify.mailTemplate.colDesc')">
            <NInput v-model:value="addVarForm.description" />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton round size="small" @click="addVarVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton round size="small" type="primary" @click="submitAddVar">{{ $t('common.save') }}</NButton>
          </NSpace>
        </template>
      </NModal>

      <NModal
        v-model:show="previewVisible"
        preset="card"
        class="w-640px"
        :title="$t('page.messageNotify.mailTemplate.preview')"
      >
        <div class="mb-8px font-600">{{ previewSubject }}</div>
        <div class="preview-body" v-html="previewBody"></div>
      </NModal>
    </div>
  </NConfigProvider>
</template>

<style scoped>
.mail-tpl {
  height: 100%;
}
.left-pane,
.right-pane {
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.scene-item {
  width: 100%;
  text-align: left;
  border: 0;
  background: transparent;
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 4px;
  cursor: pointer;
}
.scene-item.active {
  background: #0066cc;
  color: #fff;
}
.scene-item.active :deep(.n-tag) {
  color: #fff;
}
.quill-host {
  min-height: 220px;
  background: #fff;
  border-radius: 8px;
}
.mention-panel {
  position: absolute;
  z-index: 20;
  min-width: 220px;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.14);
  padding: 6px;
}
.mention-item {
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
}
.mention-item.active,
.mention-item:hover {
  background: rgba(0, 102, 204, 0.1);
}
.var-table {
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  overflow: hidden;
}
.var-head,
.var-row {
  display: grid;
  grid-template-columns: 1.2fr 1fr 1.4fr 140px;
  gap: 8px;
  padding: 10px 12px;
  align-items: center;
}
.var-head {
  background: #f5f5f7;
  font-size: 12px;
  font-weight: 600;
  color: #636366;
}
.var-row + .var-row {
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}
.preview-body {
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  padding: 12px;
  min-height: 160px;
}
</style>
