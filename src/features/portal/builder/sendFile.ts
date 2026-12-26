import { api } from '@/lib/api';
import type { AdFile } from '@/features/business/types';

type Reply = { got?: number; file?: AdFile; message?: string };
type Sent = { status: number; body: Reply };

const tries = 5;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** One piece. This is the older kind of request because it can say how much has gone so far. */
const sendPiece = (path: string, piece: Blob, stop: AbortSignal, moving: (bytes: number) => void) =>
  new Promise<Sent>((done) => {
    const req = new XMLHttpRequest();
    const cancel = () => req.abort();
    const finish = (status: number) => {
      stop.removeEventListener('abort', cancel);
      let body: Reply = {};
      try {
        body = JSON.parse(req.responseText) as Reply;
      } catch {
        // Nothing we can read is the same as nothing at all.
      }
      done({ status, body });
    };
    req.open('POST', path);
    req.setRequestHeader('content-type', 'application/octet-stream');
    req.timeout = 120_000;
    req.upload.onprogress = (e) => moving(e.loaded);
    req.onload = () => finish(req.status);
    req.onerror = req.ontimeout = req.onabort = () => finish(0);
    stop.addEventListener('abort', cancel);
    req.send(piece);
  });

/** Sends a file a piece at a time, so a bad connection only costs the piece it was on. Null means they cancelled it. */
export async function sendFile(file: File, stop: AbortSignal, moving: (share: number) => void): Promise<{ file: AdFile } | { problem: string } | null> {
  const begun = await api<{ id: string; piece: number }>('POST', '/api/media', { name: file.name, size: file.size });
  if (stop.aborted) return null;
  if (!begun.ok) return { problem: begun.message };
  const { id, piece } = begun.data;
  let at = 0;
  let failed = 0;
  while (!stop.aborted) {
    const { status, body } = await sendPiece(`/api/media/${id}?from=${at}`, file.slice(at, at + piece), stop, (bytes) => moving(Math.min(0.99, (at + bytes) / file.size)));
    if (stop.aborted) break;
    if (status === 200 && body.file) return { file: body.file };
    if (status === 200 && typeof body.got === 'number') {
      at = body.got;
      failed = 0;
    } else if (status === 0 || status >= 500) {
      if (++failed >= tries) return { problem: 'The connection kept dropping. Try again when it’s better.' };
      await wait(600 * 2 ** failed);
    } else return { problem: body.message ?? 'That didn’t work. Try it again.' };
  }
  return null;
}
