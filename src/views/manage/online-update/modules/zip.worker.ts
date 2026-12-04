import { Zip, ZipDeflate } from 'fflate';

/**
 * zip 压缩 Worker（fflate 流式压缩，主线程不卡顿）。
 * 消息协议：
 *  main → worker:
 *    { type: 'file', name, level }    开始一个文件（level 0 = store，不压缩）
 *    { type: 'chunk', data, last }    推入该文件的一段内容（data 为转移的 ArrayBuffer）
 *    { type: 'end' }                  全部文件结束，输出最终 zip
 *  worker → main:
 *    { type: 'out', data }            zip 输出流的一段（Uint8Array，转移）
 *    { type: 'file-done', name }      单个文件压缩完成
 *    { type: 'done', data }           最终 zip 字节（Uint8Array，转移）
 *    { type: 'error', message }       出错
 */
interface FileMsg {
  type: 'file';
  name: string;
  level: 0 | 6;
}
interface ChunkMsg {
  type: 'chunk';
  data: ArrayBuffer;
  last: boolean;
}
interface EndMsg {
  type: 'end';
}
type InMessage = FileMsg | ChunkMsg | EndMsg;

let zip: Zip | null = null;
let current: ZipDeflate | null = null;

function postToMain(message: Record<string, unknown>, transfer?: Transferable[]) {
  (self as unknown as Worker).postMessage(message, transfer ?? []);
}

self.addEventListener('message', (event: MessageEvent<InMessage>) => {
  const msg = event.data;

  switch (msg.type) {
    case 'file': {
      if (!zip) {
        zip = new Zip((err, chunk, final) => {
          if (err) {
            postToMain({ type: 'error', message: String(err) });
            return;
          }
          postToMain({ type: 'out', data: chunk }, [chunk.buffer]);
          if (final) postToMain({ type: 'done' });
        });
      }
      current = new ZipDeflate(msg.name, { level: msg.level });
      zip.add(current);
      break;
    }
    case 'chunk': {
      const data = new Uint8Array(msg.data);
      current?.push(data, msg.last);
      if (msg.last) {
        current = null;
        postToMain({ type: 'file-done' });
      }
      break;
    }
    case 'end': {
      zip?.end();
      break;
    }
    default:
      break;
  }
});
