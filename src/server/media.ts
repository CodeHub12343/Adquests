import { fileProblem, fits, isVideo } from '@/features/business/plan';
import { mayDo } from '@/features/business/team';
import type { AdFile } from '@/features/business/types';
import { businessOf } from './businesses';
import type { Db } from './db';
import { inspect } from './inspect';
import { canStore, everyFile, forget, pathOf, writePiece } from './mediaFiles';
import { isId, Refused, text, type Body } from './refused';

export const pieceSize = 4 * 1024 * 1024;
const day = 86_400_000;
/** Enough for a busy team, and few enough that nobody can fill our disk. */
const mostADay = 40;
const mostKept = 5 * 1024 * 1024 * 1024;

type Row = { id: string; business_id: string; name: string; video: boolean; size: number; got: number; type: string | null; seconds: number | null; ready_at: Date | null };
const columns = 'id, business_id, name, video, size::float8 as size, got::float8 as got, type, seconds, ready_at';

async function maker(db: Db, userId: string) {
  const b = await businessOf(db, userId);
  if (!b?.joined) throw new Refused(403, 'Finish setting up your business first.');
  if (!mayDo(b.role, 'make')) throw new Refused(403, `Your job here doesn’t include that. Ask ${b.owner.name || 'the owner'}.`, 'role');
  if (b.checks.refused) throw new Refused(409, 'We’ve stopped this business from running ads. Write to us if that’s wrong.');
  return b;
}

/** Files nobody uses: half-finished uploads, and ones that were swapped for another. */
const unused = `select m.id from media m where m.made_at < $1
  and not exists (select 1 from campaigns c where c.business_id = m.business_id and strpos(c.data::text, m.id::text) > 0)
  and not exists (select 1 from ad_sessions s where s.ended_at is null and s.offer->>'media' = m.id::text)`;

export async function tidyMedia(db: Db, now: Date) {
  const gone = await db.query<{ id: string }>(`delete from media where id in (${unused} limit 100) returning id`, [new Date(now.getTime() - day)]);
  for (const { id } of gone) await forget(id);
}

/** Takes away files whose row has gone, such as when a sample business starts again. */
export async function sweepMedia(db: Db) {
  const files = (await everyFile()).filter(isId);
  if (!files.length) return;
  const known = new Set((await db.query<{ id: string }>('select id from media where id = any($1::uuid[])', [files])).map((m) => m.id));
  for (const id of files) if (!known.has(id)) await forget(id);
}

export async function startUpload(db: Db, userId: string, body: Body, now: Date): Promise<{ id: string; piece: number }> {
  canStore();
  const b = await maker(db, userId);
  const name = text(body.name, 200, undefined, 1);
  const size = body.size as number;
  if (!Number.isSafeInteger(size) || size < 1) throw new Refused(400, 'That file’s empty.', 'file');
  const problem = fileProblem({ name, size });
  if (problem) throw new Refused(400, problem, 'file');
  await tidyMedia(db, now);
  await db.query('select 1 from businesses where id = $1 for update', [b.id]);
  const [used] = await db.query<{ today: number; kept: number }>('select count(*) filter (where made_at > $2)::int as today, coalesce(sum(size), 0)::float8 as kept from media where business_id = $1', [b.id, new Date(now.getTime() - day)]);
  if (used!.today >= mostADay) throw new Refused(429, 'That’s a lot of files for one day. Try again tomorrow.');
  if (used!.kept + size > mostKept) throw new Refused(409, 'You’ve used all your space. Delete a draft you don’t need and try again tomorrow.');
  const [made] = await db.query<{ id: string }>('insert into media (business_id, name, video, size, made_at) values ($1, $2, $3, $4, $5) returning id', [b.id, name, isVideo(name), size, now]);
  return { id: made!.id, piece: pieceSize };
}

export type Taken = { got: number; file?: AdFile };

const asFile = (m: Row): AdFile => ({ id: m.id, name: m.name, video: m.video, ...(m.seconds !== null && { seconds: m.seconds }) });

/** Takes the next piece. The last one makes us look inside, and a file we can't use is thrown away there and then. */
export async function takePiece(db: Db, userId: string, id: unknown, from: number, bytes: Uint8Array, now: Date): Promise<Taken> {
  const b = await maker(db, userId);
  const gone = () => new Refused(404, 'That upload has ended. Start it again.', 'gone');
  if (!isId(id)) throw gone();
  const out = await db.tx(async (t): Promise<Taken | { bad: Refused }> => {
    const [m] = await t.query<Row>(`select ${columns} from media where id = $1 and business_id = $2 for update`, [id, b.id]);
    if (!m) throw gone();
    if (m.ready_at) return { got: m.got, file: asFile(m) };
    if (!Number.isSafeInteger(from) || from < 0 || !bytes.length || bytes.length > pieceSize) throw new Refused(400, 'We couldn’t read that.');
    // A piece we already have, sent again because the answer got lost.
    if (from + bytes.length <= m.got) return { got: m.got };
    if (from !== m.got || from + bytes.length > m.size) throw new Refused(409, 'That piece came out of order.', 'order');
    await writePiece(id, from, bytes);
    const got = from + bytes.length;
    await t.query('update media set got = $2 where id = $1', [id, got]);
    if (got < m.size) return { got };
    try {
      const found = await inspect(pathOf(id));
      if (found.video !== m.video) throw new Refused(400, 'That file isn’t what its name says it is.', 'file');
      if (found.seconds !== null && !fits(found.seconds)) throw new Refused(400, `That video’s ${Math.round(found.seconds)} seconds long. ${found.seconds < 3 ? 'The least is 5' : 'The most is 60'}.`, 'file');
      await t.query('update media set type = $2, seconds = $3, ready_at = $4 where id = $1', [id, found.type, found.seconds, now]);
      return { got, file: asFile({ ...m, seconds: found.seconds }) };
    } catch (e) {
      if (!(e instanceof Refused)) throw e;
      await t.query('delete from media where id = $1', [id]);
      return { bad: e };
    }
  });
  if ('bad' in out) {
    await forget(id);
    throw out.bad;
  }
  return out;
}

/** Swaps what the page said about a file for what we know about it. A file that isn't theirs, or isn't finished, is refused. */
export async function knownFile(db: Db, business: string, file: AdFile): Promise<AdFile> {
  const [m] = await db.query<Row>(`select ${columns} from media where id = $1 and business_id = $2 and ready_at is not null`, [file.id, business]);
  if (!m) throw new Refused(409, 'That file isn’t here any more. Add it again.', 'rule');
  return asFile(m);
}

export type Playable = { id: string; type: string; size: number };

/**
 * Who may open a file: the team it belongs to, our staff, someone who's in the middle of the ad, and anyone signed in
 * while a campaign that's running uses it. Everyone else hears that it isn't there.
 */
export async function maySee(db: Db, id: string, who: { user?: string; staff?: string }): Promise<Playable | null> {
  if (!isId(id) || (!who.user && !who.staff)) return null;
  const [m] = await db.query<Playable>(
    `select m.id, m.type, m.size::float8 as size from media m where m.id = $1 and m.ready_at is not null and ($2 or exists (
       select 1 from business_members t where t.business_id = m.business_id and t.user_id = $3 and t.joined_at is not null
     ) or exists (
       select 1 from ad_sessions s where s.user_id = $3 and s.ended_at is null and s.offer->>'media' = m.id::text
     ) or ($3::uuid is not null and exists (
       select 1 from campaigns c where c.business_id = m.business_id and c.status = 'running' and c.data->'plan'->'file'->>'id' = m.id::text
     )))`,
    [id, !!who.staff, who.user ?? null],
  );
  return m ?? null;
}

/** Reads "bytes=0-" and its friends. Null when there isn't one we can use, and "bad" when it asks for something past the end. */
export function rangeOf(header: string | null, size: number): { start: number; end: number } | 'bad' | null {
  const found = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!found || (!found[1] && !found[2])) return null;
  const [start, end] = found[1] ? [Number(found[1]), found[2] ? Math.min(Number(found[2]), size - 1) : size - 1] : [Math.max(0, size - Number(found[2])), size - 1];
  return start > end || start >= size ? 'bad' : { start, end };
}
