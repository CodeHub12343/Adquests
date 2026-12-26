import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from './db';
import { knownFile, maySee, pieceSize, rangeOf, startUpload, sweepMedia, takePiece, tidyMedia } from './media';
import { pathOf } from './mediaFiles';
import { days, refusal, testDb } from './testing';

let db: Db;
const now = new Date('2026-12-24T12:00:00Z');
const place = mkdtempSync(path.join(tmpdir(), 'paymenow-media-'));
beforeAll(async () => void (db = await testDb()), 60_000);
beforeEach(() => void vi.stubEnv('MEDIA_FOLDER', place));
afterAll(async () => {
  await db.close();
  rmSync(place, { recursive: true, force: true });
});

const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const box = (type: string, ...parts: Buffer[]) => {
  const inside = Buffer.concat(parts);
  return Buffer.concat([u32(inside.length + 8), Buffer.from(type, 'latin1'), inside]);
};
const mdhd = (seconds: number) => box('mdhd', Buffer.alloc(12), u32(1000), u32(seconds * 1000), Buffer.alloc(4));
const hdlr = (kind: string) => box('hdlr', Buffer.alloc(8), Buffer.from(kind), Buffer.alloc(13));
const stsd = (codec: string) => box('stbl', box('stsd', Buffer.alloc(4), u32(1), box(codec, Buffer.alloc(78))));
const tkhd = (id: number) => box('tkhd', Buffer.alloc(12), u32(id), Buffer.alloc(68));
const film = ({ seconds = 20, codec = 'avc1', kind = 'vide', fill = 200 } = {}) =>
  Buffer.concat([box('ftyp', Buffer.from('isom'), u32(0)), box('moov', box('trak', tkhd(1), box('mdia', mdhd(seconds), hdlr(kind), box('minf', stsd(codec))))), box('mdat', Buffer.alloc(fill))]);
/** Written in parts, with no length in the index, the way browsers record. */
const inParts = (count: number) => {
  const part = box('moof', box('traf', box('tfhd', u32(8), u32(1), u32(500)), box('trun', u32(0), u32(10))));
  return Buffer.concat([box('ftyp', Buffer.from('isom'), u32(0)), box('moov', box('trak', tkhd(1), box('mdia', mdhd(0), hdlr('vide'), box('minf', stsd('avc1')))), box('mvex')), ...Array.from({ length: count }, () => Buffer.concat([part, box('mdat', Buffer.alloc(10))]))]);
};
const png = (w: number, h: number) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), u32(13), Buffer.from('IHDR'), u32(w), u32(h), Buffer.alloc(9)]);

let made = 0;
async function shop(role = 'owner') {
  const [user, email] = [crypto.randomUUID(), `film${made++}@shop.example`];
  await db.query('insert into users (id) values ($1)', [user]);
  const [b] = await db.query<{ id: string }>(`insert into businesses (name, owner_name, owner_email, joined_at) values ('Kettle', 'Clara', $1, now()) returning id`, [email]);
  await db.query(`insert into business_members (business_id, user_id, name, email, role, joined_at) values ($1, $2, 'Clara', $3, $4, now())`, [b!.id, user, email, role]);
  return { user, id: b!.id };
}
const begin = (user: string, name: string, size: number, at = now) => db.tx((t) => startUpload(t, user, { name, size }, at));
async function send(user: string, name: string, bytes: Buffer) {
  const { id } = await begin(user, name, bytes.length);
  return { id, out: await takePiece(db, user, id, 0, bytes, now) };
}

describe('uploading', () => {
  it('measures a video itself', async () => {
    const { user, id: shopId } = await shop();
    const { id, out } = await send(user, 'ad.mp4', film());
    expect(out.file).toEqual({ id, name: 'ad.mp4', video: true, seconds: 20 });
    // Whatever the page says about it later, this is what we go by.
    expect(await knownFile(db, shopId, { id, name: 'other.mp4', video: false, seconds: 5 })).toEqual(out.file);
    expect(await refusal(knownFile(db, (await shop()).id, { id, name: 'ad.mp4', video: true }))).toMatch('isn’t here');
    expect((await send(user, 'recorded.mp4', inParts(4))).out.file!.seconds).toBe(20);
    expect((await send(user, 'box.png', png(800, 600))).out.file).toMatchObject({ video: false });
  });

  it('takes a file in pieces, and doesn’t mind one sent twice', async () => {
    const { user } = await shop();
    const bytes = film({ fill: 9000 });
    const { id } = await begin(user, 'ad.mp4', bytes.length);
    const piece = (from: number, to: number) => takePiece(db, user, id, from, bytes.subarray(from, to), now);
    expect(await piece(0, 4000)).toEqual({ got: 4000 });
    expect(await piece(0, 4000)).toEqual({ got: 4000 });
    expect(await refusal(piece(5000, 6000))).toMatch('out of order');
    expect((await piece(4000, bytes.length)).file).toBeTruthy();
    expect((await piece(4000, bytes.length)).file).toBeTruthy();
    expect(await refusal(takePiece(db, (await shop()).user, id, 0, bytes, now))).toMatch('has ended');
  });

  it('refuses anything that isn’t really an ad, and keeps none of it', async () => {
    const { user } = await shop();
    const no = async (name: string, bytes: Buffer) => {
      const { id } = await begin(user, name, bytes.length);
      const said = await refusal(takePiece(db, user, id, 0, bytes, now));
      expect(existsSync(pathOf(id))).toBe(false);
      return said;
    };
    expect(await no('ad.mp4', Buffer.from('<html><script>alert(1)</script></html>'))).toMatch('isn’t really');
    expect(await no('ad.mp4', film({ codec: 'hvc1' }))).toMatch('H.264');
    expect(await no('ad.mp4', film({ kind: 'soun' }))).toMatch('no picture');
    expect(await no('ad.mp4', film({ seconds: 95 }))).toMatch('95 seconds');
    expect(await no('ad.mp4', film({ seconds: 1 }))).toMatch('least is 5');
    expect(await no('ad.mp4', film().subarray(0, 220))).toMatch('couldn’t open');
    expect(await no('ad.mp4', png(10, 10))).toMatch('isn’t what its name says');
    expect(await no('ad.png', png(20_000, 20_000))).toMatch('too big');
    expect(await refusal(begin(user, 'ad.exe', 10))).toMatch('won’t work');
    expect(await refusal(begin(user, 'ad.mp4', 300 * 1024 * 1024))).toMatch('too big');
    expect(await refusal(begin(user, 'ad.mp4', -5))).toMatch('empty');
    const { id } = await begin(user, 'ad.mp4', 10);
    expect(await refusal(takePiece(db, user, id, 0, Buffer.alloc(11), now))).toMatch('out of order');
    expect(await refusal(takePiece(db, user, id, 0, Buffer.alloc(pieceSize + 1), now))).toMatch('couldn’t read');
    expect(await refusal(takePiece(db, user, '../../x', 0, Buffer.alloc(5), now))).toMatch('has ended');
  });

  it('is only for people whose job is making ads, and has a daily limit', async () => {
    expect(await refusal(begin((await shop('reports')).user, 'ad.mp4', 10))).toMatch('job here');
    expect(await refusal(begin(crypto.randomUUID(), 'ad.mp4', 10))).toMatch('setting up');
    const { user } = await shop();
    for (let i = 0; i < 40; i++) await begin(user, 'ad.mp4', 10);
    expect(await refusal(begin(user, 'ad.mp4', 10))).toMatch('Try again tomorrow');
  });

  it('won’t take uploads on a hosted copy with nowhere lasting to put them', async () => {
    vi.stubEnv('MEDIA_FOLDER', '');
    vi.stubEnv('DATABASE_URL', 'postgres://example');
    expect(await refusal(startUpload(db, (await shop()).user, { name: 'ad.mp4', size: 10 }, now))).toMatch('can’t take uploads yet');
    vi.unstubAllEnvs();
  });
});

describe('who may see a file', () => {
  it('is the team, our staff, and people while it’s running', async () => {
    const { user, id: business } = await shop();
    const { id } = await send(user, 'ad.mp4', film());
    const anyone = crypto.randomUUID();
    expect(await maySee(db, id, {})).toBeNull();
    expect(await maySee(db, id, { user: anyone })).toBeNull();
    expect(await maySee(db, id, { user })).toMatchObject({ type: 'video/mp4' });
    expect(await maySee(db, id, { staff: 'ella' })).toBeTruthy();
    const campaign = async (status: string) => db.query(`insert into campaigns (id, business_id, status, to_check, data, changed_at) values ('film-one', $1, $2, false, $3::jsonb, now()) on conflict (id) do update set status = excluded.status`, [business, status, JSON.stringify({ plan: { file: { id } } })]);
    await campaign('checking');
    expect(await maySee(db, id, { user: anyone })).toBeNull();
    await campaign('running');
    expect(await maySee(db, id, { user: anyone })).toBeTruthy();
    expect(await maySee(db, id, {})).toBeNull();
    await db.query('delete from campaigns');
  });

  it('throws away files nobody uses', async () => {
    const { user, id: business } = await shop();
    const [kept, left] = [(await send(user, 'a.mp4', film())).id, (await send(user, 'b.mp4', film())).id];
    await db.query(`insert into campaigns (id, business_id, status, to_check, data, changed_at) values ('film-two', $1, 'draft', false, $2::jsonb, now())`, [business, JSON.stringify({ plan: { file: { id: kept } } })]);
    await tidyMedia(db, now);
    expect(existsSync(pathOf(left))).toBe(true);
    await tidyMedia(db, days(now, 2));
    expect([existsSync(pathOf(kept)), existsSync(pathOf(left))]).toEqual([true, false]);
    await db.query('delete from campaigns');
    await db.query('delete from media where id = $1', [kept]);
    await sweepMedia(db);
    expect(existsSync(pathOf(kept))).toBe(false);
  });

  it('reads the part of a file a player asks for', () => {
    expect(rangeOf(null, 100)).toBeNull();
    expect(rangeOf('bytes=0-', 100)).toEqual({ start: 0, end: 99 });
    expect(rangeOf('bytes=10-19', 100)).toEqual({ start: 10, end: 19 });
    expect(rangeOf('bytes=-5', 100)).toEqual({ start: 95, end: 99 });
    expect(rangeOf('bytes=90-900', 100)).toEqual({ start: 90, end: 99 });
    expect(rangeOf('bytes=100-', 100)).toBe('bad');
    expect(rangeOf('bytes=a-b', 100)).toBeNull();
  });
});
