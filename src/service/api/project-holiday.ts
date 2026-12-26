import { request } from '../request';
import type { HolidayIconType, HolidayImportRow, HolidayItemRecord, HolidayType } from './country-holiday';

const PREFIX = '/projectHoliday';

export interface ProjectHolidaySheetItem {
  id: number;
  projectId: string;
  year: number;
  createdCountryCode: string;
  liveCountryCode: string;
  countryChanged: boolean;
  remark: string;
  itemCount: number;
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
}

export interface RangeHolidayBadge {
  holidayDate: string;
  name: string;
  holidayType: HolidayType;
  iconType: HolidayIconType;
  source: string;
  remark: string;
}

export async function fetchGetProjectHolidaySheets(projectId: string) {
  const { data, error } = await request<{
    project: { projectId: string; projectName: string; countryCode: string } | null;
    list: ProjectHolidaySheetItem[];
  }>({
    url: `${PREFIX}/getSheets`,
    method: 'get',
    params: { projectId }
  });
  return {
    project: data?.project ?? null,
    list: data?.list ?? [],
    error
  };
}

export function fetchCreateProjectHolidaySheet(data: { projectId: string; year: number; remark?: string }) {
  return request<{
    sheetId: number;
    projectId: string;
    year: number;
    countryCode: string;
    clonedCount: number;
  }>({
    url: `${PREFIX}/createSheet`,
    method: 'post',
    data
  });
}

export function fetchDeleteProjectHolidaySheet(data: { sheetId: number }) {
  return request<{ deletedSheetId: number }>({
    url: `${PREFIX}/deleteSheet`,
    method: 'post',
    data
  });
}

export async function fetchGetProjectHolidayItems(sheetId: number) {
  const { data, error } = await request<{ list: HolidayItemRecord[] }>({
    url: `${PREFIX}/getItems`,
    method: 'get',
    params: { sheetId }
  });
  return { data: data?.list ?? [], error };
}

export function fetchSaveProjectHolidayItem(data: {
  id?: number;
  sheetId: number;
  holidayDate: string;
  endDate?: string;
  name: string;
  holidayType: HolidayType;
  iconType: HolidayIconType;
  remark?: string;
}) {
  return request<{ savedCount: number; dates: string[] }>({
    url: `${PREFIX}/saveItem`,
    method: 'post',
    data
  });
}

export function fetchDeleteProjectHolidayItem(data: { id: number }) {
  return request<{ deletedId: number }>({
    url: `${PREFIX}/deleteItem`,
    method: 'post',
    data
  });
}

export function fetchImportProjectHolidays(data: {
  sheetId: number;
  conflictPolicy: 'overwrite' | 'skip';
  items: HolidayImportRow[];
}) {
  return request<{
    added: number;
    updated: number;
    skipped: number;
    errors: string[];
  }>({
    url: `${PREFIX}/importItems`,
    method: 'post',
    data
  });
}

export async function fetchGetRangeHolidays(params: {
  countryCode?: string;
  projectId?: string;
  deptProjectId?: number;
  startDate: string;
  endDate: string;
}) {
  const { data, error } = await request<{
    resolvedProjectId: string;
    map: Record<string, RangeHolidayBadge>;
    list: RangeHolidayBadge[];
  }>({
    url: `${PREFIX}/getRangeHolidays`,
    method: 'get',
    params
  });
  return {
    resolvedProjectId: data?.resolvedProjectId ?? '',
    map: data?.map ?? {},
    list: data?.list ?? [],
    error
  };
}
