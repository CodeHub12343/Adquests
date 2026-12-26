import { createReadStream } from 'node:fs';
import { access, mkdir, open, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { dataFolder } from './db';
import { Refused } from './refused';

/**
 * Where uploaded files are kept. On this computer that's a folder beside the database. A hosted copy needs MEDIA_FOLDER,
 * a disk that lasts, because most hosts throw away anything written elsewhere. A video company would replace this file only.
 */
function folder(): string {
  const set = process.env.MEDIA_FOLDER;
  if (set) return path.resolve(/*turbopackIgnore: true*/ set);
  if (process.env.DATABASE_URL) throw new Refused(503, 'We can’t take uploads yet. We’re still setting up where they’re kept.');
  return path.join(dataFolder(), 'media');
}

// Ids are made by the database, so nothing anyone types ever becomes part of a path.
export const pathOf = (id: string) => path.join(folder(), id);

export const canStore = () => void folder();

/** Writes one piece where it belongs. Sending the same piece twice changes nothing. */
export async function writePiece(id: string, from: number, bytes: Uint8Array) {
  await mkdir(folder(), { recursive: true });
  const file = await open(pathOf(id), from === 0 ? 'w' : 'r+');
  try {
    await file.write(bytes, 0, bytes.length, from);
  } finally {
    await file.close();
  }
}

export const forget = (id: string) => rm(pathOf(id), { force: true });

export const isThere = (id: string) => access(pathOf(id)).then(() => true, () => false);

export const readPart = (id: string, start: number, end: number) => Readable.toWeb(createReadStream(pathOf(id), { start, end })) as ReadableStream<Uint8Array>;

export const everyFile = () => readdir(/* turbopackIgnore: true */ folder()).catch(() => [] as string[]);
