import type { ArtName } from '@/components/Art';
import type { FraudCase } from '@/features/admin/types';
import { capital, inWords } from '@/lib/words';
import type { Db } from './db';
import { isDemo } from './demo';
import { pauseAll, startAgain } from './hold';
import { note } from './people';
import { rulesToday } from './records';
import { Refused } from './refused';

/**
 * Finds accounts that look like one person. It can only point. Nothing here stops anyone's money: a person reads the
 * case and decides. How fast someone answers, how they write and what helps them use a screen are never looked at,
 * because those catch people with disabilities and people writing in a second language, not cheats.
 */
type Kind = 'browser' | 'bank' | 'copied' | 'clock' | 'own';
type Found = { key: string; people: string[] };

const lookBack = `interval '90 days'`;
/** A family can share a computer. Four accounts in one browser is worth a look. */
export const mostInOneBrowser = 3;
/** Couples share a bank account. */
export const mostOnOneBank = 2;
/** Two people can say the same thing. Three with the same dozen words rarely do. */
export const copiedWords = 12;
export const mostWithSameWords = 2;
/** Nobody watches ads in twenty different hours of one day. */
export const hoursAwake = 20;

/** People who could be in a case: real accounts that are open. */
const live = `live as (select u.id from users u join profiles p on p.user_id = u.id where u.sample is null and u.closed_at is null and u.forgotten_at is null)`;

const searches: Record<Kind, { sql: string; most?: number }> = {
  browser: { sql: `with ${live} select m.mark as key, array_agg(m.user_id order by m.first_at) as people from device_marks m join live on live.id = m.user_id where m.last_at > $1::timestamptz - ${lookBack} group by m.mark having count(*) > $2`, most: mostInOneBrowser },
  bank: { sql: `with ${live} select y.print as key, array_agg(distinct y.user_id) as people from payees y join live on live.id = y.user_id where y.print is not null and y.gone_at is null and $1::timestamptz is not null group by y.print having count(distinct y.user_id) > $2`, most: mostOnOneBank },
  copied: {
    sql: `with ${live}, said as (select s.user_id, s.ad, btrim(regexp_replace(lower(s.words), '[^[:alnum:]]+', ' ', 'g')) as words from ad_sessions s join live on live.id = s.user_id where s.words is not null and s.started_at > $1::timestamptz - ${lookBack})
      select md5(ad || ':' || words) as key, array_agg(distinct user_id) as people from said where array_length(string_to_array(words, ' '), 1) >= ${copiedWords} group by ad, words having count(distinct user_id) > $2`,
    most: mostWithSameWords,
  },
  clock: { sql: `with ${live} select s.user_id::text as key, array[s.user_id] as people from ad_sessions s join live on live.id = s.user_id where s.done > 0 and s.started_at > $1::timestamptz - interval '24 hours' and s.started_at <= $1 group by s.user_id having count(distinct date_trunc('hour', s.started_at)) >= $2`, most: hoursAwake },
  own: {
    sql: `with ${live} select s.business_id::text as key, array_agg(distinct s.user_id) as people from ad_sessions s join live on live.id = s.user_id
      join device_marks a on a.user_id = s.user_id join device_marks b on b.mark = a.mark join business_members m on m.user_id = b.user_id and m.business_id = s.business_id
      where s.done > 0 and s.started_at > $1::timestamptz - ${lookBack} group by s.business_id`,
  },
};
const kinds = Object.keys(searches) as Kind[];

/** Adds what it finds to the list. Someone new in a case that was already decided opens it again. */
export async function lookForOdd(db: Db, now: Date) {
  await db.tx(async (t) => {
    // Several copies of the app can be running. One of them looking is enough.
    const [mine] = await t.query<{ got: boolean }>('select pg_try_advisory_xact_lock(74207) as got');
    if (!mine!.got || (await rulesToday(t, now)).ai.off.fraud) return;
    for (const kind of kinds) {
      const { sql, most } = searches[kind];
      for (const { key, people } of await t.query<Found>(sql, most === undefined ? [now] : [now, most])) {
        const [known] = await t.query<{ id: string; people: string[] }>('select id, people from fraud_cases where kind = $1 and key = $2 for update', [kind, key]);
        if (!known) await t.query('insert into fraud_cases (id, kind, key, people, found_at, changed_at) values (gen_random_uuid(), $1, $2, $3::uuid[], $4, $4)', [kind, key, people, now]);
        else {
          const more = people.filter((p) => !known.people.includes(p));
          if (more.length) await t.query('update fraud_cases set people = $2::uuid[], verdict = null, changed_at = $3 where id = $1', [known.id, [...known.people, ...more], now]);
        }
      }
    }
  });
}

const kept = globalThis as { fraudRounds?: { last: number; busy: boolean } };

/** Every ten minutes while someone is using the app. On this computer it's sooner, so it can be tried. */
export async function lookRounds(db: Db, now = new Date()) {
  const state = (kept.fraudRounds ??= { last: 0, busy: false });
  if (state.busy || now.getTime() - state.last < (isDemo() ? 15_000 : 600_000)) return;
  state.busy = true;
  try {
    await lookForOdd(db, now).catch(console.error);
  } finally {
    state.busy = false;
    state.last = Date.now();
  }
}

type Words = { tab: string; title: (n: number) => [string, string]; hub: string; art: ArtName; saw: (n: number) => string[]; ignored: string[]; told: string };
const home = 'Sharing the internet at home.';
const speed = 'How fast they answered.';
const reader = 'Using a screen reader.';

const words: Record<Kind, Words> = {
  browser: {
    tab: 'One browser',
    title: (n) => [`${capital(inWords(n))} accounts,`, 'one browser'],
    hub: 'Same browser',
    art: 'device',
    saw: (n) => [`${capital(inWords(n))} accounts signed in from the same browser.`, 'That’s more than most families share.'],
    ignored: [home, speed, reader],
    told: 'Several accounts signed in from the same browser as yours.',
  },
  bank: {
    tab: 'One bank account',
    title: (n) => [`${capital(inWords(n))} people,`, 'one bank account'],
    hub: 'Same bank',
    art: 'bank',
    saw: (n) => [`${capital(inWords(n))} people are paid into the same bank account or card.`],
    ignored: ['Two people sharing an account. Couples do.', home, speed],
    told: 'Several accounts are paid into the same bank account as yours.',
  },
  copied: {
    tab: 'Copied answers',
    title: () => ['Word for word', 'the same'],
    hub: 'Same answer',
    art: 'lens',
    saw: (n) => [`${capital(inWords(n))} people wrote exactly the same answer about one ad.`, `It’s at least ${copiedWords} words long.`],
    ignored: ['Writing in simple English.', 'Using a translator.', 'Short answers.'],
    told: 'An answer you wrote is word for word the same as other people’s.',
  },
  clock: {
    tab: 'Never sleeps',
    title: () => ['Ads all day', 'and all night'],
    hub: 'No breaks',
    art: 'bell',
    saw: () => [`Took part in ads in at least ${hoursAwake} different hours of one day.`],
    ignored: [speed, 'Being up at night.', 'Doing a lot of ads in one go.'],
    told: 'Your account did ads around the clock, which a person can’t.',
  },
  own: {
    tab: 'Their own ads',
    title: () => ['Paid by their', 'own ads'],
    hub: 'Same browser',
    art: 'mega',
    saw: (n) => [`${capital(inWords(n))} ${n === 1 ? 'person was' : 'people were'} paid by a business’s ads.`, 'Someone on that business’s team used the same browser.'],
    ignored: ['Knowing someone who works there.', home],
    told: 'You were paid by ads from a business that uses the same browser as you.',
  },
};

/** How many people fit around the middle. The rest share one last place. */
export const mostShown = 24;

/** Two people can have the same name, and staff need to tell them apart. */
export function named(people: readonly { id: string; name: string }[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const p of people.slice(0, people.length > mostShown ? mostShown - 1 : mostShown)) {
    let name = p.name;
    for (let n = 2; out.has(name); n++) name = `${p.name} ${n}`;
    out.set(name, [p.id]);
  }
  const rest = people.slice(out.size);
  if (rest.length) out.set(`${rest.length} more`, rest.map((p) => p.id));
  return out;
}

type Row = { id: string; kind: Kind; found_at: Date; changed_at: Date; verdict: FraudCase['verdict'] | null; out: string[]; paused: string[]; people: { id: string; name: string; earned: number }[] };

const rowsOf = async (db: Db, now: Date, only?: string) =>
  (
    await db.query<Row>(
      `select c.id, c.kind, c.found_at, c.changed_at, c.verdict, c.out, c.paused,
         (select coalesce(json_agg(json_build_object('id', p.user_id, 'name', p.name, 'earned', coalesce((select sum(amount) from rewards r where r.user_id = p.user_id and not r.checking), 0)) order by array_position(c.people, p.user_id)), '[]')
          from profiles p join users u on u.id = p.user_id where p.user_id = any(c.people) and u.closed_at is null) as people
       from fraud_cases c where ${only ? 'c.id = $2 and $1::timestamptz is not null' : `(c.verdict is null or c.decided_at > $1::timestamptz - interval '14 days')`} order by c.verdict nulls first, c.changed_at desc limit 50`,
      only ? [now, only] : [now],
    )
  ).filter((c) => c.people.length);

const mark = 'case:';

export async function realCases(db: Db, now: Date): Promise<FraudCase[]> {
  return (await rowsOf(db, now)).map((c): FraudCase => {
    const w = words[c.kind];
    const n = c.people.length;
    const names = named(c.people);
    return {
      id: mark + c.id,
      tab: w.tab,
      title: w.title(n),
      hub: w.hub,
      art: w.art,
      since: c.changed_at.toISOString(),
      accounts: [...names.keys()],
      money: c.people.reduce((t, p) => t + Number(p.earned), 0),
      saw: w.saw(n),
      ignored: w.ignored,
      out: [...names].filter(([, ids]) => ids.every((id) => c.out.includes(id))).map(([name]) => name),
      ...(c.verdict && { verdict: c.verdict }),
      real: true,
    };
  });
}

/** Does what staff decided, tells everyone it touches why, and starts payouts again for anyone they've since left out. */
export async function decideCase(db: Db, id: string, verdict: NonNullable<FraudCase['verdict']>, out: readonly string[], by: string, now: Date) {
  const caseId = id.slice(mark.length);
  const [c] = await db.query('select 1 from fraud_cases where id = $1 for update', [caseId]).then((got) => (got.length ? rowsOf(db, now, caseId) : []));
  if (!c) throw new Refused(409, 'That case has gone. Have another look at the list.');
  const names = named(c.people);
  const left = out.flatMap((name) => names.get(name) ?? []);
  const inside = c.people.map((p) => p.id).filter((p) => !left.includes(p));
  const tell = async (users: readonly string[], said: string) => {
    for (const u of users) await note(db, u, said, now);
  };

  const free = await startAgain(db, verdict === 'pause' ? c.paused.filter((p) => !inside.includes(p)) : c.paused);
  await tell(free, 'Payouts started again: a person looked, and it’s fine');
  let paused = verdict === 'pause' ? c.paused.filter((p) => !free.includes(p)) : [];
  if (verdict === 'pause') {
    const stopped = await pauseAll(db, inside, words[c.kind].told, by, now);
    await tell(stopped, `Payouts paused: ${words[c.kind].told}`);
    paused = [...new Set([...paused, ...stopped])];
  } else if (verdict === 'id') {
    await db.query('update users set id_wanted_at = $2 where id = any($1::uuid[])', [inside, now]);
    await db.query('update standings set id_checked = false where user_id = any($1::uuid[])', [inside]);
    await tell(inside, 'We asked for an ID');
  }
  // Nobody has to show an ID for a case that turned out to be nothing.
  if (verdict !== 'id') await db.query('update users set id_wanted_at = null where id = any($1::uuid[])', [verdict === 'fine' ? c.people.map((p) => p.id) : left]);
  await db.query('update fraud_cases set verdict = $2, out = $3::uuid[], paused = $4::uuid[], decided_at = $5 where id = $1', [caseId, verdict, left, paused, now]);
}
