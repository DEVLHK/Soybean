import { localStg } from '@/utils/storage';

const KEY = 'projectDutyLastProject';

function readAll(): Record<string, string> {
  try {
    return (localStg.get(KEY) as unknown as Record<string, string>) ?? {};
  } catch {
    return {};
  }
}

export function getLastDutyProjectId(userId: number | string): number | null {
  const all = readAll();
  const raw = all[String(userId)];
  if (!raw) return null;
  const id = Number(raw);
  return Number.isFinite(id) ? id : null;
}

export function setLastDutyProjectId(userId: number | string, projectId: number): void {
  const all = readAll();
  all[String(userId)] = String(projectId);
  localStg.set(KEY, all);
}
