<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchMarkReleased } from '@/service/api/release-manage';
import type { ReleaseDict } from '../shared/constants';
import { buildReleaseMail, renderMailBodyHtml } from '../shared/mail';
import type { MailLang } from '../shared/mail';

defineOptions({ name: 'ReleaseMailPanel' });

const props = defineProps<{
  detail: Api.ReleaseManage.ReleaseDetail;
  dict: ReleaseDict;
  canMarkReleased: boolean;
  /** 是否有「设置资源包共享链接」按钮权限 */
  canPkgShareLink?: boolean;
}>();
const emit = defineEmits<{ (e: 'changed'): void; (e: 'openManual', id: number): void; (e: 'editPackageLink'): void }>();

const message = useMessage();
const lang = ref<MailLang>('en');
const fmt = ref<'html' | 'text'>('html');
const editing = ref(false);
const mailTo = ref('');
const mailCc = ref('');
const edits = ref<Partial<Record<MailLang, { subject?: string; body?: string }>>>({});

watch(
  () => props.detail.id,
  () => {
    edits.value = {};
    editing.value = false;
  }
);

const generated = computed(() => buildReleaseMail(props.detail, props.dict, lang.value));

/** 银行资源包地址：合法 http(s) 时渲染为可点击链接 */
const pkgLink = computed(() => (props.detail.packageShareLink || '').trim());
const pkgLinkHref = computed(() => (/^https?:\/\/\S+$/i.test(pkgLink.value) ? pkgLink.value : ''));

// 资源包地址修改后：清掉可能已微调的正文，按新地址重新生成邮件模板
watch(
  () => props.detail.packageShareLink,
  (nv, ov) => {
    if (nv === ov) return;
    const hadEdits = Object.values(edits.value).some(Boolean);
    edits.value = {};
    editing.value = false;
    if (hadEdits) message.info('银行资源包地址已更新，已清除微调内容并重新生成邮件模板');
  }
);
const subject = computed({
  get: () => edits.value[lang.value]?.subject ?? generated.value.subject,
  set: v => {
    edits.value[lang.value] = { ...edits.value[lang.value], subject: v };
  }
});
const body = computed({
  get: () => edits.value[lang.value]?.body ?? generated.value.body,
  set: v => {
    edits.value[lang.value] = { ...edits.value[lang.value], body: v };
  }
});
const fullMail = computed(() => `To: ${mailTo.value}\nCc: ${mailCc.value}\nSubject: ${subject.value}\n\n${body.value}`);
/** 富文本正文片段：未微调时使用带交付物清单表格的生成结果；微调后按行渲染（保留缩进） */
const bodyHtml = computed(() => renderMailBodyHtml(body.value, generated.value.body, generated.value.bodyHtml));

function reset() {
  edits.value = { ...edits.value, [lang.value]: undefined };
  editing.value = false;
  message.success('已恢复自动生成的内容');
}

async function copy(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  message.success(`已复制${label}`);
}

function normalizeEmails(raw: string) {
  return raw
    .split(/[;,，；\s]+/)
    .map(x => x.trim())
    .filter(Boolean)
    .join(', ');
}

function toBase64Utf8(text: string) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach(b => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

function wrap76(b64: string) {
  return b64.replace(/.{1,76}/g, '$&\r\n').trimEnd();
}

function encodeHeaderUtf8(text: string) {
  return /^[\x20-\x7E]*$/.test(text) ? text : `=?UTF-8?B?${toBase64Utf8(text)}?=`;
}

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildHtmlFragment() {
  const bannerTitle = lang.value === 'en' ? 'Release Application' : '发版通知';
  const badge = `${props.detail.projectId} · ${props.detail.version || props.detail.reqNo}`;
  return [
    '<table cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;max-width:960px;border:1px solid #cbd5e1;border-collapse:separate;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#334155;background:#ffffff;">',
    '<tr>',
    `<td style="padding:10px 14px;background:#646cff;color:#ffffff;font-size:14px;font-weight:600;font-family:Arial,Helvetica,sans-serif;">${escapeHtml(bannerTitle)}</td>`,
    `<td align="right" style="padding:10px 14px;background:#646cff;color:#ffffff;font-size:13px;font-family:Arial,Helvetica,sans-serif;">${escapeHtml(badge)}</td>`,
    '</tr>',
    `<tr><td colspan="2" style="padding:14px 16px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;">${bodyHtml.value}</td></tr>`,
    '</table>'
  ].join('');
}

function buildHtmlMail() {
  return `<!DOCTYPE html><html><body style="margin:0;padding:16px;background:#ffffff;">${buildHtmlFragment()}</body></html>`;
}

async function copyBody() {
  if (fmt.value === 'text') {
    await copy(body.value, '纯文本正文');
    return;
  }
  const html = buildHtmlFragment();
  const plain = body.value;
  try {
    if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' })
        })
      ]);
      message.success('已复制 HTML 格式正文，可直接粘贴到邮箱');
      return;
    }
  } catch {
    // 非 HTTPS 或浏览器限制时回退到选区复制
  }
  const box = document.createElement('div');
  box.innerHTML = html;
  box.setAttribute('contenteditable', 'true');
  box.style.position = 'fixed';
  box.style.left = '-9999px';
  box.style.top = '0';
  document.body.appendChild(box);
  const range = document.createRange();
  range.selectNodeContents(box);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
  const ok = document.execCommand('copy');
  sel?.removeAllRanges();
  box.remove();
  if (ok) {
    message.success('已复制 HTML 格式正文，可直接粘贴到邮箱');
  } else {
    await copy(plain, '正文');
  }
}

function openMailClient() {
  const to = normalizeEmails(mailTo.value);
  const cc = normalizeEmails(mailCc.value);
  const params: string[] = [];
  if (cc) params.push(`cc=${encodeURIComponent(cc)}`);
  params.push(`subject=${encodeURIComponent(subject.value)}`);
  params.push(`body=${encodeURIComponent(body.value)}`);
  const href = `mailto:${encodeURIComponent(to)}?${params.join('&')}`;
  if (href.length > 1900) {
    message.warning('邮件内容较长，部分电脑客户端可能会截断，建议使用「下载 .eml 草稿」');
  }
  const link = document.createElement('a');
  link.href = href;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function downloadEml() {
  const to = normalizeEmails(mailTo.value);
  const cc = normalizeEmails(mailCc.value);
  const boundary = `----=_SoybeanRelease_${Date.now().toString(16)}`;
  const headers = [
    'X-Unsent: 1',
    `Date: ${new Date().toUTCString()}`,
    ...(to ? [`To: ${to}`] : []),
    ...(cc ? [`Cc: ${cc}`] : []),
    `Subject: ${encodeHeaderUtf8(subject.value)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`
  ];
  const plainPart = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(toBase64Utf8(body.value))
  ];
  const htmlPart = [
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrap76(toBase64Utf8(buildHtmlMail()))
  ];
  const eml = [...headers, '', ...plainPart, '', ...htmlPart, '', `--${boundary}--`, ''].join('\r\n');
  const blob = new Blob([eml], { type: 'message/rfc822;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName = `${props.detail.reqNo}_release_mail.eml`.replace(/[^a-zA-Z0-9._-]+/g, '_');
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  message.success('已下载 .eml 邮件草稿，双击即可用邮箱客户端打开');
}

async function markReleased() {
  const { error } = await fetchMarkReleased(props.detail.id);
  if (error) return;
  message.success('已标记为已发版');
  emit('changed');
}
</script>

<template>
  <div class="flex-col gap-12px">
    <div class="flex-y-center flex-wrap gap-8px">
      <NTag type="success" :bordered="false" size="small">
        ✓ 审核完成，模板生成时间 {{ detail.mailGeneratedAt || '—' }}
      </NTag>
      <div class="flex-1" />
      <NRadioGroup v-model:value="lang" size="small" @update:value="editing = false">
        <NRadioButton value="en">English</NRadioButton>
        <NRadioButton value="zh">中文</NRadioButton>
      </NRadioGroup>
      <NRadioGroup v-model:value="fmt" size="small">
        <NRadioButton value="html">HTML 预览</NRadioButton>
        <NRadioButton value="text">纯文本</NRadioButton>
      </NRadioGroup>
    </div>

    <div class="flex gap-12px max-lg:flex-col">
      <NCard size="small" class="min-w-0 flex-1">
        <div class="pkg-bar">
          <span class="shrink-0 text-#64748b">银行资源包地址</span>
          <a
            v-if="pkgLinkHref"
            :href="pkgLinkHref"
            target="_blank"
            rel="noopener noreferrer"
            class="min-w-0 break-all text-#2563eb underline"
          >
            {{ pkgLink }}
          </a>
          <span v-else class="min-w-0 break-all" :class="pkgLink ? '' : 'text-#94a3b8'">{{ pkgLink || '未填写' }}</span>
          <NButton
            v-if="canPkgShareLink"
            size="tiny"
            secondary
            type="primary"
            class="shrink-0"
            @click="emit('editPackageLink')"
          >
            {{ pkgLink ? '修改' : '填写' }}
          </NButton>
        </div>
        <div class="mail-head">
          <span>收件人</span>
          <NInput v-model:value="mailTo" size="small" placeholder="甲方发布团队邮箱" />
          <span>抄送</span>
          <NInput v-model:value="mailCc" size="small" placeholder="抄送邮箱" />
          <span>主题</span>
          <NInput v-if="editing" v-model:value="subject" size="small" />
          <span v-else class="font-600">{{ subject }}</span>
        </div>
        <NDivider class="!my-10px" />
        <NInput v-if="editing" v-model:value="body" type="textarea" :autosize="{ minRows: 18, maxRows: 30 }" />
        <pre v-else-if="fmt === 'text'" class="mail-text">{{ fullMail }}</pre>
        <div v-else class="mail-html">
          <div class="mail-banner">
            <span class="font-600">{{ lang === 'en' ? 'Release Application' : '发版通知' }}</span>
            <span>{{ detail.projectId }} · {{ detail.version || detail.reqNo }}</span>
          </div>
          <!-- bodyHtml 由 mail.ts 生成，所有业务文本均已做 HTML 转义 -->
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div class="mail-html-body" v-html="bodyHtml" />
        </div>
        <div class="mt-12px flex-y-center flex-wrap gap-8px">
          <NButton size="small" @click="copy(subject, '主题')">复制主题</NButton>
          <NButton size="small" @click="copyBody">{{ fmt === 'html' ? '复制 HTML 正文' : '复制纯文本正文' }}</NButton>
          <NButton size="small" type="primary" ghost @click="openMailClient">邮件客户端打开</NButton>
          <NButton size="small" type="primary" @click="downloadEml">下载 .eml 草稿</NButton>
          <NButton size="small" @click="editing = !editing">{{ editing ? '完成微调' : '在线微调文案' }}</NButton>
          <NButton v-if="edits[lang]" size="small" quaternary @click="reset">恢复自动生成</NButton>
          <div class="flex-1" />
          <NPopconfirm
            v-if="(detail.status === 'approved' || detail.status === 'releasing') && canMarkReleased"
            @positive-click="markReleased"
          >
            <template #trigger>
              <NButton size="small" type="success">标记已发版</NButton>
            </template>
            确认该版本已完成发版？
          </NPopconfirm>
        </div>
      </NCard>

      <div class="w-260px flex-col shrink-0 gap-12px max-lg:w-full">
        <NCard size="small" title="模板数据来源">
          <div class="text-12px text-#64748b leading-20px">
            发版单字段：版本、日期/窗口、环境、交付类型、变更原因、关联编号、影响
            <br />
            交付物明细：Deliverable Items 逐行
            <br />
            SOP 章节：{{ detail.sopChapters || '—' }}
            <br />
            执行顺序：按推荐顺序排列
          </div>
        </NCard>
        <NCard size="small" :title="`关联操作手册（${detail.manuals.length}）`">
          <div v-for="m in detail.manuals" :key="m.id" class="mb-6px flex-y-center justify-between gap-6px">
            <NButton text type="primary" size="small" @click="emit('openManual', m.id)">{{ m.title }}</NButton>
            <span class="shrink-0 text-12px text-#94a3b8">
              {{ m.currentVersion }} · {{ dict.label('RELEASE_MANUAL_LANG', m.lang) }}
            </span>
          </div>
          <div class="mt-6px text-12px text-#94a3b8">系统不直接发送邮件，由发布负责人复制后在邮件客户端发送。</div>
        </NCard>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pkg-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  padding: 6px 10px;
  font-size: 13px;
  border-radius: 6px;
  background: rgba(100, 108, 255, 0.08);
}
.mail-head {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  gap: 8px;
  align-items: center;
  font-size: 13px;
}
.mail-text {
  margin: 0;
  padding: 12px;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  background: rgba(148, 163, 184, 0.1);
  border-radius: 6px;
}
.mail-html {
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 6px;
  overflow: hidden;
  font-size: 13px;
}
.mail-banner {
  display: flex;
  justify-content: space-between;
  padding: 10px 14px;
  background: #646cff;
  color: #fff;
}
.mail-html-body {
  padding: 14px 16px;
  overflow-x: auto;
  word-break: break-word;
  font-family: Arial, Helvetica, sans-serif;
}
</style>
