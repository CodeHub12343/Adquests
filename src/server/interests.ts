import type { InterestId } from '@/data/interests';
import { company } from './ai/company';
import { fitsOf, topTopic } from './ai/fitting';
import type { Db } from './db';
import { rulesToday } from './records';

const liked = 4;

/**
 * Someone gave an ad four or five stars, so its topic might be one of theirs. Only when they've let us learn. Each topic is
 * guessed once, so one they delete never comes back by itself. It shows up in their Interest DNA with the reason.
 */
export async function guessInterest(db: Db, userId: string, ad: { id: string; brand: string; topic: InterestId | null; stars: number }, now: Date) {
  if (ad.stars < liked || !company()) return;
  const { ai } = await rulesToday(db, now);
  if (ai.off.interests) return;
  const [p] = await db.query<{ learn: boolean }>('select learn from profiles where user_id = $1 for update', [userId]);
  if (!p?.learn) return;
  const fit = (await fitsOf(db, [ad.id])).get(ad.id);
  const topic = (fit && topTopic(fit)) ?? ad.topic;
  if (!topic) return;
  const [known] = await db.query('select 1 from interests where user_id = $1 and topic = $2', [userId, topic]);
  if (known) return;
  const [first] = await db.query('insert into interest_guesses (user_id, topic, at) values ($1, $2, $3) on conflict do nothing returning topic', [userId, topic, now]);
  if (!first) return;
  await db.query('insert into interests (user_id, place, topic, often, why) select $1, coalesce(max(place), 0) + 1, $2, 1, $3 from interests where user_id = $1', [userId, topic, `A guess: you liked the ${ad.brand} ad`]);
}
