import { rankPlace, type Rank } from '@/data/ranks';
import { skills as allSkills } from '@/data/skills';
import type { Decided, Standing } from '@/features/account/standing';
import { rankReady, scoreOf } from '@/features/ranks/score';
import { wakeCampaigns } from './campaigns';
import type { Db } from './db';
import { dryAds, paidToday, releaseStale } from './earning';
import { holdOn } from './hold';
import { offersFor } from './offers';
import { payCompany } from './pay/company';
import { settleOut } from './pay/outgoing';
import { idPassed, lockProgress, readProgress } from './progress';
import { rulesToday } from './records';
import { list, oneOf, Refused, type Body } from './refused';
import { threadsOf } from './support';
import { loadWallet } from './wallets';

/** What our staff said about things they wrote, for the last two weeks. */
async function decidedFor(db: Db, userId: string, now: Date): Promise<Decided[]> {
  const rows = await db.query<{ id: string; name: string; reward: number; verdict: 'yes' | 'no'; why: string | null; decided_at: Date }>(
    `select id, name, reward::float8 as reward, verdict, why, decided_at from held_answers where user_id = $1 and decided_at > $2::timestamptz - interval '14 days' order by decided_at desc limit 30`,
    [userId, now],
  );
  return rows.map((r) => ({ id: r.id, ad: r.name, amount: r.reward, paid: r.verdict === 'yes', ...(r.why && { why: r.why }), at: r.decided_at.toISOString() }));
}

/** Their wallet and progress as they are now, after anything that was due has happened. */
export async function standingOf(db: Db, userId: string, now: Date): Promise<Standing> {
  await releaseStale(db, now);
  const company = payCompany(db, now);
  // A real company is asked in the background, so nobody waits for it.
  if (company?.acted) await settleOut(db, now, company);
  await wakeCampaigns(db, now);
  const progress = await readProgress(db, userId);
  return { pay: !company ? 'shut' : company.acted ? 'here' : 'away', progress, wallet: await loadWallet(db, userId), today: await paidToday(db, userId, now), dry: await dryAds(db, progress.rank, now), offers: await offersFor(db, userId, progress.rank, now), decided: await decidedFor(db, userId, now), threads: await threadsOf(db, userId), hold: await holdOn(db, userId) };
}

/** The server adds up the score itself. Asking for a rank that isn't open yet does nothing but say so. */
export async function reachRank(db: Db, userId: string, body: Body, now: Date) {
  const p = await lockProgress(db, userId);
  const { terms } = await rulesToday(db, now);
  const score = scoreOf(p, (await loadWallet(db, userId)).entries, terms);
  const ready = rankReady(p.rank, { total: score.total, skills: score.skills }, terms);
  if (!ready || body.rank !== ready) {
    // They already have it. A second tap isn't a mistake.
    if (typeof body.rank === 'string' && rankPlace(body.rank as Rank) >= 0 && rankPlace(body.rank as Rank) <= rankPlace(p.rank)) return;
    throw new Refused(409, 'That rank isn’t open yet.');
  }
  await db.query('update standings set rank = $2, reached = reached || $3::jsonb where user_id = $1', [userId, ready, JSON.stringify({ [ready]: now.toISOString() })]);
}

/** SAMPLE: each skill counts straight away. The quizzes come with real research tasks. */
export async function addSkills(db: Db, userId: string, body: Body) {
  const p = await lockProgress(db, userId);
  const chosen = list(body.skills, allSkills.length).map((s) => oneOf(s, allSkills));
  await db.query('update standings set skills = $2::jsonb where user_id = $1', [userId, JSON.stringify([...new Set([...p.skills, ...chosen])])]);
}

/** SAMPLE: taken on trust with the practice company. A real one checks people itself and tells us. */
export async function passIdCheck(db: Db, userId: string) {
  if (!payCompany(db, new Date())?.acted) throw new Refused(503, 'We can’t check IDs yet.');
  await lockProgress(db, userId);
  await idPassed(db, userId);
}
