import { jobs } from '@/features/admin/jobs';
import type { AiUse, JobId } from '@/features/admin/types';
import type { Cents } from '@/lib/money';
import type { Db } from '../db';
import { rulesToday } from '../records';
import { company, type Ask, type Micros } from './company';

/** Why there's no answer. Everyone who asks has a plan for this, so the app carries on without the AI. */
export type NoAnswer = 'none' | 'off' | 'cap' | 'often' | 'failed';
export type Got<T> = { ok: true; data: T } | { ok: false; why: NoAnswer };

/** The most each person or business can have us ask, so nobody can run up the bill. */
const limits: Record<JobId, { hour: number; day: number }> = {
  matching: { hour: 30, day: 60 },
  writing: { hour: 20, day: 60 },
  marking: { hour: 40, day: 120 },
  talking: { hour: 40, day: 120 },
  // Neither of these asks anything. Interests are guessed from what matching already worked out.
  interests: { hour: 0, day: 0 },
  fraud: { hour: 0, day: 0 },
  summing: { hour: 12, day: 40 },
  checking: { hour: 30, day: 60 },
  helping: { hour: 10, day: 25 },
};

const perCent = 10_000;
export const toCents = (m: Micros): Cents => Math.ceil(m / perCent);
/** Months follow London time without the summer hour, wherever the server is. */
const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

async function spentSince(db: Db, from: Date): Promise<Micros> {
  const [row] = await db.query<{ cost: string }>('select coalesce(sum(cost), 0)::text as cost from ai_calls where at >= $1', [from]);
  return Number(row!.cost);
}

/** Writes down the most it could cost before asking. Two at once are taken one at a time, so together they can't go over. */
function setAside(db: Db, id: string, job: JobId, who: string, model: string, worst: Micros, now: Date): Promise<NoAnswer | null> {
  return db.tx(async (t) => {
    await t.query('select pg_advisory_xact_lock(74203)');
    const { ai } = await rulesToday(t, now);
    if (ai.off[job]) return 'off';
    if (ai.spent * perCent + (await spentSince(t, monthStart(now))) + worst > ai.cap * perCent) return 'cap';
    const [asked] = await t.query<{ hour: number; day: number }>(`select count(*) filter (where at > $3::timestamptz - interval '1 hour')::int as hour, count(*)::int as day from ai_calls where who = $1 and job = $2 and at > $3::timestamptz - interval '1 day'`, [who, job, now]);
    if (asked!.hour >= limits[job].hour || asked!.day >= limits[job].day) return 'often';
    await t.query('insert into ai_calls (id, job, who, at, cost, model) values ($1, $2, $3, $4, $5, $6)', [id, job, who, now, worst, model]);
    return null;
  });
}

type Job<T> = Ask & {
  job: JobId;
  /** Whose limit it counts towards, like "person:…". It's never sent to the company. */
  who: string;
  now: Date;
  /** Checks the answer from top to bottom and keeps what's usable. Null means none of it was. */
  read: (data: unknown) => T | null;
  sure?: (answer: T) => number;
};

/**
 * The only way anything asks the AI. It never runs inside a database transaction, because an answer can take seconds.
 * Nothing it says can move money by itself: each job decides what an answer may lead to.
 */
export async function askAi<T>(db: Db, { job, who, now, read, sure, ...q }: Job<T>): Promise<Got<T>> {
  const them = company();
  if (!them) return { ok: false, why: 'none' };
  const id = crypto.randomUUID();
  const no = await setAside(db, id, job, who, them.model, them.worst(q), now);
  if (no) return { ok: false, why: no };
  const began = performance.now();
  const reply = await them.ask(q).catch((e: unknown) => {
    console.error(e);
    return { ok: false as const, why: 'broken', cost: null };
  });
  const answer = reply.ok ? read(reply.data) : null;
  await db.query('update ai_calls set state = $2, cost = coalesce($3, cost), took = $4, sure = $5 where id = $1', [id, answer === null ? 'failed' : 'done', reply.cost, Math.round(performance.now() - began), answer !== null && sure ? Math.round(sure(answer)) : null]);
  return answer === null ? { ok: false, why: 'failed' } : { ok: true, data: answer };
}

/** For staff: what it's done and cost this month. `spent` leaves out the sample's made-up start. */
export async function aiUse(db: Db, now: Date): Promise<{ use: AiUse; spent: Cents }> {
  const them = company();
  const from = monthStart(now);
  const rows = await db.query<{ job: JobId; calls: number; failed: number; cost: string }>(`select job, count(*)::int as calls, count(*) filter (where state = 'failed')::int as failed, sum(cost)::text as cost from ai_calls where at >= $1 group by job`, [from]);
  const [speed] = await db.query<{ took: number | null }>(`select percentile_cont(0.5) within group (order by took)::float8 as took from (select took from ai_calls where state = 'done' order by at desc limit 100) recent`);
  const sure = await db.query<{ job: JobId; sure: number }>(`select job, sure from ai_calls where sure is not null and at > $1::timestamptz - interval '7 days' order by at desc limit 1000`, [now]);
  const sures: AiUse['sures'] = {};
  for (const s of sure) (sures[s.job] ??= []).push(s.sure);
  return {
    use: {
      company: them && { name: them.name, model: them.model, acted: them.acted },
      jobs: Object.fromEntries(rows.map((r) => [r.job, { calls: r.calls, failed: r.failed, spent: toCents(Number(r.cost)) }])),
      took: speed?.took ?? null,
      sures,
    },
    spent: toCents(rows.reduce((t, r) => t + Number(r.cost), 0)),
  };
}

/** The jobs that won't get done right now, so pages don't offer them. */
export function jobsOff(off: Partial<Record<JobId, boolean>>): JobId[] {
  const all = jobs.map((j) => j.id);
  // People can always speak: it's their own browser that turns it into words.
  return all.filter((id) => off[id] || (id !== 'talking' && !company()));
}
