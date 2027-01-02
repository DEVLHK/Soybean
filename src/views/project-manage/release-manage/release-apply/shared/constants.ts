import { computed, ref } from 'vue';
import type { SelectOption, TagProps } from 'naive-ui';
import { fetchGetCommonCodeOptions } from '@/service/api/common-code';
import { fetchGetReleaseOptions } from '@/service/api/release-manage';

export const RELEASE_PERMS = {
  CREATE: 'B_RELEASE_APPLY::BTN_CREATE',
  EDIT: 'B_RELEASE_APPLY::BTN_EDIT',
  DELIVERABLE: 'B_RELEASE_APPLY::BTN_DELIVERABLE',
  COPY_DELIVERABLE: 'B_RELEASE_APPLY::BTN_COPY_DELIVERABLE',
  ADD_DELIVERABLE: 'B_RELEASE_APPLY::BTN_ADD_DELIVERABLE',
  DELETE_DELIVERABLE: 'B_RELEASE_APPLY::BTN_DELETE_DELIVERABLE',
  SAVE_DELIVERABLE: 'B_RELEASE_APPLY::BTN_SAVE_DELIVERABLE',
  DOWNLOAD_DELIVERABLE_FILE: 'B_RELEASE_APPLY::BTN_DOWNLOAD_DELIVERABLE_FILE',
  PREVIEW_DELIVERABLE_FILE: 'B_RELEASE_APPLY::BTN_PREVIEW_DELIVERABLE_FILE',
  REUPLOAD_DELIVERABLE_FILE: 'B_RELEASE_APPLY::BTN_REUPLOAD_DELIVERABLE_FILE',
  REMOVE_DELIVERABLE_FILE: 'B_RELEASE_APPLY::BTN_REMOVE_DELIVERABLE_FILE',
  ADD_IMAGE: 'B_RELEASE_APPLY::BTN_ADD_IMAGE',
  ADD_APP: 'B_RELEASE_APPLY::BTN_ADD_APP',
  COPY_REQ_NO: 'B_RELEASE_APPLY::BTN_COPY_REQ_NO',
  DETAIL_MAXIMIZE: 'B_RELEASE_APPLY::BTN_DETAIL_MAXIMIZE',
  SUBMIT: 'B_RELEASE_APPLY::BTN_SUBMIT',
  DELETE: 'B_RELEASE_APPLY::BTN_DELETE',
  APPROVE: 'B_RELEASE_APPLY::BTN_APPROVE',
  EXEC: 'B_RELEASE_APPLY::BTN_EXEC',
  MARK_RELEASED: 'B_RELEASE_APPLY::BTN_MARK_RELEASED',
  DOWNLOAD_PKG: 'B_RELEASE_APPLY::BTN_DOWNLOAD_PKG',
  START_RELEASE: 'B_RELEASE_APPLY::BTN_START_RELEASE',
  REJECT_RELEASE: 'B_RELEASE_APPLY::BTN_REJECT_RELEASE',
  CANCEL: 'B_RELEASE_APPLY::BTN_CANCEL',
  PKG_SHARE_LINK: 'B_RELEASE_APPLY::BTN_PKG_SHARE_LINK',
  MAIL_TEMPLATE: 'B_RELEASE_APPLY::BTN_MAIL_TEMPLATE',
  ADD_NAMESPACE: 'B_RELEASE_APPLY::BTN_ADD_NAMESPACE',
  ADD_DB_IP: 'B_RELEASE_APPLY::BTN_ADD_DB_IP',
  ADD_DB_NAME: 'B_RELEASE_APPLY::BTN_ADD_DB_NAME',
  ADD_DB_SCHEMA: 'B_RELEASE_APPLY::BTN_ADD_DB_SCHEMA',
  ADD_DB_USER: 'B_RELEASE_APPLY::BTN_ADD_DB_USER',
  ADD_NACOS_GROUP: 'B_RELEASE_APPLY::BTN_ADD_NACOS_GROUP',
  MANUAL_EDIT: 'B_RELEASE_MANUAL::BTN_EDIT',
  MANUAL_PUBLISH: 'B_RELEASE_MANUAL::BTN_PUBLISH',
  MANUAL_DELETE: 'B_RELEASE_MANUAL::BTN_DELETE',
  MANUAL_SHARE: 'B_RELEASE_MANUAL::BTN_SHARE',
  MANUAL_BATCH_EXPORT_PDF: 'B_RELEASE_MANUAL::BTN_BATCH_EXPORT_PDF',
  WF_EDIT: 'B_RELEASE_WF::BTN_EDIT'
};

export const RELEASE_ROUTES = {
  APPLY: 'project-manage_release-manage_release-apply',
  MANUAL: 'project-manage_release-manage_release-manual',
  WORKFLOW: 'project-manage_release-manage_release-workflow'
} as const;

export const STATUS_TAG: Record<string, TagProps['type']> = {
  draft: 'default',
  reviewing: 'info',
  approved: 'success',
  releasing: 'warning',
  rejected: 'error',
  released: 'primary',
  cancelled: 'default'
};

export interface DictItem {
  code: string;
  label: string;
  enLabel: string;
  subType: string;
}

const dictCache: Record<string, DictItem[]> = {};
const dictInFlight: Record<string, Promise<DictItem[]> | undefined> = {};
let baseCache: Api.ReleaseManage.BaseOptions | null = null;
let baseInFlight: Promise<Api.ReleaseManage.BaseOptions | null> | null = null;

function fetchDictType(type: string, force = false): Promise<DictItem[]> {
  if (!force && dictCache[type]) return Promise.resolve(dictCache[type]);
  if (!force && dictInFlight[type]) return dictInFlight[type]!;
  const p = fetchGetCommonCodeOptions(type)
    .then(res => {
      const list = (res.data || []).map(x => ({
        code: x.code,
        label: x.cnDescription || x.enDescription || x.code,
        enLabel: x.enDescription || x.cnDescription || x.code,
        subType: x.subType || ''
      }));
      if (list.length) dictCache[type] = list;
      return list;
    })
    .finally(() => {
      delete dictInFlight[type];
    });
  dictInFlight[type] = p;
  return p;
}

function fetchBaseOptions(force = false): Promise<Api.ReleaseManage.BaseOptions | null> {
  if (!force && baseCache) return Promise.resolve(baseCache);
  if (!force && baseInFlight) return baseInFlight;
  const p = fetchGetReleaseOptions()
    .then(res => {
      if (!res.error && res.data) {
        baseCache = res.data;
        return res.data;
      }
      return baseCache;
    })
    .finally(() => {
      baseInFlight = null;
    });
  baseInFlight = p;
  return p;
}

/** 发版管理页面共用的字典（common_code）与基础数据（带内存缓存与并发去重） */
export function useReleaseDict(types: string[]) {
  const initial: Record<string, DictItem[]> = {};
  types.forEach(t => {
    if (dictCache[t]) initial[t] = dictCache[t];
  });
  const dict = ref<Record<string, DictItem[]>>(initial);
  const base = ref<Api.ReleaseManage.BaseOptions | null>(baseCache);

  async function load(force = false) {
    const tasks: Promise<unknown>[] = [
      fetchBaseOptions(force).then(data => {
        if (data) base.value = data;
      })
    ];
    types.forEach(t => {
      if (!force && dictCache[t]) {
        dict.value[t] = dictCache[t];
        return;
      }
      tasks.push(
        fetchDictType(t, force).then(list => {
          dict.value = { ...dict.value, [t]: list };
        })
      );
    });
    await Promise.all(tasks);
  }

  function items(type: string) {
    return dict.value[type] || [];
  }

  function options(type: string): SelectOption[] {
    return items(type).map(x => ({ label: x.label, value: x.code }));
  }

  function label(type: string, code: string) {
    return items(type).find(x => x.code === code)?.label || code;
  }

  function enLabel(type: string, code: string) {
    return items(type).find(x => x.code === code)?.enLabel || code;
  }

  function chapterOf(type: string) {
    return items('RELEASE_DELIVERABLE_TYPE').find(x => x.code === type)?.subType || '';
  }

  function sopChapters(selected: string[]) {
    if (!selected.length) return '';
    const chapters = items('RELEASE_SOP_CHAPTER').map(x => x.code);
    const out = [chapters[0] || 'CH00'];
    items('RELEASE_DELIVERABLE_TYPE').forEach(x => {
      if (selected.includes(x.code) && x.subType && !out.includes(x.subType)) out.push(x.subType);
    });
    if (selected.length > 1 && chapters.includes('CH09') && !out.includes('CH09')) out.push('CH09');
    return out.join('/');
  }

  function conditionText(expr?: Api.ReleaseManage.ConditionExpr | null) {
    if (!expr || expr.always) return '';
    const list = expr.any || expr.all || [];
    if (!list.length) return '';
    const names = list.map(k => {
      const hit = items('WF_CONDITION').find(x => x.code === k);
      if (hit) return hit.label;
      if (k.startsWith('type:')) return `含 ${label('RELEASE_DELIVERABLE_TYPE', k.slice(5))}`;
      return k;
    });
    return names.join(expr.all ? ' 且 ' : ' 或 ');
  }

  const projectOptions = computed<SelectOption[]>(() =>
    (base.value?.projects || []).map(p => ({
      label: p.projectName && p.projectName !== p.projectId ? `${p.projectId}（${p.projectName}）` : p.projectId,
      value: p.projectId
    }))
  );

  return { dict, base, load, items, options, label, enLabel, chapterOf, sopChapters, conditionText, projectOptions };
}

export type ReleaseDict = ReturnType<typeof useReleaseDict>;
