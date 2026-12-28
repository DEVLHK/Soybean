<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { useProjectContextStore } from '@/store/modules/project-context';
import type { ReleaseDict } from '../../release-apply/shared/constants';
import { readMarkdownFile, titleFromMarkdownFile } from '../shared/markdown';

defineOptions({ name: 'ReleaseManualMetaModal' });

const props = defineProps<{ dict: ReleaseDict; initial: Api.ReleaseManage.ManualSaveBody; saving: boolean }>();
const emit = defineEmits<{ (e: 'submit', body: Api.ReleaseManage.ManualSaveBody): void }>();
const visible = defineModel<boolean>('visible', { default: false });

const message = useMessage();
const dialog = useDialog();
const model = ref<Api.ReleaseManage.ManualSaveBody>({ ...props.initial });

watch(visible, show => {
  if (show) model.value = { ...props.initial };
});

const projectContext = useProjectContextStore();

/** 系统标准文档编号 SOP-CHxx[-语言]：修改 SOP 章节时，同步更新编号中的章节段，避免编号停留在原章节（如 CH00） */
const STD_DOC_CODE = /^(SOP-)(CH\d+)((?:-[A-Za-z]{2})?)$/i;
watch(
  () => model.value.chapter,
  chapter => {
    const ch = (chapter || '').trim();
    const m = STD_DOC_CODE.exec((model.value.docCode || '').trim());
    if (ch && m && m[2].toUpperCase() !== ch.toUpperCase()) {
      model.value.docCode = `${m[1]}${ch.toUpperCase()}${m[3]}`;
    }
  }
);

/** 所属范围：当前项目或全局共用；编辑其他项目的手册时保留其原项目 */
const scopeProject = computed(() => {
  const origin = props.initial.id ? props.initial.projectId : '';
  return origin && origin !== '*' ? origin : projectContext.activeProjectId || '';
});

const scopeLabel = computed(() => {
  const pid = scopeProject.value;
  const name =
    props.dict.base.value?.projects.find(p => p.projectId === pid)?.projectName ||
    projectContext.projects.find(p => p.projectId === pid)?.projectName ||
    '';
  return name && name !== pid ? `${name}（${pid}）` : pid;
});

/** 新建模式下上传的 .md 文件名；为空表示未导入，创建时仍使用默认骨架正文 */
const importedName = ref('');
const mdFileList = ref<UploadFileInfo[]>([]);
const importing = ref(false);

watch(visible, show => {
  if (show) {
    importedName.value = '';
    mdFileList.value = [];
  }
});

function applyImport(file: File, text: string) {
  model.value.contentMd = text;
  importedName.value = file.name;
  let filledTitle = false;
  if (!model.value.title.trim()) {
    const t = titleFromMarkdownFile(file.name);
    if (t) {
      model.value.title = t;
      filledTitle = true;
    }
  }
  message.success(`已导入「${file.name}」（${text.length} 字）${filledTitle ? '，并按文件名填入手册标题' : ''}`);
}

async function importFile(file: File | null | undefined) {
  // 每次处理完清空上传列表，便于重复选择同一个或新的文件
  mdFileList.value = [];
  if (!file || importing.value) return;
  importing.value = true;
  try {
    const { text, error } = await readMarkdownFile(file);
    if (error || text === undefined) {
      message.error(error || '读取文件失败');
      return;
    }
    if (model.value.contentMd.trim()) {
      dialog.warning({
        title: '覆盖已导入的内容？',
        content: `已导入「${importedName.value || 'Markdown 文件'}」，再次导入「${file.name}」将替换其内容，是否继续？`,
        positiveText: '覆盖导入',
        negativeText: '取消',
        onPositiveClick: () => applyImport(file, text)
      });
      return;
    }
    applyImport(file, text);
  } finally {
    importing.value = false;
  }
}

function onMdChange({ file }: { file: UploadFileInfo }) {
  importFile(file.file);
}

function onMdDrop(e: DragEvent) {
  const files = e.dataTransfer?.files;
  if (!files?.length) return;
  if (files.length > 1) {
    message.warning('一次只能导入一个 .md 文件，已读取第一个文件');
  }
  importFile(files[0]);
}

function clearImport() {
  model.value.contentMd = '';
  importedName.value = '';
  message.info('已移除导入的 Markdown，创建后将使用默认骨架正文');
}

function submit() {
  if (!model.value.title.trim()) {
    message.warning('请填写手册标题');
    return;
  }
  // 维护人不再由表单填写，提交时不传，由后端默认写入当前登录用户
  const { ownerName: _ownerName, ...body } = model.value;
  emit('submit', body);
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="initial.id ? '编辑手册信息' : '新建手册'"
    class="w-620px max-w-94vw"
  >
    <NForm :model="model" label-placement="top" size="small" :show-feedback="false">
      <div class="grid grid-cols-2 gap-x-16px gap-y-12px">
        <NFormItem label="手册标题" required class="col-span-2">
          <NInput v-model:value="model.title" maxlength="200" placeholder="如 Report Template" />
        </NFormItem>
        <NFormItem label="所属范围" class="col-span-2">
          <NRadioGroup v-model:value="model.projectId">
            <NSpace :size="16">
              <NRadio v-if="scopeProject" :value="scopeProject">当前项目：{{ scopeLabel }}</NRadio>
              <NRadio value="*">全局共用</NRadio>
            </NSpace>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="模块分类">
          <NSelect v-model:value="model.moduleName" :options="dict.options('RELEASE_MANUAL_MODULE')" filterable tag />
        </NFormItem>
        <NFormItem label="SOP 章节">
          <NSelect v-model:value="model.chapter" :options="dict.options('RELEASE_SOP_CHAPTER')" />
        </NFormItem>
        <NFormItem label="语言">
          <NSelect v-model:value="model.lang" :options="dict.options('RELEASE_MANUAL_LANG')" />
        </NFormItem>
        <NFormItem label="文档编号">
          <NInput v-model:value="model.docCode" maxlength="64" placeholder="留空自动生成 SOP-CHxx-语言" />
        </NFormItem>
      </div>
    </NForm>
    <div v-if="!initial.id" class="mt-14px">
      <div class="mb-6px flex-y-center gap-8px text-13px">
        <span>Markdown 正文</span>
        <span class="text-12px text-#94a3b8">选填；上传 .md 文件后，创建即进入分屏编辑，可继续在线修改</span>
      </div>
      <div class="md-drop" @dragover.prevent @drop.prevent="onMdDrop">
        <NUpload
          :file-list="mdFileList"
          accept=".md,.markdown,text/markdown,text/plain"
          :show-file-list="false"
          :default-upload="false"
          :multiple="false"
          class="!w-auto"
          @change="onMdChange"
        >
          <NButton size="small" :loading="importing">上传 .md 文件</NButton>
        </NUpload>
        <span class="text-12px text-#94a3b8">或将 .md / .markdown 文件拖到此处（UTF-8，≤ 2 MB）</span>
      </div>
      <div v-if="importedName" class="mt-8px flex-y-center gap-8px text-12px">
        <NTag size="small" type="success" :bordered="false">已导入</NTag>
        <span class="truncate">{{ importedName }}</span>
        <span class="text-#94a3b8">{{ model.contentMd.length }} 字</span>
        <NButton text type="primary" size="tiny" @click="clearImport">移除</NButton>
      </div>
      <NInput
        v-if="importedName"
        :value="model.contentMd"
        type="textarea"
        readonly
        class="mt-8px md-preview"
        :autosize="{ minRows: 4, maxRows: 10 }"
      />
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="visible = false">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit">{{ initial.id ? '保存' : '创建' }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.md-drop {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 12px;
  border: 1px dashed rgba(148, 163, 184, 0.6);
  border-radius: 6px;
}
.md-preview :deep(textarea) {
  font-family: Menlo, Consolas, monospace;
  font-size: 12px;
}
</style>
