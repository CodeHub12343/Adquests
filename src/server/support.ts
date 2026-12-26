import type { Rank } from '@/data/ranks';
import { draftReply } from '@/features/admin/drafts';
import type { Message as StaffMessage } from '@/features/admin/types';
import type { Terms } from '@/features/pricing/terms';
import { holdMark, longestMessage, reportTitle, titleFor, type Thread } from '@/features/support/threads';
import { monthName } from '@/lib/dates';
import { notes } from './ai/notes';
import type { Db } from './db';
import { isId, Refused, text, type Body } from './refused';

const mostAnHour = 20;
const shown = 50;
const badReference = () => new Refused(400, 'We couldn’t read that.');

type Row = { id: string; title: string; about: string | null; unread: boolean; messages: { staff: string | null; text: string; at: string }[] };

export async function threadsOf(db: Db, userId: string): Promise<Thread[]> {
  const rows = await db.query<Row>(
    `select t.id, t.title, t.about, t.unread, json_agg(json_build_object('staff', m.staff, 'text', m.text, 'at', m.at) order by m.id) as messages
     from support_threads t join support_messages m on m.thread = t.id where t.user_id = $1 group by t.id order by max(m.id) desc limit $2`,
    [userId, shown],
  );
  return rows.map(({ about, messages, ...t }) => ({ ...t, ...(about && { about }), messages: messages.map(({ staff, at, text: said }) => ({ from: staff === null ? ('you' as const) : ('support' as const), ...(staff && { name: staff }), text: said, at: new Date(at).toISOString() })) }));
}

/** A new message, more on an old one, or something they'd like a person to look at. */
export async function writeToUs(db: Db, userId: string, body: Body, now: Date) {
  const words = text(body.text, longestMessage, undefined, 1);
  // One person's messages are counted one at a time.
  await db.query('select 1 from users where id = $1 for update', [userId]);
  const [sent] = await db.query<{ n: number }>(`select count(*)::int as n from support_messages m join support_threads t on t.id = m.thread where t.user_id = $1 and m.staff is null and m.at > $2::timestamptz - interval '1 hour'`, [userId, now]);
  if (sent!.n >= mostAnHour) throw new Refused(429, 'That’s a lot of messages. We have them all, so give us an hour.');
  const add = (thread: string) => db.query('insert into support_messages (thread, text, at) values ($1, $2, $3)', [thread, words, now]);

  if (body.thread !== undefined) {
    if (!isId(body.thread)) throw badReference();
    const [mine] = await db.query<{ id: string }>('update support_threads set unread = false where id = $1 and user_id = $2 returning id', [body.thread, userId]);
    if (!mine) throw new Refused(404, 'We can’t find that conversation.');
    await add(mine.id);
    return;
  }
  const about = body.about === undefined ? null : text(body.about, 20);
  if (about !== null && !/^(score|(?:pause|id)-\d{8}|PMN-W?-?[A-Z0-9]{5})$/.test(about)) throw badReference();
  const [made] = await db.query<{ id: string }>('insert into support_threads (user_id, title, about, made_at) values ($1, $2, $3, $4) on conflict (user_id, about) where about is not null do nothing returning id', [userId, about ? reportTitle(about) : titleFor(words), about, now]);
  if (made) await add(made.id);
}

export async function markRead(db: Db, userId: string, body: Body) {
  if (!isId(body.thread)) throw badReference();
  await db.query('update support_threads set unread = false where id = $1 and user_id = $2', [body.thread, userId]);
}

const mark = 'thread:';
export const isThread = (id: string) => id.startsWith(mark);

export type Waiting = { id: string; name: string; rank: Rank; title: string; about: string | null; given: string | null; since: Date; joined: Date | null; last: number; /** Who paused their payouts, if someone has. */ stopped: string | null; said: string[]; before: string[] };

/** Conversations where they wrote last, so it's our turn. */
export async function waitingThreads(db: Db, most = 100): Promise<Waiting[]> {
  type M = { staff: string | null; text: string };
  const rows = await db.query<Omit<Waiting, 'said' | 'before'> & { all: M[] }>(
    `select t.id, coalesce(p.name, 'Someone new') as name, coalesce(s.rank, 'Explorer') as rank, t.title, t.about, t.given, p.joined_at as joined, (select st.name from users u join staff st on st.id = u.paused_by where u.id = t.user_id) as stopped, l.at as since, l.id::int as last,
       (select json_agg(json_build_object('staff', staff, 'text', text) order by id) from support_messages where thread = t.id) as "all"
     from support_threads t join lateral (select id, at, staff from support_messages where thread = t.id order by id desc limit 1) l on l.staff is null
     left join profiles p on p.user_id = t.user_id left join standings s on s.user_id = t.user_id order by l.id limit $1`,
    [most],
  );
  return rows.map(({ all, ...r }) => {
    const answered = all.findLastIndex((m) => m.staff !== null);
    return { ...r, said: all.slice(answered + 1).map((m) => m.text), before: all.slice(0, answered + 1).map((m) => m.text) };
  });
}

export const draftKey = (thread: string) => `reply:${thread}`;
export type Draft = { draft: string; short: string };

/** For the admin center. The AI's draft when there is one, or a first try from our own help answers. */
export async function messagesFor(db: Db, terms: Terms): Promise<StaffMessage[]> {
  const list = await waitingThreads(db);
  const drafts = await notes<Draft>(db, list.map((t) => draftKey(t.id)));
  return list.map((t) => {
    const first = t.name.split(' ')[0]!;
    const known = drafts.get(draftKey(t.id));
    const ready = known?.basis === String(t.last) ? { draft: `Hi ${first}. ${known.data.draft}`, short: known.data.short } : draftReply(first, t.said.at(-1)!, t.rank, terms);
    return {
      id: mark + t.id,
      from: t.name,
      who: `${t.rank}${t.joined ? `, joined in ${monthName(t.joined)}` : ''}`,
      title: t.title,
      text: t.said,
      since: t.since.toISOString(),
      ...ready,
      note: t.about && holdMark.test(t.about) ? `They want someone else to look at their paused payouts.${t.stopped ? ` ${t.stopped} paused them, so another person should answer.` : ''} You can start them again in People.` : t.about === 'score' ? 'They asked for a person to check their score. Your answer goes to Help in their app.' : t.about ? `They reported ${t.about}. Your answer goes to Help in their app.` : 'Your answer goes to Help in their app.',
      real: true,
      ...(t.given && { given: t.given }),
    };
  });
}

/** Sends one of our staff's answers back to the person, or hands the conversation to someone else. */
export async function keepMessages(db: Db, was: readonly StaffMessage[], next: readonly StaffMessage[], by: string, now: Date) {
  for (const m of next.filter((x) => x.real)) {
    const before = was.find((x) => x.id === m.id)!;
    const id = m.id.slice(mark.length);
    if (m.given !== before.given) await db.query('update support_threads set given = $2 where id = $1', [id, m.given ?? null]);
    if (!m.reply || before.reply) continue;
    await db.query('insert into support_messages (thread, staff, text, at) values ($1, $2, $3, $4)', [id, by, m.reply, now]);
    await db.query('update support_threads set unread = true, given = null where id = $1', [id]);
  }
}
