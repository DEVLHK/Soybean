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
    `<td style="padding:10px 14px;background:#0066CC;color:#ffffff;font-size:14px;font-weight:600;font-family:Arial,Helvetica,sans-serif;">${escapeHtml(bannerTitle)}</td>`,
    `<td align="right" style="padding:10px 14px;background:#0066CC;color:#ffffff;font-size:13px;font-family:Arial,Helvetica,sans-serif;">${escapeHtml(badge)}</td>`,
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
  <div class="rd-mail">
    <div class="rd-mail__banner">
      <span class="rd-mail__ok">✓ 审核完成，模板生成时间 {{ detail.mailGeneratedAt || '—' }}</span>
      <div class="rd-mail__spacer" />
      <div class="rd-seg">
        <button
          type="button"
          class="rd-seg__btn"
          :class="{ active: lang === 'en' }"
          @click="
            lang = 'en';
            editing = false;
          "
        >
          English
        </button>
        <button
          type="button"
          class="rd-seg__btn"
          :class="{ active: lang === 'zh' }"
          @click="
            lang = 'zh';
            editing = false;
          "
        >
          中文
        </button>
      </div>
      <div class="rd-seg">
        <button type="button" class="rd-seg__btn" :class="{ active: fmt === 'html' }" @click="fmt = 'html'">
          HTML 预览
        </button>
        <button type="button" class="rd-seg__btn" :class="{ active: fmt === 'text' }" @click="fmt = 'text'">
          纯文本
        </button>
      </div>
    </div>

    <div class="rd-mail__body">
      <div class="rd-mail-card rd-mail-card--main">
        <div class="pkg-bar">
          <span class="pkg-bar__label">银行资源包地址</span>
          <a v-if="pkgLinkHref" :href="pkgLinkHref" target="_blank" rel="noopener noreferrer" class="pkg-bar__link">
            {{ pkgLink }}
          </a>
          <span v-else class="pkg-bar__empty">{{ pkgLink || '未填写' }}</span>
          <NButton v-if="canPkgShareLink" round size="tiny" class="pkg-bar__btn" @click="emit('editPackageLink')">
            {{ pkgLink ? '修改' : '填写' }}
          </NButton>
        </div>

        <div class="mail-head">
          <span class="mail-head__k">收件人</span>
          <NInput v-model:value="mailTo" size="small" round placeholder="甲方发布团队邮箱" />
          <span class="mail-head__k">抄送</span>
          <NInput v-model:value="mailCc" size="small" round placeholder="抄送邮箱" />
          <span class="mail-head__k">主题</span>
          <NInput v-if="editing" v-model:value="subject" size="small" round />
          <span v-else class="mail-head__subject">{{ subject }}</span>
        </div>

        <div class="mail-divider" />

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

        <div class="mail-actions">
          <NButton round size="small" @click="copy(subject, '主题')">复制主题</NButton>
          <NButton round size="small" @click="copyBody">
            {{ fmt === 'html' ? '复制 HTML 正文' : '复制纯文本正文' }}
          </NButton>
          <NButton round size="small" class="rd-btn-accent-ghost" @click="openMailClient">邮件客户端打开</NButton>
          <NButton round size="small" type="primary" @click="downloadEml">下载 .eml 草稿</NButton>
          <NButton round size="small" @click="editing = !editing">{{ editing ? '完成微调' : '在线微调文案' }}</NButton>
          <NButton v-if="edits[lang]" round size="small" quaternary @click="reset">恢复自动生成</NButton>
          <div class="mail-actions__spacer" />
          <NPopconfirm
            v-if="(detail.status === 'approved' || detail.status === 'releasing') && canMarkReleased"
            @positive-click="markReleased"
          >
            <template #trigger>
              <NButton round size="small" class="rd-btn-success">标记已发版</NButton>
            </template>
            确认该版本已完成发版？
          </NPopconfirm>
        </div>
      </div>

      <div class="rd-mail__side">
        <div class="rd-mail-card">
          <div class="rd-mail-card__title">模板数据来源</div>
          <div class="rd-mail-card__desc">
            发版单字段：版本、日期/窗口、环境、交付类型、变更原因、关联编号、影响
            <br />
            交付物明细：Deliverable Items 逐行
            <br />
            SOP 章节：{{ detail.sopChapters || '—' }}
            <br />
            执行顺序：按推荐顺序排列
          </div>
        </div>
        <div class="rd-mail-card">
          <div class="rd-mail-card__title">关联操作手册（{{ detail.manuals.length }}）</div>
          <div v-for="m in detail.manuals" :key="m.id" class="rd-manual-row">
            <button type="button" class="rd-flow-link" @click="emit('openManual', m.id)">{{ m.title }}</button>
            <span class="rd-manual-meta">{{ m.currentVersion }} · {{ dict.label('RELEASE_MANUAL_LANG', m.lang) }}</span>
          </div>
          <div class="rd-mail-card__desc mt-6px">系统不直接发送邮件，由发布负责人复制后在邮件客户端发送。</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.rd-mail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: var(--rd-text, #1d1d1f);
}
.rd-mail__banner {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.rd-mail__ok {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  background: rgba(52, 199, 89, 0.14);
  color: #166534;
  font-size: 11.5px;
  font-weight: 600;
}
.rd-mail__spacer {
  flex: 1;
}
.rd-seg {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.055);
}
.rd-seg__btn {
  height: 26px;
  padding: 0 12px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--rd-text-2, #515155);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  font-family: inherit;
}
.rd-seg__btn.active {
  background: var(--rd-surface, #fff);
  color: var(--rd-text, #1d1d1f);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}
.rd-mail__body {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  flex-wrap: wrap;
}
.rd-mail-card {
  background: var(--rd-surface, #fff);
  border: 1px solid var(--rd-border, rgba(0, 0, 0, 0.08));
  border-radius: 12px;
  padding: 14px 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.rd-mail-card--main {
  flex: 1 1 560px;
  min-width: 0;
}
.rd-mail__side {
  flex: 0 1 300px;
  min-width: 280px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.rd-mail-card__title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 10px;
}
.rd-mail-card__desc {
  font-size: 12px;
  color: var(--rd-text-2, #515155);
  line-height: 1.8;
}
.pkg-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  padding: 6px 10px;
  font-size: 13px;
  border-radius: 8px;
  background: rgba(0, 102, 204, 0.1);
}
.pkg-bar__label {
  flex: none;
  color: var(--rd-text-2, #515155);
}
.pkg-bar__link {
  min-width: 0;
  color: var(--rd-accent-text, #0066cc);
  text-decoration: underline;
  word-break: break-all;
}
.pkg-bar__empty {
  min-width: 0;
  color: var(--rd-text-3, #636366);
  word-break: break-all;
}
.pkg-bar__btn {
  margin-left: auto;
  flex: none;
}
.mail-head {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  gap: 8px;
  align-items: center;
  font-size: 13px;
}
.mail-head__k {
  color: var(--rd-text-2, #515155);
}
.mail-head__subject {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.mail-divider {
  height: 1px;
  margin: 10px 0;
  background: var(--rd-border, rgba(0, 0, 0, 0.08));
}
.mail-text {
  margin: 0;
  padding: 12px;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  background: var(--rd-surface-2, #f5f5f7);
  border-radius: 8px;
  font-family: ui-monospace, 'SF Mono', Menlo, Monaco, Consolas, monospace;
}
.mail-html {
  border: 1px solid var(--rd-border, rgba(0, 0, 0, 0.08));
  border-radius: 8px;
  overflow: hidden;
  font-size: 13px;
}
.mail-banner {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: #0066cc;
  color: #fff;
}
.mail-html-body {
  padding: 14px 16px;
  overflow-x: auto;
  word-break: break-word;
  font-family: Arial, Helvetica, sans-serif;
}
.mail-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.mail-actions__spacer {
  flex: 1;
}
.rd-btn-accent-ghost {
  --n-text-color: #0066cc !important;
  --n-border: 1px solid #0066cc !important;
  --n-border-hover: 1px solid #0055b3 !important;
  --n-border-pressed: 1px solid #004499 !important;
  --n-border-focus: 1px solid #0055b3 !important;
  --n-color: transparent !important;
  --n-color-hover: rgba(0, 102, 204, 0.06) !important;
  --n-color-pressed: rgba(0, 102, 204, 0.1) !important;
  --n-color-focus: rgba(0, 102, 204, 0.06) !important;
  font-weight: 600;
}
.rd-btn-success {
  --n-color: rgba(52, 199, 89, 0.14) !important;
  --n-color-hover: rgba(52, 199, 89, 0.2) !important;
  --n-color-pressed: rgba(52, 199, 89, 0.24) !important;
  --n-color-focus: rgba(52, 199, 89, 0.2) !important;
  --n-text-color: #166534 !important;
  --n-border: 0 !important;
  --n-border-hover: 0 !important;
  --n-border-pressed: 0 !important;
  --n-border-focus: 0 !important;
  font-weight: 600;
}
.rd-manual-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 6px;
}
.rd-manual-meta {
  flex: none;
  font-size: 12px;
  color: var(--rd-text-3, #636366);
}
.rd-flow-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--rd-accent-text, #0066cc);
  font-size: 12.5px;
  cursor: pointer;
  font-family: inherit;
  text-align: left;
}
.mt-6px {
  margin-top: 6px;
}
.font-600 {
  font-weight: 600;
}

html.dark .rd-mail-card {
  box-shadow: none;
}
html.dark .rd-mail__ok {
  background: rgba(48, 209, 88, 0.18);
  color: #5ce07e;
}
html.dark .rd-seg {
  background: rgba(255, 255, 255, 0.08);
}
html.dark .rd-btn-accent-ghost {
  --n-text-color: #4da3ff !important;
  --n-border: 1px solid #4da3ff !important;
}
html.dark .rd-btn-success {
  --n-text-color: #5ce07e !important;
}
@media (max-width: 1024px) {
  .rd-mail__side {
    flex: 1 1 100%;
    min-width: 0;
  }
}
</style>
