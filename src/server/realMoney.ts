import { claimsFor } from './ai/checking';
import type { Rank } from '@/data/ranks';
import type { Admin, AdCase, AskedQuestion, BookEntry, Client, LiveAd, Move, Payout, Pot, Proposal, Verdict } from '@/features/admin/types';
import * as act from '@/features/business/actions';
import { rewardOf, spentOn, watched } from '@/features/business/money';
import type { Asked, Business, Campaign } from '@/features/business/types';
import { kindWords } from '@/features/business/words';
import { accountName, type Account } from '@/features/wallet/ledger';
import { formatMoney, shortMoney, type Cents } from '@/lib/money';
import { sum } from '@/lib/money';
import { businessById } from './businesses';
import { openBooks, saveBusiness } from './campaigns';
import type { Db } from './db';
import { post } from './ledger';
import { note } from './people';
import { payCompany } from './pay/company';
import { settleOut } from './pay/outgoing';
import { lockProgress } from './progress';
import { Refused } from './refused';

/** Joins what's really in the database to what staff see, and carries their decisions back. */

export const realPerson = 'person:';
export const realBusiness = 'business:';
const withdrawalMark = 'withdrawal:';
const campaignMark = 'campaign:';

/** The accounts a correction may touch. Each one has a page of its own that has to be kept in step with it. */
const canFix = /^(person:[0-9a-f-]{36}:wallet|business:[0-9a-f-]{36}:ready|ours)$/;
const entriesShown = 80;

type Pots = Record<Pot, Cents>;

/** The latest entries, and what was in each pot before the first of them. */
export async function realBooks(db: Db): Promise<{ before: Pots; entries: BookEntry[] }> {
  type M = { party: string; pot: Move['pot']; amount: Cents; key: string; open: boolean };
  const rows = await db.query<{ id: number; at: Date; name: string; why: string; moves: M[] }>(
    `select j.id::int as id, j.at, j.name, j.why, json_agg(json_build_object('party', a.name, 'pot', a.pot, 'amount', m.amount, 'key', a.key, 'open', a.closed_at is null) order by m.amount) as moves
     from (select * from journal order by at desc, id desc limit $1) j join journal_moves m on m.entry = j.id join money_accounts a on a.id = m.account group by j.id, j.at, j.name, j.why order by j.at desc, j.id desc`,
    [entriesShown],
  );
  const entries = rows.map((r): BookEntry => ({
    id: `M-${r.id}`,
    at: r.at.toISOString(),
    name: r.name,
    why: r.why,
    real: true,
    moves: r.moves.map(({ party, pot, amount, key, open }) => ({ party, pot, amount, ...(open && canFix.test(key) && { key }) })),
  }));
  const before: Pots = { unused: 0, campaigns: 0, wallets: 0, ours: 0, sorting: 0 };
  for (const p of await db.query<{ pot: Pot; total: number }>(`select pot, sum(balance)::float8 as total from money_accounts where pot <> 'outside' group by pot`)) before[p.pot] = p.total;
  for (const m of entries.flatMap((e) => e.moves)) if (m.pot !== 'outside') before[m.pot] -= m.amount;
  return { before, entries };
}

export async function realPayouts(db: Db): Promise<Payout[]> {
  type Row = { id: string; user_id: string; name: string; amount: number; kind: Account['kind']; last4: string; asked_at: Date; sending_at: Date | null; sent_at: Date | null; arrived_at: Date | null; returned_at: Date | null; closing: boolean; held: boolean; chased: boolean; paused: boolean; why: string | null; trouble: string | null };
  const rows = await db.query<Row>(
    `select w.id, w.user_id, coalesce(p.name, 'Someone') as name, w.amount::float8 as amount, y.kind, y.last4, w.asked_at, w.sending_at, w.sent_at, w.arrived_at, w.returned_at, w.closing, w.held, w.chased, w.why, w.trouble, (u.payouts_paused or u.id_wanted_at is not null) as paused
     from withdrawals w join payees y on y.id = w.payee join users u on u.id = w.user_id left join profiles p on p.user_id = w.user_id
     order by (w.arrived_at is null and w.returned_at is null) desc, w.asked_at desc limit 100`,
  );
  return rows.map((w) => {
    const common = { id: withdrawalMark + w.id, person: w.name, owner: realPerson + w.user_id, amount: w.amount, to: accountName({ id: '', kind: w.kind, last4: w.last4 }), state: 'ready' as const, note: '' };
    if (w.returned_at) return { ...common, stage: 'back', at: w.returned_at.toISOString(), asked: w.chased, note: w.chased ? `We’ve asked ${w.name} for the right number.` : `${w.trouble ?? w.why ?? 'The bank said no'}`.replace(/\.?$/, '. ') + `${w.name} has the ${shortMoney(w.amount)} again.` };
    if (w.arrived_at) return { ...common, stage: 'arrived', at: w.arrived_at.toISOString() };
    // Once we've asked the company, it's too late to stop it.
    if (w.sent_at ?? w.sending_at) return { ...common, stage: 'moving', at: (w.sent_at ?? w.sending_at)!.toISOString(), note: w.trouble ?? '' };
    const why = w.paused ? 'On hold while we look into the account.' : w.held ? (w.why ? `On hold. ${w.why}.` : `On hold. We’ve told ${w.name} why.`) : w.trouble ? `Waiting. ${w.trouble}.` : w.closing ? 'They’ve closed their account. This is the last of their money.' : 'Ready to go';
    return { ...common, stage: 'waiting', state: w.paused || w.held ? 'held' : 'ready', at: w.asked_at.toISOString(), note: why };
  });
}

/** What the money records know about each person. */
export async function moneyOfPeople(db: Db, users: string[]) {
  const rows = await db.query<{ id: string; rank: Rank | null; wallet: number; earned: number; right: number }>(
    `select u.id, s.rank,
       coalesce((select balance from money_accounts where key = 'person:' || u.id || ':wallet' and closed_at is null), 0)::float8 as wallet,
       coalesce((select sum(amount) from rewards where user_id = u.id and not checking), 0)::float8 as earned,
       coalesce((select round(100 * avg(first_try::int)) from ad_sessions where user_id = u.id and first_try is not null), 0)::int as "right"
     from users u left join standings s on s.user_id = u.id where u.id = any($1::uuid[])`,
    [users],
  );
  return new Map(rows.map(({ id, rank, ...money }) => [id, { ...money, rank: rank ?? ('Explorer' as const) }]));
}

/** How many campaigns each business has running, and what they've spent. */
export async function moneyOfBusinesses(db: Db, businesses: string[]): Promise<Map<string, Pick<Client, 'running' | 'spent'>>> {
  const rows = await db.query<{ business_id: string; data: Campaign }>('select business_id, data from campaigns where business_id = any($1::uuid[])', [businesses]);
  return new Map(
    businesses.map((id) => {
      const mine = rows.filter((r) => r.business_id === id).map((r) => r.data);
      return [id, { running: mine.filter((c) => c.status === 'running').length, spent: sum(mine.map(spentOn)) }];
    }),
  );
}

/** Every ad waiting for a person. The sample morning has one of its own, which gives way once the real one is here. */
export async function adCases(db: Db, samples: AdCase[]): Promise<AdCase[]> {
  const rows = await db.query<{ data: Campaign; business: string; passed: boolean }>('select c.data, b.name as business, b.passed_at is not null as passed from campaigns c join businesses b on b.id = c.business_id where c.to_check order by c.changed_at limit 200');
  const known = await db.query<{ id: string }>('select id from campaigns where id = any($1::text[])', [samples.flatMap((x) => x.campaign ?? [])]);
  const doubtful = await claimsFor(db, rows.map((r) => r.data));
  const mine = rows.map(({ data: c, business, passed }): AdCase => {
    const link = { id: campaignMark + c.id, campaign: c.id, since: c.since, ...(!passed && { blocked: true }) };
    const told = samples.find((x) => x.campaign === c.id);
    if (told) return { ...told, ...link, verdict: undefined };
    const plan = c.waiting ?? c.plan;
    return {
      ...link,
      name: plan.name,
      business,
      what: `${kindWords(plan)}, ${shortMoney(c.budget)}${c.waiting ? ', a change to an ad that’s running' : ''}`,
      pay: rewardOf(plan.pay),
      art: c.art,
      captions: [plan.name, plan.about, 'The end'],
      ...(plan.file?.id && { file: { url: `/api/media/${plan.file.id}`, video: plan.file.video }, said: plan.said ?? [] }),
      claims: [
        ...(doubtful.get(c.id) ?? []).map((d) => ({ name: `“${d.quote}”`, text: `The AI says: ${d.why}`, ok: false })),
        { name: 'What they say about it', text: plan.about, ok: true },
        { name: plan.file?.name ?? 'No file', text: 'Does it match what they told us?', ok: plan.file !== null },
        ...(plan.file?.id && plan.file.video ? [{ name: 'The captions', text: 'Do they match what’s said and shown?', ok: true }] : []),
        { name: 'It’s something we allow', text: 'No gambling, loans or cures', ok: true },
      ],
      questions: plan.questions.map((q) => ({ text: q.text, answer: q.kind === 'fact' ? `Right answer: ${q.answers[q.right] ?? ''}` : q.kind === 'open' ? 'In their own words. A bad review pays the same.' : 'An opinion. Any answer gets paid.' })),
    };
  });
  return [...mine, ...samples.filter((x) => !known.some((k) => k.id === x.campaign))];
}

/** What's on right now, and the questions it asks. Samples with the same name give way. */
export async function realLive(db: Db, samples: { live: LiveAd[]; asked: AskedQuestion[] }): Promise<{ live: LiveAd[]; asked: AskedQuestion[] }> {
  const rows = await db.query<{ data: Campaign; business: string; kept: { asked?: Asked[] } | null }>(
    `select c.data, b.name as business, r.data as kept from campaigns c join businesses b on b.id = c.business_id left join business_records r on r.business_id = b.id
     where c.status = 'running' or c.data->>'halted' = 'true' order by c.changed_at desc, c.id limit 200`,
  );
  const live = rows.map(({ data: c, business }): LiveAd => ({ id: campaignMark + c.id, name: c.plan.name, business, art: c.art, watched: watched(c), real: true, ...(c.halted && { stopped: true }) }));
  const asked = rows.flatMap(({ data: c, kept }) =>
    c.plan.questions.flatMap((q): AskedQuestion[] => {
      const known = kept?.asked?.find((a) => a.campaign === c.id && a.text === q.text);
      return known ? [{ id: `${campaignMark}${c.id}/${q.id}`, text: q.text, ad: c.plan.name, right: known.right, real: true, ...(c.quiet?.includes(q.id) && { paused: true }) }] : [];
    }),
  );
  const mine = new Set(live.map((x) => x.name));
  return { live: [...live, ...samples.live.filter((x) => !mine.has(x.name))], asked: [...asked, ...samples.asked.filter((x) => !mine.has(x.ad))].sort((x, y) => x.right - y.right) };
}

/** Stops an ad, or a question that's costing people money. Anyone halfway through keeps the deal they were shown. */
export async function keepLive(db: Db, was: Admin, next: Admin, now: Date) {
  const change = async (id: string, make: (b: Business, campaign: string) => Business | null) => {
    const campaign = id.slice(campaignMark.length).split('/')[0]!;
    const [c] = await db.query<{ business_id: string }>('select business_id from campaigns where id = $1', [campaign]);
    const business = c && (await businessById(db, c.business_id));
    const books = business && (await openBooks(db, business, now));
    const after = books && make(books, campaign);
    if (!after) throw new Refused(409, 'That ad isn’t running any more.');
    await saveBusiness(db, business.id, books, after, now);
  };
  for (const x of next.live.filter((l) => l.real)) if (!!x.stopped !== !!was.live.find((l) => l.id === x.id)?.stopped) await change(x.id, (b, id) => act.halt(b, id, !!x.stopped));
  for (const q of next.asked.filter((l) => l.real)) if (!!q.paused !== !!was.asked.find((l) => l.id === q.id)?.paused) await change(q.id, (b, id) => act.hushQuestion(b, id, q.id.slice(q.id.indexOf('/') + 1), !!q.paused));
}

export const isRealAd = (id: string) => id.startsWith(campaignMark);

/** Tells the business, and gives back what was set aside if the ad can't run. */
export async function decideAd(db: Db, adId: string, verdict: Verdict, words: string, now: Date) {
  const id = adId.slice(campaignMark.length);
  const [c] = await db.query<{ business_id: string }>('select business_id from campaigns where id = $1', [id]);
  const business = c && (await businessById(db, c.business_id));
  if (!business) throw new Refused(409, 'That ad isn’t waiting any more.');
  const was = await openBooks(db, business, now);
  const next = verdict === 'yes' ? act.approve(was, id, now) : verdict === 'more' ? act.sendBack(was, id, words, now) : act.refuse(was, id, words, now);
  if (!next) throw new Refused(409, 'That ad isn’t waiting any more.');
  await saveBusiness(db, business.id, was, next, now);
}

/** Does for real whatever a change did to someone's payout. */
export async function keepPayouts(db: Db, was: Admin, next: Admin, now: Date) {
  for (const p of next.payouts.filter((x) => x.owner)) {
    const before = was.payouts.find((x) => x.id === p.id)!;
    if (p === before) continue;
    const [id, user] = [p.id.slice(withdrawalMark.length), p.owner!.slice(realPerson.length)];
    if (p.stage === 'moving' && before.stage === 'waiting') {
      const company = payCompany(db, now);
      if (!company) throw new Refused(503, 'Payouts aren’t open yet.');
      await db.query('update withdrawals set sending_at = $2, look_at = $2, ok_at = $2, checked_at = coalesce(checked_at, $2) where id = $1 and sending_at is null and sent_at is null', [id, now]);
      if (company.acted) await settleOut(db, now, company);
    } else if (p.stage === 'waiting' && p.state !== before.state) await db.query('update withdrawals set held = $2, why = null, ok_at = case when $2 then null else $3::timestamptz end where id = $1', [id, p.state === 'held', now]);
    if (p.asked && !before.asked) {
      await db.query('update withdrawals set chased = true where id = $1', [id]);
      await note(db, user, 'We asked for the right account number', now);
    }
  }
}

type Correction = Extract<Proposal, { kind: 'correction' }>;

/** Writes one side of a correction where its own page will find it, after making sure nobody else is changing it. */
async function fixOne(db: Db, p: Correction, key: string, amount: Cents, now: Date) {
  const [kind, id] = key.split(':') as [string, string];
  if (kind === 'person') {
    await lockProgress(db, id);
    await db.query('insert into rewards (id, user_id, amount, at, fix) values ($1, $2, $3, $4, $5)', [`fix-${p.id}:0`, id, amount, now, p.entry]);
  } else if (kind === 'business') {
    await db.query('select 1 from businesses where id = $1 for update', [id]);
    await db.query(`insert into business_entries (id, business_id, at, kind, amount) values ($1, $2, $3, 'fixed', $4)`, [`fix-${p.id}`, id, now, amount]);
  }
}

export async function keepCorrections(db: Db, was: Admin, next: Admin, now: Date) {
  for (const p of next.proposals) {
    if (p.kind !== 'correction' || !p.agreed || !p.from.key || !p.to.key || was.proposals.find((x) => x.id === p.id)?.agreed) continue;
    const sides = [{ ...p.from, amount: -p.amount }, { ...p.to, amount: p.amount }];
    const accounts = await db.query<{ id: number; key: string }>('select id::int as id, key from money_accounts where key = any($1::text[]) and closed_at is null', [sides.map((s) => s.key)]);
    const moves = sides.map((s) => ({ place: s.key === 'ours' ? ({ pot: 'ours', key: 'ours', name: 'Us' } as const) : { account: accounts.find((a) => a.key === s.key)?.id ?? 0 }, amount: s.amount }));
    if (moves.some((m) => 'account' in m.place && !m.place.account) || !sides.every((s) => canFix.test(s.key!))) throw new Refused(409, 'One of those accounts has been closed.');
    for (const s of sides) await fixOne(db, p, s.key!, s.amount, now);
    const entry = next.entries.find((e) => e.real && !was.entries.includes(e))!;
    await post(db, { key: `correction:${p.id}`, at: now, name: `Put ${p.entry} right, ${formatMoney(p.amount)}`, why: entry.why, moves });
  }
}
