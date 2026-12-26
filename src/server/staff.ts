import type { ArtName } from '@/components/Art';
import { perform } from '@/features/admin/actions';
import { commandFrom } from '@/features/admin/commands';
import { pots, type Admin, type Applicant, type Client, type HeldAnswer, type Line, type Person, type Pot, type Staff, type Topic, type Verdict } from '@/features/admin/types';
import { monthName } from '@/lib/dates';
import type { Address } from './codes';
import { aiUse } from './ai/ask';
import type { Db } from './db';
import { decideAnswer } from './earning';
import { decideCase, realCases } from './fraud';
import { pauseAll, startAgain } from './hold';
import { note } from './people';
import { adCases, decideAd, isRealAd, keepCorrections, keepLive, keepPayouts, moneyOfBusinesses, moneyOfPeople, realBooks, realBusiness, realLive, realPayouts, realPerson } from './realMoney';
import { addLine, digits, ready, rulesToday, type Records } from './records';
import { Refused } from './refused';
import { keepMessages, messagesFor } from './support';
import { moneyReport } from './pay/check';
import { settleActedAll } from './pay/rounds';

export async function staffPhone(db: Db, email: string, now: Date): Promise<string | null> {
  await db.tx((t) => ready(t, now));
  const [s] = await db.query<{ phone: string }>('select phone from staff where email = $1 and left_at is null', [email]);
  return s?.phone ?? null;
}

/** Marks who came in, and gives back their id. */
export async function staffArrives(db: Db, email: string, now: Date): Promise<string> {
  const [s] = await db.query<{ id: string }>('select id from staff where email = $1 and left_at is null', [email]);
  if (!s) throw new Refused(403, 'That didn’t work. Check the email and the code.');
  await writeLine(db, s.id, 'signed in', 'With a code sent to their phone', 'Computer', now);
  return s.id;
}

export async function writeLine(db: Db, who: string, did: string, why: string, about: Topic, now: Date) {
  const [row] = await db.query<{ book: number }>('select book from admin_records');
  await addLine(db, row?.book ?? 1, { id: crypto.randomUUID(), at: now.toISOString(), who, did, why, about });
}

const cover = (value: string, kind: string) => (kind === 'email' ? `${value[0]}•••••@${value.split('@')[1]}` : `••• ${value.slice(-2)}`);

/** Enough for the pilot, which takes up to 500. Past this, People needs to search on the server instead. */
const mostPeople = 1000;

async function realPeople(db: Db, now: Date): Promise<Person[]> {
  const rows = await db.query<{ id: string; name: string; joined_at: Date; payouts_paused: boolean; kind: string; value: string }>(
    `select u.id, p.name, p.joined_at, u.payouts_paused, c.kind, c.value from users u join profiles p on p.user_id = u.id
     join lateral (select kind, value from contacts where user_id = u.id order by confirmed_at limit 1) c on true
     where u.sample is null and u.closed_at is null order by p.joined_at desc limit ${mostPeople}`,
  );
  if (!rows.length) return [];
  const events = await db.query<{ user_id: string; at: Date; said: string }>(
    `select user_id, at, said from (select *, row_number() over (partition by user_id order by at desc, id desc) as n from account_events where user_id = any($1::uuid[])) e where n <= 5 order by at desc`,
    [rows.map((r) => r.id)],
  );
  const money = await moneyOfPeople(db, rows.map((r) => r.id));
  const past = new Map<string, Person['history']>();
  for (const e of events) past.set(e.user_id, [...(past.get(e.user_id) ?? []), { at: e.at.toISOString(), text: e.said }]);
  return rows.map((r) => ({
    id: realPerson + r.id,
    name: r.name,
    email: cover(r.value, r.kind),
    ...money.get(r.id)!,
    joined: monthName(r.joined_at),
    isNew: now.getTime() - r.joined_at.getTime() < 7 * 86_400_000,
    paused: r.payouts_paused,
    history: past.get(r.id) ?? [],
    real: true,
  }));
}

async function realBusinesses(db: Db): Promise<{ applicants: Applicant[]; clients: Client[] }> {
  const rows = await db.query<Record<'id' | 'name' | 'website' | 'address' | 'registration' | 'owner_name' | 'owner_job' | 'owner_email', string> & { joined_at: Date; email_checked: string | null; website_checked: boolean; id_checked: boolean; passed_at: Date | null; stopped: boolean; note: string | null }>(
    `select b.*, (select c.value from business_members o join contacts c on c.user_id = o.user_id where o.business_id = b.id and o.role = 'owner' and c.kind = 'email' and c.confirmed_at is not null limit 1) as email_checked
     from businesses b where joined_at is not null and refused_at is null and sample is null order by joined_at desc limit 200`,
  );
  const money = await moneyOfBusinesses(db, rows.map((r) => r.id));
  return {
    clients: rows.filter((b) => b.passed_at).map((b) => ({ id: realBusiness + b.id, name: b.name, about: b.website, ...money.get(b.id)!, ...(b.stopped && { stopped: true }) })),
    applicants: rows
      .filter((b) => !b.passed_at)
      .map((b) => ({
        id: realBusiness + b.id,
        name: b.name,
        about: b.website || 'No website yet',
        wants: `${b.owner_name}, ${b.owner_job.toLowerCase()}, signed them up. ${b.address}`,
        since: b.joined_at.toISOString(),
        checks: [
          { name: 'Email works', text: b.email_checked ?? 'They haven’t opened the link we sent them yet', ok: b.email_checked !== null },
          { name: 'Owns the website', text: b.website_checked ? 'They answered the email we sent there' : 'They haven’t answered our email yet', ok: b.website_checked },
          { name: 'ID of the person in charge', text: b.id_checked ? 'Sent. Check the name matches.' : b.note ? 'We asked for this again' : 'Not sent yet', ok: b.id_checked },
          { name: 'Registered company', text: b.registration ? `Number ${b.registration}` : 'They say they don’t have a number', ok: true },
        ],
        real: true,
      })),
  };
}

/** Written answers waiting for one of us, longest wait first. */
async function heldAnswers(db: Db): Promise<HeldAnswer[]> {
  const rows = await db.query<{ id: string; person: string; ad: string; business: string | null; answers: HeldAnswer['answers']; reward: number; at: Date }>(
    `select h.id, coalesce(p.name, 'Someone') as person, h.name as ad, b.name as business, h.answers, h.reward::float8 as reward, h.at
     from held_answers h left join profiles p on p.user_id = h.user_id left join businesses b on b.id = h.business_id where h.verdict is null order by h.at, h.line limit 200`,
  );
  return rows.map(({ at, business, ...h }) => ({ ...h, business: business ?? 'a sample business', since: at.toISOString() }));
}

const most = 400;

async function compose(db: Db, now: Date, lock: boolean): Promise<{ admin: Admin; book: number; data: Records }> {
  await ready(db, now);
  await settleActedAll(db, now);
  const [row] = await db.query<{ data: Records; book: number }>(`select data, book from admin_records where id = 1${lock ? ' for update' : ''}`);
  const { data, book } = row!;
  const staff = await db.query<Staff & { art: ArtName }>(`select id, name, email, role, art from staff where left_at is null order by made_at, (role = 'owner') desc, name`);
  const log = await db.query<Omit<Line, 'at'> & { at: Date }>('select id, at, who, did, why, about from activity_log where book = $1 order by at desc, line desc limit $2', [book, most]);
  const people = await realPeople(db, now);
  const { applicants, clients } = await realBusinesses(db);
  const books = await realBooks(db);
  const { use, spent } = await aiUse(db, now);
  const newest = <T extends { at: string }>(list: T[]) => list.sort((x, y) => (x.at < y.at ? 1 : -1));
  return {
    book,
    data,
    admin: {
      ...data,
      opening: Object.fromEntries(pots.map((p) => [p, data.opening[p] + books.before[p]])) as Record<Pot, number>,
      entries: newest([...books.entries, ...data.entries]),
      payouts: [...(await realPayouts(db)), ...data.payouts],
      ads: await adCases(db, data.ads),
      cases: [...(await realCases(db, now)), ...data.cases],
      answers: await heldAnswers(db),
      messages: [...(await messagesFor(db, (await rulesToday(db, now)).terms)), ...data.messages],
      ai: { ...data.ai, spent: data.ai.spent + spent },
      aiUse: use,
      money: await moneyReport(db, now),
      ...(await realLive(db, data)),
      staff,
      log: log.map((l) => ({ ...l, at: l.at.toISOString() })),
      people: [...people, ...data.people],
      applicants: [...applicants, ...data.applicants],
      clients: [...data.clients, ...clients],
    },
  };
}

export const adminRecords = (db: Db, now: Date) => db.tx(async (t) => (await compose(t, now, false)).admin);

/** Saves what a change did to real people and businesses, then puts the rest back where it lives. */
async function keep(db: Db, data: Records, was: Admin, next: Admin, by: string, args: unknown[], now: Date) {
  await keepPayouts(db, was, next, now);
  await keepCorrections(db, was, next, now);
  await keepLive(db, was, next, now);
  await keepMessages(db, was.messages, next.messages, was.staff.find((s) => s.id === by)?.name ?? 'Support', now);
  for (const c of next.cases) if (c.real && c !== was.cases.find((x) => x.id === c.id)) await decideCase(db, c.id, c.verdict!, c.out, by, now);
  // Pausing is the only thing here that changes a real person, and its third argument is the reason.
  const reason = typeof args[2] === 'string' ? args[2].trim() : '';
  for (const p of next.people.filter((x) => x.real)) {
    const before = was.people.find((x) => x.id === p.id)!;
    if (p === before) continue;
    const id = p.id.slice(realPerson.length);
    if (p.paused && !before.paused) await pauseAll(db, [id], reason, by, now);
    if (!p.paused && before.paused) await startAgain(db, [id]);
    for (const h of p.history.filter((x) => !before.history.includes(x))) await note(db, id, h.text, now);
  }
  for (const c of next.clients.filter((x) => x.id.startsWith(realBusiness))) {
    const before = was.clients.find((x) => x.id === c.id);
    if (before && !!before.stopped !== !!c.stopped) await db.query('update businesses set stopped = $2 where id = $1', [c.id.slice(realBusiness.length), !!c.stopped]);
  }
  for (const s of next.staff) {
    const before = was.staff.find((x) => x.id === s.id);
    // Only `addStaff` makes a new one, and its third argument is the phone number.
    if (!before) await db.query('insert into staff (id, name, email, phone, role, art, made_at) values ($1, $2, $3, $4, $5, $6, $7)', [s.id, s.name, s.email, digits(String(args[2])), s.role, s.art, now]);
    else if (before.role !== s.role) await db.query('update staff set role = $2 where id = $1', [s.id, s.role]);
  }
  for (const s of was.staff.filter((x) => !next.staff.some((y) => y.id === x.id))) {
    await db.query('update staff set left_at = $2 where id = $1', [s.id, now]);
    await db.query('delete from staff_sessions where staff_id = $1', [s.id]);
  }
  const { staff: _staff, log: _log, answers: _answers, aiUse: _aiUse, money: _money, ...records } = next;
  const kept: Records = {
    ...records,
    // What's been spent is added up fresh each time, so only the sample's own number is kept.
    ai: { ...next.ai, spent: data.ai.spent },
    opening: data.opening,
    entries: next.entries.filter((e) => !e.real),
    payouts: next.payouts.filter((p) => !p.owner),
    ads: data.ads.map((x) => next.ads.find((y) => y.id === x.id) ?? x),
    live: data.live.map((x) => next.live.find((y) => y.id === x.id) ?? x),
    asked: data.asked.map((x) => next.asked.find((y) => y.id === x.id) ?? x),
    messages: next.messages.filter((m) => !m.real),
    cases: next.cases.filter((c) => !c.real),
    people: next.people.filter((p) => !p.real), applicants: next.applicants.filter((b) => !b.real), clients: next.clients.filter((c) => !c.id.startsWith(realBusiness)),
  };
  await db.query('update admin_records set data = $1::jsonb, changed_at = $2 where id = 1', [JSON.stringify(kept), now]);
}

async function decide(db: Db, id: string, verdict: unknown, words: string, now: Date) {
  const set = { yes: 'passed_at = $2, note = null', more: 'id_checked = false, note = $3', no: 'refused_at = $2, note = $3' }[verdict as 'yes' | 'more' | 'no'];
  await db.query(`update businesses set ${set} where id = $1${verdict === 'yes' ? '' : ' and $2::timestamptz is not null'}`, verdict === 'yes' ? [id, now] : [id, now, words]);
}

export type Did = { result: 'done' | 'role' | 'rule'; records: Admin; /** What they asked to see, sent only to them. */ shown?: { id: string; text: string } };

/** Does one thing for one member of staff. It checks their job, writes the log line and saves, all together or not at all. */
export function doCommand(db: Db, staffId: string, name: unknown, args: unknown, now: Date): Promise<Did> {
  const change = commandFrom(name, args);
  if (!change) throw new Refused(400, 'We don’t know how to do that.');
  const given = args as unknown[];
  return db.tx(async (t) => {
    const { admin, book, data } = await compose(t, now, true);
    const out = perform(admin, staffId, change, now);
    if ('stopped' in out) return { result: out.stopped, records: admin };
    await addLine(t, book, out.next.log[0]!);
    const target = String(given[0]);
    if (name === 'judgeBusiness' && target.startsWith(realBusiness)) await decide(t, target.slice(realBusiness.length), given[1], String(given[2] ?? '').trim(), now);
    if (name === 'judgeAd' && isRealAd(target)) await decideAd(t, target, given[1] as Verdict, String(given[2] ?? '').trim(), now);
    if (name === 'judgeAnswer' && !(await decideAnswer(t, target, given[1] as 'yes' | 'no', { who: staffId, why: String(given[2] ?? '').trim() }, now))) throw new Refused(409, 'Someone has already answered that one.');
    await keep(t, data, admin, out.next, staffId, given, now);
    const done: Did = { result: 'done', records: (await compose(t, now, false)).admin };
    if (name === 'lookedAtEmail' && target.startsWith(realPerson)) {
      const [c] = await t.query<Address>('select kind, value from contacts where user_id = $1 order by confirmed_at limit 1', [target.slice(realPerson.length)]);
      if (c) done.shown = { id: target, text: c.kind === 'phone' ? `+${c.value}` : c.value };
    }
    return done;
  });
}
