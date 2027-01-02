<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { enableStatusRecord, userGenderRecord } from '@/constants/business';
import { fetchGetProfile } from '@/service/api';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';
import EmployeeAvatar from '@/components/custom/employee-avatar.vue';
import ChangePasswordModal from './modules/change-password-modal.vue';
import ProfileEditModal from './modules/profile-edit-modal.vue';

defineOptions({ name: 'UserCenter' });

const { hasAuth } = useAuth();

const loading = ref(false);
const loadError = ref(false);
const profile = ref<Api.Auth.UserProfile | null>(null);
const editVisible = ref(false);
const passwordVisible = ref(false);

const displayName = computed(() => (profile.value?.nickName || profile.value?.userName || '').trim() || '—');
const avatarSeed = computed(() => (displayName.value === '—' ? 'U' : displayName.value));
const roleText = computed(() => (profile.value?.roleNames || []).filter(Boolean).join('、') || '—');
const statusLabel = computed(() => {
  const status = profile.value?.status;
  if (!status) return '—';
  return $t(enableStatusRecord[status]);
});
const genderLabel = computed(() => {
  const gender = profile.value?.userGender;
  if (!gender || !(gender in userGenderRecord)) return '—';
  return $t(userGenderRecord[gender as Api.SystemManage.UserGender]);
});
const canEdit = computed(() => hasAuth('B_USER_CENTER::BTN_EDIT_PROFILE'));
const canChangePassword = computed(() => hasAuth('B_USER_CENTER::BTN_CHANGE_PASSWORD'));

async function loadProfile() {
  loading.value = true;
  loadError.value = false;
  try {
    const { data, error } = await fetchGetProfile();
    if (error || !data) {
      loadError.value = true;
      profile.value = null;
      return;
    }
    profile.value = data;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadProfile();
});
</script>

<template>
  <div class="h-full overflow-auto bg-[#F5F5F7] px-18px py-18px dark:bg-[#1C1C1E]">
    <div class="mx-auto max-w-860px flex flex-col gap-18px">
      <NSpin :show="loading">
        <NResult
          v-if="loadError && !loading"
          status="error"
          :title="$t('page.userCenter.loadFailed')"
          class="bg-white rd-12px dark:bg-[#242426]"
        >
          <template #footer>
            <NButton round type="primary" @click="loadProfile">{{ $t('page.userCenter.reload') }}</NButton>
          </template>
        </NResult>

        <template v-else-if="profile">
          <section
            class="border border-[rgba(0,0,0,0.08)] rounded-12px bg-white p-18px shadow-[0_1px_3px_rgba(0,0,0,0.04)] dark:border-[rgba(255,255,255,0.10)] dark:bg-[#242426]"
          >
            <div class="flex items-start gap-16px">
              <EmployeeAvatar :name="avatarSeed" :emp-no="profile.userName" :src="profile.avatarUrl" :size="72" />
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-8px">
                  <div class="truncate text-22px font-600 text-[#1D1D1F] dark:text-[#F5F5F7]">{{ displayName }}</div>
                  <NTag round :bordered="false" size="small" :type="profile.status === '1' ? 'success' : 'default'">
                    {{ statusLabel }}
                  </NTag>
                </div>
                <div class="mt-4px text-13px text-[#515155] dark:text-[#AEAEB2]">{{ profile.userName }}</div>
                <div class="mt-8px flex flex-wrap gap-6px">
                  <NTag v-for="name in profile.roleNames" :key="name" round :bordered="false" size="small" type="info">
                    {{ name }}
                  </NTag>
                  <span v-if="!profile.roleNames?.length" class="text-12px text-[#636366]">—</span>
                </div>
              </div>
              <div class="flex flex-none flex-wrap justify-end gap-8px">
                <NButton v-if="canEdit" round size="small" @click="editVisible = true">
                  {{ $t('page.userCenter.editProfile') }}
                </NButton>
                <NButton v-if="canChangePassword" round size="small" type="primary" @click="passwordVisible = true">
                  {{ $t('page.userCenter.changePassword') }}
                </NButton>
              </div>
            </div>
          </section>

          <section
            class="overflow-hidden border border-[rgba(0,0,0,0.08)] rounded-12px bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)] dark:border-[rgba(255,255,255,0.10)] dark:bg-[#242426]"
          >
            <div class="px-16px py-12px text-11px font-600 tracking-wide text-[#636366] dark:text-[#98989D]">
              {{ $t('page.userCenter.basicInfo') }}
            </div>
            <div class="border-t border-[rgba(0,0,0,0.08)] dark:border-[rgba(255,255,255,0.10)]">
              <div
                class="grid grid-cols-[132px_1fr] items-center gap-12px min-h-44px px-16px border-b border-[rgba(0,0,0,0.08)] dark:border-[rgba(255,255,255,0.10)]"
              >
                <span class="text-13px text-[#515155] dark:text-[#AEAEB2]">{{ $t('page.userCenter.userName') }}</span>
                <span class="flex min-w-0 items-center gap-8px">
                  <span class="text-13px text-[#1D1D1F] dark:text-[#F5F5F7]">{{ profile.userName || '—' }}</span>
                  <span class="text-12px text-[#636366] dark:text-[#98989D]">
                    {{ $t('page.userCenter.userNameHint') }}
                  </span>
                </span>
              </div>
              <div
                class="grid grid-cols-[132px_1fr] items-center gap-12px min-h-44px px-16px border-b border-[rgba(0,0,0,0.08)] dark:border-[rgba(255,255,255,0.10)]"
              >
                <span class="text-13px text-[#515155] dark:text-[#AEAEB2]">{{ $t('page.userCenter.pmsUserId') }}</span>
                <span class="flex min-w-0 items-center gap-8px">
                  <span class="text-13px text-[#1D1D1F] dark:text-[#F5F5F7]">{{ profile.pmsUserId || '—' }}</span>
                  <span class="text-12px text-[#636366] dark:text-[#98989D]">
                    {{ $t('page.userCenter.pmsUserIdHintShort') }}
                  </span>
                </span>
              </div>
              <div
                class="grid grid-cols-[132px_1fr] items-center gap-12px min-h-44px px-16px border-b border-[rgba(0,0,0,0.08)] dark:border-[rgba(255,255,255,0.10)]"
              >
                <span class="text-13px text-[#515155] dark:text-[#AEAEB2]">{{ $t('page.userCenter.nickName') }}</span>
                <span class="text-13px text-[#1D1D1F] dark:text-[#F5F5F7]">{{ profile.nickName || '—' }}</span>
              </div>
              <div
                class="grid grid-cols-[132px_1fr] items-center gap-12px min-h-44px px-16px border-b border-[rgba(0,0,0,0.08)] dark:border-[rgba(255,255,255,0.10)]"
              >
                <span class="text-13px text-[#515155] dark:text-[#AEAEB2]">{{ $t('page.userCenter.userGender') }}</span>
                <span class="text-13px text-[#1D1D1F] dark:text-[#F5F5F7]">{{ genderLabel }}</span>
              </div>
              <div
                class="grid grid-cols-[132px_1fr] items-center gap-12px min-h-44px px-16px border-b border-[rgba(0,0,0,0.08)] dark:border-[rgba(255,255,255,0.10)]"
              >
                <span class="text-13px text-[#515155] dark:text-[#AEAEB2]">{{ $t('page.userCenter.userPhone') }}</span>
                <span class="text-13px tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {{ profile.userPhone || '—' }}
                </span>
              </div>
              <div
                class="grid grid-cols-[132px_1fr] items-center gap-12px min-h-44px px-16px border-b border-[rgba(0,0,0,0.08)] dark:border-[rgba(255,255,255,0.10)]"
              >
                <span class="text-13px text-[#515155] dark:text-[#AEAEB2]">{{ $t('page.userCenter.userEmail') }}</span>
                <span class="text-13px text-[#1D1D1F] dark:text-[#F5F5F7]">{{ profile.userEmail || '—' }}</span>
              </div>
              <div
                class="grid grid-cols-[132px_1fr] items-center gap-12px min-h-44px px-16px border-b border-[rgba(0,0,0,0.08)] dark:border-[rgba(255,255,255,0.10)]"
              >
                <span class="text-13px text-[#515155] dark:text-[#AEAEB2]">{{ $t('page.userCenter.userRole') }}</span>
                <span class="text-13px text-[#1D1D1F] dark:text-[#F5F5F7]">{{ roleText }}</span>
              </div>
              <div class="grid grid-cols-[132px_1fr] items-center gap-12px min-h-44px px-16px">
                <span class="text-13px text-[#515155] dark:text-[#AEAEB2]">{{ $t('page.userCenter.userStatus') }}</span>
                <span class="text-13px text-[#1D1D1F] dark:text-[#F5F5F7]">{{ statusLabel }}</span>
              </div>
            </div>
          </section>

          <section
            class="border border-[rgba(0,0,0,0.08)] rounded-12px bg-white p-16px shadow-[0_1px_3px_rgba(0,0,0,0.04)] dark:border-[rgba(255,255,255,0.10)] dark:bg-[#242426]"
          >
            <div class="mb-10px text-11px font-600 tracking-wide text-[#636366] dark:text-[#98989D]">
              {{ $t('page.userCenter.accountSecurity') }}
            </div>
            <div
              class="flex items-center justify-between gap-12px rounded-10px bg-[#F5F5F7] px-14px py-12px dark:bg-[#2C2C2E]"
            >
              <div class="min-w-0">
                <div class="text-13px font-600 text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {{ $t('page.userCenter.loginPassword') }}
                </div>
                <div class="mt-2px text-12px text-[#636366] dark:text-[#98989D]">
                  {{ $t('page.userCenter.loginPasswordHint') }}
                </div>
              </div>
              <NButton v-if="canChangePassword" round size="small" @click="passwordVisible = true">
                {{ $t('page.userCenter.changePassword') }}
              </NButton>
            </div>
          </section>
        </template>
      </NSpin>
    </div>

    <ProfileEditModal v-model:visible="editVisible" :profile="profile" @submitted="loadProfile" />
    <ChangePasswordModal v-model:visible="passwordVisible" />
  </div>
</template>
