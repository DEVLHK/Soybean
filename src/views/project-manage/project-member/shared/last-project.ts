/**
 * 「项目成员明细」上次选择项目的本地记录（纯函数 + localStorage 读写）。
 * 键 `projectMemberLastProject`：用户 id → 项目 id（localStg 的键不能动态拼接，用一个键存映射）。
 */
import { localStg } from '@/utils/storage';

const KEY = 'projectMemberLastProject';

function readAll(): Record<string, string> {
  try {
    return (localStg.get(KEY) as unknown as Record<string, string>) ?? {};
  } catch {
    return {};
  }
}

/** 读取某用户上次选择的项目 id；没有记录返回 null */
export function getLastProjectId(userId: number): number | null {
  const all = readAll();
  const raw = all[String(userId)];
  if (!raw) return null;
  const id = Number(raw);
  return Number.isFinite(id) ? id : null;
}

/** 写入某用户上次选择的项目 id */
export function setLastProjectId(userId: number, projectId: number): void {
  const all = readAll();
  all[String(userId)] = String(projectId);
  localStg.set(KEY, all);
}
