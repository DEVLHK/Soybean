<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { darkTheme } from 'naive-ui';
import type { FormRules, GlobalThemeOverrides, SelectOption } from 'naive-ui';
import { fetchGetCommonCodeOptions } from '@/service/api/common-code';
import type { CommonCodeItem } from '@/service/api/common-code';
import {
  fetchGetMailConfig,
  fetchSaveMailConfig,
  fetchSendMailTest,
  fetchToggleMailConfig
} from '@/service/api/mail-config';
import type { MailConfig } from '@/service/api/mail-config';
import { $t } from '@/locales';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useAuth } from '@/hooks/business/auth';
import { useNaiveForm } from '@/hooks/common/form';

defineOptions({ name: 'ManageMailConfig' });

const BTN = {
  edit: 'B_MAIL_CONFIG::BTN_EDIT',
  save: 'B_MAIL_CONFIG::BTN_SAVE',
  test: 'B_MAIL_CONFIG::BTN_TEST',
  toggle: 'B_MAIL_CONFIG::BTN_TOGGLE',
  password: 'B_MAIL_CONFIG::BTN_EDIT_PASSWORD'
} as const;

const { hasAuth } = useAuth();
const { formRef, validate, restoreValidation } = useNaiveForm();
const appStore = useAppStore();
const themeStore = useThemeStore();

const lightOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: '#0066CC',
    primaryColorHover: '#0055B3',
    primaryColorPressed: '#004499',
    primaryColorSuppl: '#0066CC',
    borderRadius: '8px'
  },
  Button: {
    textColorPrimary: '#FFFFFF',
    colorPrimary: '#0066CC',
    colorHoverPrimary: '#0055B3',
    colorPressedPrimary: '#004499',
    colorFocusPrimary: '#0066CC'
  },
  Switch: { railColorActive: '#0066CC' },
  Input: { borderRadius: '8px', heightMedium: '32px' }
};

const darkOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: '#0066CC',
    primaryColorHover: '#0A74E0',
    primaryColorPressed: '#0055B3',
    primaryColorSuppl: '#0066CC',
    borderRadius: '8px'
  },
  Button: {
    textColorPrimary: '#FFFFFF',
    colorPrimary: '#0066CC',
    colorHoverPrimary: '#0A74E0',
    colorPressedPrimary: '#0055B3'
  },
  Switch: { railColorActive: '#0066CC' },
  Input: { borderRadius: '8px', heightMedium: '32px', color: '#2C2C2E' }
};

const pageTheme = computed(() => (themeStore.darkMode ? darkTheme : null));
const pageOverrides = computed(() => (themeStore.darkMode ? darkOverrides : lightOverrides));

const loading = ref(false);
const loadError = ref<string | null>(null);
const editing = ref(false);
const saving = ref(false);
const toggling = ref(false);
const encryptOptions = ref<SelectOption[]>([]);
const banner = ref<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

const emptyConfig = (): MailConfig => ({
  configured: false,
  enabled: false,
  smtpHost: '',
  smtpPort: 465,
  encryptMode: 'SSL',
  account: '',
  hasPassword: false,
  senderEmail: '',
  senderName: '',
  updateBy: '',
  updateTime: ''
});

const saved = ref<MailConfig>(emptyConfig());
const form = reactive({
  enabled: false,
  smtpHost: '',
  smtpPort: 465 as number | null,
  encryptMode: 'SSL',
  account: '',
  senderEmail: '',
  senderName: '',
  password: ''
});
const pwChanging = ref(false);

const testVisible = ref(false);
const testTo = ref('');
const testSending = ref(false);
const testError = ref<string | null>(null);
const testResult = ref<'ok' | 'err' | null>(null);
const discardVisible = ref(false);
const invalidCount = ref(0);

const canEdit = computed(() => hasAuth(BTN.edit));
const canSave = computed(() => hasAuth(BTN.save));
const canTest = computed(() => hasAuth(BTN.test));
const canToggle = computed(() => hasAuth(BTN.toggle));
const canEditPassword = computed(() => hasAuth(BTN.password));

const rules: FormRules = {
  smtpHost: [
    { required: true, message: () => $t('page.manage.mailConfig.rules.hostRequired'), trigger: ['blur', 'input'] },
    {
      validator: (_r, v: string) => {
        const host = String(v || '').trim();
        if (!host) return new Error($t('page.manage.mailConfig.rules.hostRequired'));
        if (!/^[A-Za-z0-9.-]+$/.test(host) || !host.includes('.')) {
          return new Error($t('page.manage.mailConfig.rules.hostInvalid'));
        }
        return true;
      },
      trigger: ['blur', 'input']
    }
  ],
  smtpPort: [
    {
      validator: (_r, v: number | null) => {
        if (v === null || v === undefined || Number.isNaN(Number(v))) {
          return new Error($t('page.manage.mailConfig.rules.portRequired'));
        }
        const n = Number(v);
        if (!Number.isInteger(n) || n < 1 || n > 65535) {
          return new Error($t('page.manage.mailConfig.rules.portInvalid'));
        }
        return true;
      },
      trigger: ['blur', 'change']
    }
  ],
  encryptMode: [
    { required: true, message: () => $t('page.manage.mailConfig.rules.encryptRequired'), trigger: ['change'] }
  ],
  account: [
    { required: true, message: () => $t('page.manage.mailConfig.rules.accountRequired'), trigger: ['blur', 'input'] }
  ],
  senderEmail: [
    { required: true, message: () => $t('page.manage.mailConfig.rules.senderRequired'), trigger: ['blur', 'input'] },
    {
      validator: (_r, v: string) => {
        const email = String(v || '').trim();
        if (!email) return new Error($t('page.manage.mailConfig.rules.senderRequired'));
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return new Error($t('page.manage.mailConfig.rules.emailInvalid'));
        }
        return true;
      },
      trigger: ['blur', 'input']
    }
  ],
  password: [
    {
      validator: (_r, v: string) => {
        if (!saved.value.hasPassword && !String(v || '').trim() && (pwChanging.value || editing.value)) {
          return new Error($t('page.manage.mailConfig.rules.passwordRequired'));
        }
        return true;
      },
      trigger: ['blur', 'input']
    }
  ]
};

function applyToForm(cfg: MailConfig) {
  form.enabled = cfg.enabled;
  form.smtpHost = cfg.smtpHost;
  form.smtpPort = cfg.smtpPort || 465;
  form.encryptMode = cfg.encryptMode || 'SSL';
  form.account = cfg.account;
  form.senderEmail = cfg.senderEmail;
  form.senderName = cfg.senderName;
  form.password = '';
  pwChanging.value = false;
}

function encryptLabel(code: string) {
  const hit = encryptOptions.value.find(o => o.value === code);
  return hit ? String(hit.label) : code;
}

async function loadEncryptOptions() {
  const { data } = await fetchGetCommonCodeOptions('MAIL_ENCRYPT_MODE', '*');
  const list = (data || []) as CommonCodeItem[];
  encryptOptions.value = list
    .filter(i => Number(i.status) === 1)
    .sort((a, b) => a.sort - b.sort)
    .map(i => ({
      label:
        appStore.locale === 'en-US'
          ? i.enDescription || i.cnDescription || i.code
          : i.cnDescription || i.enDescription || i.code,
      value: i.code
    }));
  if (!encryptOptions.value.length) {
    encryptOptions.value = [
      { label: 'SSL/TLS', value: 'SSL' },
      { label: 'STARTTLS', value: 'STARTTLS' },
      { label: $t('page.manage.mailConfig.encryptNone'), value: 'NONE' }
    ];
  }
}

async function loadConfig() {
  loading.value = true;
  loadError.value = null;
  banner.value = null;
  try {
    const { data, error } = await fetchGetMailConfig();
    if (error) {
      loadError.value =
        (error as any)?.response?.data?.msg || (error as any)?.message || $t('page.manage.mailConfig.loadFailed');
      return;
    }
    saved.value = data || emptyConfig();
    applyToForm(saved.value);
    editing.value = !saved.value.configured && canEdit.value;
  } catch (e: any) {
    loadError.value = e?.message || $t('page.manage.mailConfig.loadFailed');
  } finally {
    loading.value = false;
  }
}

function startEdit() {
  if (!canEdit.value) return;
  applyToForm(saved.value);
  restoreValidation();
  editing.value = true;
  banner.value = null;
}

const dirty = computed(() => {
  if (!editing.value) return false;
  return (
    form.enabled !== saved.value.enabled ||
    form.smtpHost !== saved.value.smtpHost ||
    Number(form.smtpPort || 0) !== Number(saved.value.smtpPort || 0) ||
    form.encryptMode !== saved.value.encryptMode ||
    form.account !== saved.value.account ||
    form.senderEmail !== saved.value.senderEmail ||
    form.senderName !== saved.value.senderName ||
    Boolean(form.password.trim())
  );
});

const statusTone = computed(() => {
  if (editing.value && dirty.value) return 'warn';
  if (!saved.value.configured) return 'off';
  if (!saved.value.enabled) return 'warn';
  return 'ok';
});

const statusText = computed(() => {
  if (editing.value && dirty.value) return $t('page.manage.mailConfig.statusDirty');
  if (!saved.value.configured) return $t('page.manage.mailConfig.statusUnconfigured');
  if (!saved.value.enabled) return $t('page.manage.mailConfig.statusConfiguredOff');
  return $t('page.manage.mailConfig.statusConfiguredOn');
});

const readOnlyAll = computed(
  () => !canEdit.value && !canSave.value && !canTest.value && !canToggle.value && !canEditPassword.value
);

function displayValue(value: string | number | null | undefined) {
  const text = value === null || value === undefined ? '' : String(value).trim();
  return text || $t('page.manage.mailConfig.notFilled');
}

function leaveEdit() {
  applyToForm(saved.value);
  restoreValidation();
  editing.value = !saved.value.configured && canEdit.value;
  banner.value = null;
  invalidCount.value = 0;
  discardVisible.value = false;
}

function cancelEdit() {
  if (dirty.value) {
    discardVisible.value = true;
    return;
  }
  leaveEdit();
}

async function handleSave() {
  if (!canSave.value) return;
  try {
    await validate();
    invalidCount.value = 0;
  } catch (errs) {
    invalidCount.value = Array.isArray(errs) ? errs.length : 1;
    return;
  }
  if (!saved.value.hasPassword && !form.password.trim() && !pwChanging.value) {
    window.$message?.error($t('page.manage.mailConfig.rules.passwordRequired'));
    return;
  }
  saving.value = true;
  try {
    const payload = {
      enabled: form.enabled,
      smtpHost: form.smtpHost.trim(),
      smtpPort: Number(form.smtpPort),
      encryptMode: form.encryptMode,
      account: form.account.trim(),
      senderEmail: form.senderEmail.trim(),
      senderName: form.senderName.trim(),
      password: pwChanging.value || form.password ? form.password : null
    };
    const { data, error } = await fetchSaveMailConfig(payload);
    if (error) {
      window.$message?.error((error as any)?.response?.data?.msg || (error as any)?.message || $t('common.error'));
      return;
    }
    saved.value = data || saved.value;
    applyToForm(saved.value);
    editing.value = false;
    invalidCount.value = 0;
    banner.value = { type: 'success', text: $t('page.manage.mailConfig.saveSuccess') };
    window.$message?.success($t('common.updateSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleToggle(next: boolean) {
  if (!canToggle.value || toggling.value) return;
  const prev = saved.value.enabled;
  saved.value = { ...saved.value, enabled: next };
  form.enabled = next;
  toggling.value = true;
  try {
    const { data, error } = await fetchToggleMailConfig(next);
    if (error) {
      saved.value = { ...saved.value, enabled: prev };
      form.enabled = prev;
      window.$message?.error((error as any)?.response?.data?.msg || (error as any)?.message || $t('common.error'));
      return;
    }
    saved.value = data || saved.value;
    applyToForm(saved.value);
    window.$message?.success(next ? $t('page.manage.mailConfig.enabledOn') : $t('page.manage.mailConfig.enabledOff'));
  } finally {
    toggling.value = false;
  }
}

function openTest() {
  if (!canTest.value) return;
  testTo.value = '';
  testError.value = null;
  testResult.value = null;
  testVisible.value = true;
}

async function submitTest() {
  const to = testTo.value.trim();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    testError.value = $t('page.manage.mailConfig.rules.emailInvalid');
    return;
  }
  testSending.value = true;
  testError.value = null;
  try {
    const { error } = await fetchSendMailTest(to);
    if (error) {
      testError.value =
        (error as any)?.response?.data?.msg || (error as any)?.message || $t('page.manage.mailConfig.testFailed');
      testResult.value = 'err';
      return;
    }
    testResult.value = 'ok';
  } finally {
    testSending.value = false;
  }
}

onMounted(async () => {
  await Promise.all([loadEncryptOptions(), loadConfig()]);
});
</script>

<template>
  <NConfigProvider :theme="pageTheme" :theme-overrides="pageOverrides" class="mail-provider">
    <div class="mail-page" :class="{ dark: themeStore.darkMode }">
      <NSpin :show="loading">
        <div v-if="loadError" class="mail-result">
          <div class="mail-result-icon">!</div>
          <h3>{{ $t('page.manage.mailConfig.loadFailed') }}</h3>
          <p>{{ loadError }}</p>
          <NButton round size="small" type="primary" @click="loadConfig">
            {{ $t('page.manage.mailConfig.reload') }}
          </NButton>
        </div>

        <div v-else class="mail-wrap">
          <div class="mail-toolbar">
            <div class="mail-lead">
              <span class="mail-pill" :class="statusTone">
                <i class="mail-dot"></i>
                {{ statusText }}
              </span>
              <span class="mail-desc">{{ $t('page.manage.mailConfig.toolbarDesc') }}</span>
            </div>
            <div class="mail-actions">
              <NButton v-if="editing && saved.configured" round size="small" :disabled="saving" @click="cancelEdit">
                {{ $t('common.cancel') }}
              </NButton>
              <NButton
                v-if="canTest"
                round
                size="small"
                :disabled="loading || !(editing ? form.smtpHost.trim() : saved.configured)"
                @click="openTest"
              >
                {{ $t('page.manage.mailConfig.testSend') }}
              </NButton>
              <NButton
                v-if="!editing && canEdit"
                round
                size="small"
                type="primary"
                :disabled="loading"
                @click="startEdit"
              >
                {{ saved.configured ? $t('common.edit') : $t('page.manage.mailConfig.startConfig') }}
              </NButton>
              <NButton
                v-if="editing && canSave"
                round
                size="small"
                type="primary"
                :loading="saving"
                :disabled="saved.configured && !dirty"
                @click="handleSave"
              >
                {{ $t('common.save') }}
              </NButton>
            </div>
          </div>

          <div v-if="banner" class="mail-banner ok">
            <span>{{ banner.text }}</span>
            <button class="mail-close" type="button" @click="banner = null">×</button>
          </div>
          <div v-if="readOnlyAll" class="mail-banner info">{{ $t('page.manage.mailConfig.nopermHint') }}</div>
          <div v-if="!saved.configured && !readOnlyAll" class="mail-banner warn">
            {{ $t('page.manage.mailConfig.unconfiguredHint') }}
          </div>
          <div v-if="invalidCount" class="mail-banner err">
            {{ $t('page.manage.mailConfig.invalidHint', { count: invalidCount }) }}
          </div>

          <section>
            <div class="mail-group">{{ $t('page.manage.mailConfig.groups.notify') }}</div>
            <div class="mail-card">
              <div class="mail-row">
                <div class="mail-lab">
                  {{ $t('page.manage.mailConfig.enableLabel') }}
                  <small>{{ $t('page.manage.mailConfig.groups.notifyHint') }}</small>
                </div>
                <div class="mail-val">
                  <NSwitch
                    v-if="canToggle && !editing"
                    :value="saved.enabled"
                    :loading="toggling"
                    :disabled="!saved.configured && !saved.enabled"
                    @update:value="handleToggle"
                  />
                  <NSwitch v-else-if="editing && canToggle" v-model:value="form.enabled" />
                  <span v-else class="mail-pill" :class="saved.enabled ? 'ok' : 'off'">
                    <i class="mail-dot"></i>
                    {{ saved.enabled ? $t('page.manage.mailConfig.enabled') : $t('page.manage.mailConfig.disabled') }}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <NForm ref="formRef" :model="form" :rules="rules" :show-label="false" :disabled="!editing">
            <section>
              <div class="mail-group">{{ $t('page.manage.mailConfig.groups.server') }}</div>
              <div class="mail-card">
                <NFormItem path="smtpHost" :show-label="false" class="mail-item">
                  <div class="mail-row">
                    <div class="mail-lab">{{ $t('page.manage.mailConfig.fields.smtpHost') }}</div>
                    <div class="mail-val">
                      <NInput
                        v-if="editing"
                        v-model:value="form.smtpHost"
                        class="mail-input"
                        :placeholder="$t('page.manage.mailConfig.placeholders.smtpHost')"
                      />
                      <span v-else class="mail-ro mono" :class="{ muted: !saved.smtpHost }">
                        {{ displayValue(saved.smtpHost) }}
                      </span>
                    </div>
                  </div>
                </NFormItem>
                <NFormItem path="smtpPort" :show-label="false" class="mail-item">
                  <div class="mail-row">
                    <div class="mail-lab">
                      {{ $t('page.manage.mailConfig.fields.smtpPort') }}
                      <small>{{ $t('page.manage.mailConfig.hints.port') }}</small>
                    </div>
                    <div class="mail-val">
                      <NInputNumber
                        v-if="editing"
                        v-model:value="form.smtpPort"
                        class="mail-input short"
                        :min="1"
                        :max="65535"
                        :show-button="false"
                      />
                      <span v-else class="mail-ro mono">{{ displayValue(saved.smtpPort) }}</span>
                    </div>
                  </div>
                </NFormItem>
                <NFormItem path="encryptMode" :show-label="false" class="mail-item">
                  <div class="mail-row">
                    <div class="mail-lab">
                      {{ $t('page.manage.mailConfig.fields.encryptMode') }}
                      <small>{{ $t('page.manage.mailConfig.hints.encrypt') }}</small>
                    </div>
                    <div class="mail-val">
                      <div v-if="editing" class="mail-seg">
                        <button
                          v-for="opt in encryptOptions"
                          :key="String(opt.value)"
                          type="button"
                          :class="{ on: form.encryptMode === opt.value }"
                          @click="form.encryptMode = String(opt.value)"
                        >
                          {{ opt.label }}
                        </button>
                      </div>
                      <span v-else class="mail-ro">{{ encryptLabel(saved.encryptMode) || displayValue('') }}</span>
                    </div>
                  </div>
                </NFormItem>
              </div>
            </section>

            <section>
              <div class="mail-group">{{ $t('page.manage.mailConfig.groups.account') }}</div>
              <div class="mail-card">
                <NFormItem path="account" :show-label="false" class="mail-item">
                  <div class="mail-row">
                    <div class="mail-lab">
                      {{ $t('page.manage.mailConfig.fields.account') }}
                      <small>{{ $t('page.manage.mailConfig.hints.account') }}</small>
                    </div>
                    <div class="mail-val">
                      <NInput
                        v-if="editing"
                        v-model:value="form.account"
                        class="mail-input"
                        :placeholder="$t('page.manage.mailConfig.placeholders.account')"
                      />
                      <span v-else class="mail-ro mono" :class="{ muted: !saved.account }">
                        {{ displayValue(saved.account) }}
                      </span>
                    </div>
                  </div>
                </NFormItem>
                <NFormItem path="password" :show-label="false" class="mail-item">
                  <div class="mail-row">
                    <div class="mail-lab">
                      {{ $t('page.manage.mailConfig.fields.password') }}
                      <small>{{ $t('page.manage.mailConfig.hints.password') }}</small>
                    </div>
                    <div class="mail-val">
                      <template v-if="editing && (pwChanging || !saved.hasPassword)">
                        <NInput
                          v-model:value="form.password"
                          class="mail-input"
                          type="password"
                          show-password-on="click"
                          :placeholder="$t('page.manage.mailConfig.placeholders.password')"
                        />
                        <NButton
                          v-if="saved.hasPassword"
                          text
                          size="small"
                          type="primary"
                          @click="
                            pwChanging = false;
                            form.password = '';
                          "
                        >
                          {{ $t('page.manage.mailConfig.cancelPassword') }}
                        </NButton>
                      </template>
                      <template v-else>
                        <span class="mail-pill" :class="saved.hasPassword ? 'ok' : 'off'">
                          {{
                            saved.hasPassword
                              ? $t('page.manage.mailConfig.passwordSet')
                              : $t('page.manage.mailConfig.passwordUnset')
                          }}
                        </span>
                        <NButton
                          v-if="editing && saved.hasPassword && canEditPassword"
                          text
                          size="small"
                          type="primary"
                          @click="pwChanging = true"
                        >
                          {{ $t('page.manage.mailConfig.changePassword') }}
                        </NButton>
                      </template>
                    </div>
                  </div>
                </NFormItem>
              </div>
            </section>

            <section>
              <div class="mail-group">{{ $t('page.manage.mailConfig.groups.sender') }}</div>
              <div class="mail-card">
                <NFormItem path="senderEmail" :show-label="false" class="mail-item">
                  <div class="mail-row">
                    <div class="mail-lab">
                      {{ $t('page.manage.mailConfig.fields.senderEmail') }}
                      <small>{{ $t('page.manage.mailConfig.hints.senderEmail') }}</small>
                    </div>
                    <div class="mail-val">
                      <NInput
                        v-if="editing"
                        v-model:value="form.senderEmail"
                        class="mail-input"
                        :placeholder="$t('page.manage.mailConfig.placeholders.senderEmail')"
                      />
                      <span v-else class="mail-ro mono" :class="{ muted: !saved.senderEmail }">
                        {{ displayValue(saved.senderEmail) }}
                      </span>
                    </div>
                  </div>
                </NFormItem>
                <NFormItem path="senderName" :show-label="false" class="mail-item">
                  <div class="mail-row">
                    <div class="mail-lab">{{ $t('page.manage.mailConfig.fields.senderName') }}</div>
                    <div class="mail-val">
                      <NInput
                        v-if="editing"
                        v-model:value="form.senderName"
                        class="mail-input"
                        :placeholder="$t('page.manage.mailConfig.placeholders.senderName')"
                      />
                      <span v-else class="mail-ro" :class="{ muted: !saved.senderName }">
                        {{ displayValue(saved.senderName) }}
                      </span>
                    </div>
                  </div>
                </NFormItem>
              </div>
            </section>
          </NForm>
        </div>
      </NSpin>

      <NModal v-model:show="testVisible" :mask-closable="false" :auto-focus="false" transform-origin="center">
        <div class="mail-sheet" :class="{ dark: themeStore.darkMode }">
          <div class="mail-sheet-head">
            <h3>{{ $t('page.manage.mailConfig.testSend') }}</h3>
            <p>{{ $t('page.manage.mailConfig.testHint') }}</p>
          </div>
          <div class="mail-sheet-body">
            <div class="mail-card">
              <div class="mail-row sheet-row">
                <div class="mail-lab">{{ $t('page.manage.mailConfig.testTo') }}</div>
                <div class="mail-val">
                  <NInput
                    v-model:value="testTo"
                    :placeholder="$t('page.manage.mailConfig.placeholders.testTo')"
                    :status="testError && !testResult ? 'error' : undefined"
                  />
                </div>
              </div>
              <div class="mail-row sheet-row">
                <div class="mail-lab">{{ $t('page.manage.mailConfig.groups.server') }}</div>
                <div class="mail-val">
                  <span class="mail-ro mono">
                    {{ (editing ? form.smtpHost : saved.smtpHost) || '—' }}:{{
                      editing ? form.smtpPort : saved.smtpPort
                    }}
                    · {{ encryptLabel(editing ? form.encryptMode : saved.encryptMode) }}
                  </span>
                </div>
              </div>
            </div>
            <div v-if="testSending" class="mail-testres ing">{{ $t('page.manage.mailConfig.testSending') }}</div>
            <div v-else-if="testResult === 'ok'" class="mail-testres ok">
              {{ $t('page.manage.mailConfig.testSuccess') }}
            </div>
            <div v-else-if="testError" class="mail-testres err">{{ testError }}</div>
          </div>
          <div class="mail-sheet-foot">
            <NButton round size="small" :disabled="testSending" @click="testVisible = false">
              {{ $t('common.close') }}
            </NButton>
            <NButton round size="small" type="primary" :loading="testSending" @click="submitTest">
              {{ $t('page.manage.mailConfig.send') }}
            </NButton>
          </div>
        </div>
      </NModal>

      <NModal v-model:show="discardVisible" :mask-closable="false" :auto-focus="false">
        <div class="mail-sheet narrow" :class="{ dark: themeStore.darkMode }">
          <div class="mail-sheet-head">
            <h3>{{ $t('page.manage.mailConfig.discardTitle') }}</h3>
            <p>{{ $t('page.manage.mailConfig.discardHint') }}</p>
          </div>
          <div class="mail-sheet-foot">
            <NButton round size="small" @click="discardVisible = false">
              {{ $t('page.manage.mailConfig.keepEditing') }}
            </NButton>
            <NButton round size="small" type="error" secondary @click="leaveEdit">
              {{ $t('page.manage.mailConfig.discard') }}
            </NButton>
          </div>
        </div>
      </NModal>
    </div>
  </NConfigProvider>
</template>

<style scoped>
.mail-provider,
.mail-page {
  height: 100%;
}
.mail-page {
  --sb-bg-canvas: #f5f5f7;
  --sb-bg-surface: #ffffff;
  --sb-bg-control: rgba(0, 0, 0, 0.055);
  --sb-bg-seg-active: #ffffff;
  --sb-border: rgba(0, 0, 0, 0.08);
  --sb-text: #1d1d1f;
  --sb-text-2: #515155;
  --sb-text-3: #636366;
  --sb-accent: #0066cc;
  --sb-success-text: #166534;
  --sb-success-bg: rgba(52, 199, 89, 0.14);
  --sb-warning-text: #8f5000;
  --sb-warning-bg: rgba(255, 159, 10, 0.15);
  --sb-danger-text: #c41d1d;
  --sb-danger-bg: rgba(255, 59, 48, 0.12);
  --sb-info-text: #005bb5;
  --sb-info-bg: rgba(0, 122, 255, 0.12);
  --sb-neutral-text: #52525b;
  --sb-neutral-bg: rgba(113, 113, 122, 0.12);
  overflow: auto;
  background: var(--sb-bg-canvas);
  color: var(--sb-text);
  padding: 14px 16px;
  font-family:
    -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
}
.mail-page.dark {
  --sb-bg-canvas: #1c1c1e;
  --sb-bg-surface: #242426;
  --sb-bg-control: rgba(255, 255, 255, 0.09);
  --sb-bg-seg-active: #3a3a3c;
  --sb-border: rgba(255, 255, 255, 0.1);
  --sb-text: #f5f5f7;
  --sb-text-2: #aeaeb2;
  --sb-text-3: #98989d;
  --sb-success-text: #5ce07e;
  --sb-success-bg: rgba(48, 209, 88, 0.18);
  --sb-warning-text: #ffd60a;
  --sb-warning-bg: rgba(255, 214, 10, 0.16);
  --sb-danger-text: #ff7a73;
  --sb-danger-bg: rgba(255, 69, 58, 0.2);
  --sb-info-text: #64b5f6;
  --sb-info-bg: rgba(10, 132, 255, 0.2);
  --sb-neutral-text: #c7c7cc;
  --sb-neutral-bg: rgba(142, 142, 147, 0.2);
}
.mail-wrap {
  max-width: 880px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.mail-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
}
.mail-lead {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}
.mail-desc {
  font-size: 13px;
  color: var(--sb-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mail-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.mail-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
.mail-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.mail-pill.ok {
  color: var(--sb-success-text);
  background: var(--sb-success-bg);
}
.mail-pill.warn {
  color: var(--sb-warning-text);
  background: var(--sb-warning-bg);
}
.mail-pill.off {
  color: var(--sb-neutral-text);
  background: var(--sb-neutral-bg);
}
.mail-group {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--sb-text-3);
  padding: 0 14px 6px;
  letter-spacing: 0.02em;
}
.mail-card {
  background: var(--sb-bg-surface);
  border: 1px solid var(--sb-border);
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  overflow: hidden;
}
.mail-row {
  display: grid;
  grid-template-columns: minmax(250px, 1fr) auto;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 5px 16px;
  position: relative;
  width: 100%;
}
.mail-item + .mail-item .mail-row::before,
.mail-card > .mail-row + .mail-row::before {
  content: '';
  position: absolute;
  left: 16px;
  right: 0;
  top: 0;
  height: 1px;
  background: var(--sb-border);
}
.mail-lab {
  font-size: 13px;
  color: var(--sb-text);
  font-weight: 500;
}
.mail-lab small {
  display: block;
  font-size: 11.5px;
  color: var(--sb-text-3);
  font-weight: 400;
  margin-top: 1px;
}
.mail-val {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  min-width: 0;
}
.mail-ro {
  font-size: 13px;
  color: var(--sb-text);
  text-align: right;
}
.mail-ro.muted {
  color: var(--sb-text-3);
}
.mono {
  font-family: ui-monospace, 'SF Mono', Menlo, Monaco, Consolas, monospace;
  font-variant-numeric: tabular-nums;
}
.mail-input {
  width: 320px;
  max-width: 100%;
}
.mail-input.short {
  width: 120px;
}
.mail-seg {
  display: inline-flex;
  background: var(--sb-bg-control);
  border-radius: 8px;
  padding: 2px;
  gap: 2px;
}
.mail-seg button {
  height: 26px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--sb-text-2);
  padding: 0 12px;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}
.mail-seg button.on {
  background: var(--sb-bg-seg-active);
  color: var(--sb-text);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}
.mail-banner {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  border-radius: 12px;
  padding: 11px 14px;
  font-size: 13px;
  line-height: 1.5;
  border: 1px solid var(--sb-border);
}
.mail-banner.ok {
  background: var(--sb-success-bg);
  color: var(--sb-success-text);
}
.mail-banner.warn {
  background: var(--sb-warning-bg);
  color: var(--sb-warning-text);
}
.mail-banner.err {
  background: var(--sb-danger-bg);
  color: var(--sb-danger-text);
}
.mail-banner.info {
  background: var(--sb-info-bg);
  color: var(--sb-info-text);
}
.mail-close {
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.mail-result {
  background: var(--sb-bg-surface);
  border: 1px solid var(--sb-border);
  border-radius: 12px;
  padding: 56px 24px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 880px;
  margin: 24px auto 0;
}
.mail-result-icon {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--sb-danger-bg);
  color: var(--sb-danger-text);
  font-weight: 700;
}
.mail-result h3 {
  margin: 4px 0 0;
  font-size: 16px;
  font-weight: 600;
}
.mail-result p {
  margin: 0;
  font-size: 13px;
  color: var(--sb-text-2);
}
.mail-sheet {
  width: min(540px, 92vw);
  background: #f5f5f7;
  border-radius: 16px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.18),
    0 0 0 1px rgba(0, 0, 0, 0.08);
  color: #1d1d1f;
  overflow: hidden;
}
.mail-sheet.narrow {
  width: min(420px, 92vw);
}
.mail-sheet.dark {
  background: #1c1c1e;
  color: #f5f5f7;
}
.mail-sheet-head {
  padding: 18px 20px 6px;
}
.mail-sheet-head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.mail-sheet-head p {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: #515155;
  line-height: 1.5;
}
.mail-sheet.dark .mail-sheet-head p {
  color: #aeaeb2;
}
.mail-sheet-body {
  padding: 12px 20px;
}
.mail-sheet-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px 18px;
  gap: 8px;
}
.sheet-row {
  grid-template-columns: 120px 1fr;
}
.mail-testres {
  margin-top: 12px;
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 12.5px;
  line-height: 1.55;
}
.mail-testres.ok {
  background: rgba(52, 199, 89, 0.14);
  color: #166534;
}
.mail-testres.err {
  background: rgba(255, 59, 48, 0.12);
  color: #c41d1d;
}
.mail-testres.ing {
  background: rgba(0, 122, 255, 0.12);
  color: #005bb5;
}
:deep(.mail-item) {
  margin: 0;
}
:deep(.mail-item .n-form-item-blank) {
  min-height: 0;
}
:deep(.mail-item .n-form-item-feedback-wrapper) {
  min-height: 0;
  padding: 0 16px 6px;
  text-align: right;
}
:deep(.n-form-item-feedback-wrapper:empty) {
  display: none;
}
@media (max-width: 1120px) {
  .mail-row {
    grid-template-columns: minmax(160px, 1fr) auto;
  }
  .mail-input {
    width: 280px;
  }
}
</style>
