import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { fetchSaveCurrentProject } from '@/service/api/auth';
import { fetchGetProjectOptions } from '@/service/api/project-list';
import type { ProjectOptionItem } from '@/service/api/project-list';
import { $t } from '@/locales';

const STORAGE_KEY = 'soybean_active_project_id';

export const COUNTRY_META: Record<string, { name: string; flag: string }> = {
  CN: { name: '中国', flag: '🇨🇳' },
  BD: { name: '孟加拉国', flag: '🇧🇩' },
  SG: { name: '新加坡', flag: '🇸🇬' },
  US: { name: '美国', flag: '🇺🇸' }
};

export function getCountryLabel(code?: string): string {
  const c = (code || 'CN').toUpperCase();
  const meta = COUNTRY_META[c];
  return meta ? `${meta.flag} ${meta.name} (${c})` : c;
}

export function getCountryShortName(code?: string): string {
  const c = (code || 'CN').toUpperCase();
  return COUNTRY_META[c]?.name || c;
}

export const useProjectContextStore = defineStore('project-context-store', () => {
  const projects = ref<ProjectOptionItem[]>([]);
  const loading = ref(false);
  const loaded = ref(false);
  // 不以 localStorage 作为登录后的权威值，避免同一浏览器换账号时沿用上一个用户的项目。
  const activeProjectId = ref<string>('');

  const activeProject = computed<ProjectOptionItem | null>(() => {
    if (!projects.value.length) return null;
    const exact = projects.value.find(p => p.projectId.toLowerCase() === activeProjectId.value.toLowerCase());
    return exact || projects.value[0] || null;
  });

  function setActiveProject(projectId: string) {
    const clean = (projectId || '').trim();
    activeProjectId.value = clean;
    if (clean) {
      localStorage.setItem(STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  /** 登录或刷新恢复登录态时，以数据库保存的当前项目为准。空值不写库。 */
  function applySavedCurrentProject(projectId?: string | null) {
    const clean = (projectId || '').trim();
    activeProjectId.value = clean;
    if (clean) {
      localStorage.setItem(STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    if (projects.value.length > 0) {
      const exists =
        Boolean(clean) && projects.value.some(item => item.projectId.toLowerCase() === clean.toLowerCase());
      if (!exists) {
        setActiveProject(projects.value[0].projectId);
      }
    }
  }

  /** 顶栏主动选择：先本地切换，再保存到当前用户。保存失败不回滚本地选择。 */
  async function selectActiveProject(projectId: string) {
    const clean = (projectId || '').trim();
    setActiveProject(clean);
    if (!clean) return;
    const { error } = await fetchSaveCurrentProject(clean);
    if (error) {
      window.$message?.warning($t('common.currentProjectSaveFailed'));
    }
  }

  async function refreshProjects(force = false) {
    if (loading.value) return;
    if (loaded.value && !force && projects.value.length > 0) return;
    loading.value = true;
    try {
      const { data, error } = await fetchGetProjectOptions(false);
      if (!error) {
        projects.value = data;
        loaded.value = true;
        if (data.length > 0) {
          const exists = data.some(p => p.projectId.toLowerCase() === activeProjectId.value.toLowerCase());
          if (!exists) {
            // 回退到列表第一个，只改本地显示，不写数据库
            setActiveProject(data[0].projectId);
          }
        }
      }
    } finally {
      loading.value = false;
    }
  }

  return {
    projects,
    loading,
    loaded,
    activeProjectId,
    activeProject,
    setActiveProject,
    selectActiveProject,
    applySavedCurrentProject,
    refreshProjects
  };
});
