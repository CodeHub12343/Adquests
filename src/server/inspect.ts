import { open, type FileHandle } from 'node:fs/promises';
import { Refused } from './refused';

/** What's really in a file, read from its bytes. Its name and what the browser said about it are never trusted. */
export type Found = { video: boolean; type: 'video/mp4' | 'image/jpeg' | 'image/png'; seconds: number | null };

const wrong = (message: string) => new Refused(400, message, 'file');
const broken = () => wrong('We couldn’t open that file. Save it again and try once more.');

async function read(file: FileHandle, from: number, length: number): Promise<Buffer> {
  const bytes = Buffer.alloc(length);
  const { bytesRead } = await file.read(bytes, 0, length, from);
  return bytes.subarray(0, bytesRead);
}

type Box = { type: string; from: number; to: number };

/** An MP4 or MOV is a list of boxes, some with more boxes inside. This gives the boxes at one level. */
function* boxesIn(b: Buffer, from = 0, to = b.length): Generator<Box> {
  let at = from;
  while (at + 8 <= to) {
    let size = b.readUInt32BE(at);
    let head = 8;
    if (size === 1 && at + 16 <= to) {
      size = Number(b.readBigUInt64BE(at + 8));
      head = 16;
    } else if (size === 0) size = to - at;
    if (size < head || at + size > to) return;
    yield { type: b.toString('latin1', at + 4, at + 8), from: at + head, to: at + size };
    at += size;
  }
}
const child = (b: Buffer, box: Box | undefined, type: string) => box && [...boxesIn(b, box.from, box.to)].find((x) => x.type === type);

const biggestIndex = 24 * 1024 * 1024;
const mostBoxes = 20_000;

/** Some recorders write a video in many small parts and leave the length out of the index, so the parts are added up. */
function lengthOfPart(b: Buffer, moof: Box, track: number, usual: number): number {
  let ticks = 0;
  for (const traf of boxesIn(b, moof.from, moof.to)) {
    if (traf.type !== 'traf') continue;
    const tfhd = child(b, traf, 'tfhd');
    if (!tfhd || b.readUInt32BE(tfhd.from + 4) !== track) continue;
    const flags = b.readUInt32BE(tfhd.from) & 0xffffff;
    let at = tfhd.from + 8 + (flags & 1 ? 8 : 0) + (flags & 2 ? 4 : 0);
    const each = flags & 8 ? b.readUInt32BE(at) : usual;
    for (const trun of boxesIn(b, traf.from, traf.to)) {
      if (trun.type !== 'trun') continue;
      const f = b.readUInt32BE(trun.from) & 0xffffff;
      const count = b.readUInt32BE(trun.from + 4);
      if (!(f & 0x100)) {
        ticks += count * each;
        continue;
      }
      at = trun.from + 8 + (f & 1 ? 4 : 0) + (f & 4 ? 4 : 0);
      const step = 4 + (f & 0x200 ? 4 : 0) + (f & 0x400 ? 4 : 0) + (f & 0x800 ? 4 : 0);
      for (let i = 0; i < count && at + 4 <= trun.to; i++, at += step) ticks += b.readUInt32BE(at);
    }
  }
  return ticks;
}

async function video(file: FileHandle, size: number): Promise<Found> {
  let index: Buffer | null = null;
  const parts: { at: number; size: number }[] = [];
  let at = 0;
  for (let n = 0; at + 8 <= size && n < mostBoxes; n++) {
    const head = await read(file, at, 16);
    if (head.length < 8) break;
    let length = head.readUInt32BE(0);
    if (length === 1 && head.length === 16) length = Number(head.readBigUInt64BE(8));
    else if (length === 0) length = size - at;
    const type = head.toString('latin1', 4, 8);
    // Cut short: the file says there's more than we were given.
    if (length < 8 || at + length > size) throw broken();
    if (type === 'moov') {
      if (length > biggestIndex) throw broken();
      index = await read(file, at, length);
    } else if (type === 'moof' && length < 1024 * 1024) parts.push({ at, size: length });
    at += length;
  }
  if (!index) throw broken();

  const moov: Box = { type: 'moov', from: 8, to: index.length };
  const all = [...boxesIn(index, moov.from, moov.to)];
  const track = all.filter((x) => x.type === 'trak').find((t) => {
    const hdlr = child(index, child(index, t, 'mdia'), 'hdlr');
    return hdlr && index.toString('latin1', hdlr.from + 8, hdlr.from + 12) === 'vide';
  });
  if (!track) throw wrong('That file has no picture in it, only sound.');

  const mdia = child(index, track, 'mdia');
  const stsd = child(index, child(index, child(index, mdia, 'minf'), 'stbl'), 'stsd');
  const codec = stsd ? index.toString('latin1', stsd.from + 12, stsd.from + 16) : '';
  if (codec !== 'avc1' && codec !== 'avc3') throw wrong('Some phones can’t play that kind of video. Save it as an H.264 MP4 and try again.');

  const mdhd = child(index, mdia, 'mdhd');
  if (!mdhd) throw broken();
  const long = index[mdhd.from] === 1;
  const scale = index.readUInt32BE(mdhd.from + (long ? 20 : 12));
  let ticks = long ? Number(index.readBigUInt64BE(mdhd.from + 24)) : index.readUInt32BE(mdhd.from + 16);
  if (!scale) throw broken();
  if (parts.length) {
    const tkhd = child(index, track, 'tkhd')!;
    const id = index.readUInt32BE(tkhd.from + (index[tkhd.from] === 1 ? 20 : 12));
    const mvex = all.find((x) => x.type === 'mvex');
    const trex = mvex && [...boxesIn(index, mvex.from, mvex.to)].find((x) => x.type === 'trex' && index.readUInt32BE(x.from + 4) === id);
    const usual = trex ? index.readUInt32BE(trex.from + 12) : 0;
    let sum = 0;
    for (const p of parts) sum += lengthOfPart(await read(file, p.at, p.size), { type: 'moof', from: 8, to: p.size }, id, usual);
    ticks = Math.max(ticks, sum);
  }
  const seconds = ticks / scale;
  if (!(seconds > 0) || !Number.isFinite(seconds)) throw broken();
  return { video: true, type: 'video/mp4', seconds };
}

const mostDots = 50_000_000;

function sizeOfJpeg(b: Buffer): [number, number] | null {
  let at = 2;
  while (at + 9 < b.length) {
    if (b[at] !== 0xff) return null;
    const mark = b[at + 1]!;
    if (mark === 0xff) {
      at++;
      continue;
    }
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return [b.readUInt16BE(at + 7), b.readUInt16BE(at + 5)];
    at += 2 + b.readUInt16BE(at + 2);
  }
  return null;
}

export async function inspect(path: string): Promise<Found> {
  const file = await open(path, 'r');
  try {
    const { size } = await file.stat();
    const head = await read(file, 0, Math.min(size, 1024 * 1024));
    const png = head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (png || jpeg) {
      const dots = png ? (head.length >= 24 && head.toString('latin1', 12, 16) === 'IHDR' ? [head.readUInt32BE(16), head.readUInt32BE(20)] : null) : sizeOfJpeg(head);
      if (!dots || !dots[0] || !dots[1]) throw broken();
      if (dots[0] * dots[1]! > mostDots) throw wrong('That picture’s too big for a phone to open. Make it smaller and try again.');
      return { video: false, type: png ? 'image/png' : 'image/jpeg', seconds: null };
    }
    if (['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].includes(head.toString('latin1', 4, 8))) return await video(file, size);
    throw wrong('That isn’t really an MP4, MOV, JPG or PNG inside.');
  } catch (e) {
    // Reading past the end of a damaged file.
    if (e instanceof RangeError) throw broken();
    throw e;
  } finally {
    await file.close();
  }
}
