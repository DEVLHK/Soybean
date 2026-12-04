import { sha256 as nobleSha256 } from '@noble/hashes/sha256';

/** Uint8Array → hex 字符串 */
function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function toHexAsync(bytes: Uint8Array): Promise<string> {
  return Promise.resolve(toHex(bytes));
}

/**
 * 计算 Blob 的 sha256（hex）。
 * 优先 crypto.subtle（安全上下文 + 文件不超过 64MB，一次性读入）；
 * 其余情况（内网 HTTP 非安全上下文 / 大文件）用 @noble/hashes 分块增量计算。
 */
export async function sha256Blob(blob: Blob, onProgress?: (pct: number) => void): Promise<string> {
  const CHUNK = 8 * 1024 * 1024;
  const subtleAvailable = typeof window !== 'undefined' && window.isSecureContext && Boolean(window.crypto?.subtle);

  if (subtleAvailable && blob.size <= 64 * 1024 * 1024) {
    const buffer = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    onProgress?.(100);
    return toHex(new Uint8Array(digest));
  }

  const hash = nobleSha256.create();
  let offset = 0;
  while (offset < blob.size) {
    const chunk = await blob.slice(offset, offset + CHUNK).arrayBuffer();
    hash.update(new Uint8Array(chunk));
    offset += CHUNK;
    onProgress?.(Math.min(100, Math.round((offset / blob.size) * 100)));
  }
  return toHexAsync(hash.digest());
}

/** sha256(Uint8Array)（同步、增量结果，用于 Worker 内或小对象） */
export async function sha256Bytes(bytes: Uint8Array): Promise<string> {
  return toHexAsync(nobleSha256.create().update(bytes).digest());
}
