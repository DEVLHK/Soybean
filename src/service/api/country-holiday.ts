import { request } from '../request';

const PREFIX = '/countryHoliday';

export type HolidayType = 'legal' | 'makeup' | 'festival' | 'custom';
export type HolidayIconType = 'rest' | 'work' | 'festival' | 'custom';

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}

export interface CountryHolidayYearItem {
  year: number;
  count: number;
}

export interface HolidayItemRecord {
  id: number;
  countryCode?: string;
  sheetId?: number;
  projectId?: string;
  year: number;
  holidayDate: string;
  name: string;
  holidayType: HolidayType;
  iconType: HolidayIconType;
  remark: string;
  source: string;
  updateBy?: string;
  updateTime?: string;
}

export interface HolidayImportRow {
  holidayDate: string;
  name: string;
  holidayType?: HolidayType;
  iconType?: HolidayIconType;
  remark?: string;
}

export async function fetchGetHolidayCountries() {
  const { data, error } = await request<{ list: CountryOption[] }>({
    url: `${PREFIX}/getCountries`,
    method: 'get'
  });
  return { data: data?.list ?? [], error };
}

export async function fetchGetCountryHolidayYears(countryCode: string) {
  const { data, error } = await request<{
    countryCode: string;
    years?: CountryHolidayYearItem[];
    list?: Array<number | CountryHolidayYearItem>;
  }>({
    url: `${PREFIX}/getYears`,
    method: 'get',
    params: { countryCode }
  });
  const raw: Array<number | CountryHolidayYearItem> = data?.years ?? data?.list ?? [];
  const years = raw.map(item => (typeof item === 'number' ? { year: item, count: 0 } : item));
  return { data: years, error };
}

export function fetchAddCountryHolidayYear(data: { countryCode: string; year: number }) {
  return request<{ countryCode: string; year: number }>({
    url: `${PREFIX}/addYear`,
    method: 'post',
    data
  });
}

export async function fetchGetCountryHolidayList(countryCode: string, year: number) {
  const { data, error } = await request<{ list: HolidayItemRecord[] }>({
    url: `${PREFIX}/getList`,
    method: 'get',
    params: { countryCode, year }
  });
  return { data: data?.list ?? [], error };
}

export function fetchSaveCountryHolidayItem(data: {
  id?: number;
  countryCode: string;
  year?: number;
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

export function fetchDeleteCountryHolidayItem(data: { id: number }) {
  return request<{ deletedId: number }>({
    url: `${PREFIX}/deleteItem`,
    method: 'post',
    data
  });
}

export function fetchSyncChinaHoliday(data: {
  countryCode: string;
  year: number;
  conflictPolicy: 'overwrite' | 'skip';
}) {
  return request<{
    countryCode: string;
    year: number;
    provider: string;
    totalFetched: number;
    added: number;
    updated: number;
    skipped: number;
  }>({
    url: `${PREFIX}/syncChina`,
    method: 'post',
    data
  });
}

export function fetchImportCountryHolidays(data: {
  countryCode: string;
  year: number;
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
