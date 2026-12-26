import type { Business, Results } from '@/features/business/types';
import type { Db } from '../db';
import { askAi } from './ask';
import { makeNote, notes } from './notes';
import { covered, field, line, listOf, onlyWords, plain, quoted, shapeOf } from './words';

type Said = NonNullable<Results['said']>;
type Learned = NonNullable<Business['learned']>;

/** Fewer than this and a summary would be about people, not a crowd. */
const fewest = 10;
const mostRead = 150;
const longestRead = 300;
/** It's worth writing again after ten more people, then after every hundred. */
const upTo = (n: number) => (n < 100 ? n - (n % 10) : n - (n % 100));

const rules = `Only say what the answers show. Give bad news as plainly as good news. Don't guess at reasons nobody gave, don't invent numbers, and never repeat anything that could tell the business who someone is.

${onlyWords}`;

const saidSystem = `You sum up what people said about one ad, for the business that made it. Write one short headline in three parts that read as one or two sentences: "start" (a few words), "strong" (the main thing most people said, a few words) and "end" (one short sentence with the biggest problem or doubt, or what else stood out). For example: start "People love", strong "how light it is.", end "They're not sure what it costs."

Then pick two answers that show both sides, by number, in "quotes". Never pick one that names a person or a place someone lives.

${rules}`;
const saidShape = shapeOf({ start: { type: 'string' }, strong: { type: 'string' }, end: { type: 'string' }, quotes: listOf({ type: 'integer' }) });

const learnedSystem = `You sum up what a business can learn from everyone who watched its ads. Write one short, plain sentence for each: "remember" (what people remember), "wrong" (what they get wrong or misunderstand), "like" (what they like) and "off" (what puts them off). When the answers don't show one of these, write "Nothing stands out yet."

${rules}`;
const learnedShape = shapeOf({ remember: { type: 'string' }, wrong: { type: 'string' }, like: { type: 'string' }, off: { type: 'string' } });

type Row = { words: string; stars: number | null };
/** Real answers only: nothing waiting for a person, and nothing a person said no to. */
const written = `from ad_sessions s left join held_answers h on h.id = s.id || ':more' where s.words is not null and s.offer is not null and s.ended_at is not null and (h.id is null or h.verdict = 'yes')`;

const numbered = (rows: readonly Row[]) => rows.map((r, i) => `${i + 1}. ${r.stars ? `[${r.stars} stars] ` : ''}${r.words.slice(0, longestRead).replace(/\s+/g, ' ')}`).join('\n');
const stars = (rows: readonly Row[], low: number, high: number) => rows.findIndex((r) => r.stars !== null && r.stars >= low && r.stars <= high) + 1;

/** SAMPLE: the word that comes up most, and one happy and one unhappy answer. */
function pretendSaid(rows: readonly Row[]) {
  const dull = new Set('this that with have from they would what your about it’s it\'s its were very just really like more than there them when much'.split(' '));
  const seen = new Map<string, number>();
  for (const r of rows) for (const w of new Set(plain(r.words).split(' '))) if (w.length > 3 && !dull.has(w)) seen.set(w, (seen.get(w) ?? 0) + 1);
  const [top] = [...seen].sort((a, b) => b[1] - a[1]);
  return { start: 'Most people talk about', strong: `the ${top?.[0] ?? 'product'}.`, end: 'This is a stand-in summary until an AI company is connected.', quotes: [stars(rows, 4, 5) || 1, stars(rows, 1, 3) || 2] };
}

async function sumCampaign(db: Db, id: string, name: string, total: number, now: Date) {
  await makeNote<Said>(db, `said:${id}`, String(upTo(total)), now, async () => {
    const rows = await db.query<Row>(`select s.words, s.stars ${written} and s.ad = $1 order by s.ended_at desc limit $2`, [id, mostRead]);
    return askAi(db, {
      job: 'summing',
      who: `campaign:${id}`,
      now,
      system: saidSystem,
      words: `${quoted('ad', name)}\n${quoted('answers', numbered(rows))}`,
      shape: saidShape,
      most: 4000,
      effort: 'medium',
      wait: 90,
      pretend: () => pretendSaid(rows),
      read: (data) => {
        const [start, strong, end] = [line(field(data, 'start'), 60), line(field(data, 'strong'), 80), line(field(data, 'end'), 160)];
        const picked = field(data, 'quotes');
        // Copied from what people wrote, so a quote can't be made up. One with contact details in it is left out.
        const quotes = (Array.isArray(picked) ? picked : []).flatMap((n) => rows[Number(n) - 1]?.words.trim() ?? []).filter((q) => q.length <= 200 && covered(q) === q);
        return start && strong && end ? { start, strong, end, quotes: [...new Set(quotes)].slice(0, 2) } : null;
      },
    });
  });
}

async function sumBusiness(db: Db, id: string, total: number, now: Date) {
  await makeNote<Learned>(db, `learned:${id}`, String(upTo(total)), now, async () => {
    const rows = await db.query<Row>(`select s.words, s.stars ${written} and s.business_id = $1 order by s.ended_at desc limit $2`, [id, mostRead]);
    const campaigns = await db.query<{ name: string; sets: Results['sets'] | null }>(`select data->'plan'->>'name' as name, data->'results'->'sets' as sets from campaigns where business_id = $1 and data->'results' is not null order by changed_at desc limit 10`, [id]);
    const facts = campaigns.flatMap((c) => (c.sets ?? []).filter((s) => s.answers.some((a) => a.right)).map((s) => `${c.name}. ${s.question}\n${s.answers.map((a) => `${a.right ? 'Right' : 'Wrong'}: ${a.text}, ${a.people} people`).join('\n')}`));
    return askAi(db, {
      job: 'summing',
      who: `business:${id}`,
      now,
      system: learnedSystem,
      words: `${facts.length ? `${quoted('questions', facts.slice(0, 12).join('\n\n'))}\n` : ''}${quoted('answers', numbered(rows))}`,
      shape: learnedShape,
      most: 4000,
      effort: 'medium',
      wait: 90,
      pretend: () => ({ remember: 'What the ad was for.', wrong: 'Nothing stands out yet.', like: `“${rows[(stars(rows, 4, 5) || 1) - 1]?.words.slice(0, 120) ?? ''}”`, off: `“${rows[(stars(rows, 1, 3) || 1) - 1]?.words.slice(0, 120) ?? ''}”` }),
      read: (data) => {
        const part = (name: string) => line(field(data, name), 200);
        const [remember, wrong, like, off] = [part('remember'), part('wrong'), part('like'), part('off')];
        return remember && wrong && like && off ? { remember: covered(remember), wrong: covered(wrong), like: covered(like), off: covered(off) } : null;
      },
    });
  });
}

export async function sumUp(db: Db, now: Date, most = 3) {
  const ready = await db.query<{ ad: string; name: string; n: number }>(`select s.ad, max(s.offer->>'brand') as name, count(*)::int as n ${written} group by s.ad having count(*) >= $1 order by max(s.ended_at) desc limit $2`, [fewest, most]);
  for (const c of ready) await sumCampaign(db, c.ad, c.name, c.n, now);
  const businesses = await db.query<{ id: string; n: number }>(`select s.business_id as id, count(*)::int as n ${written} and s.business_id is not null group by s.business_id having count(*) >= $1 order by max(s.ended_at) desc limit $2`, [fewest, most]);
  for (const b of businesses) await sumBusiness(db, b.id, b.n, now);
}

/** Puts what the AI made of the answers beside the numbers. The numbers themselves are always counted, never written by it. */
export async function withSummaries<B extends Pick<Business, 'campaigns' | 'learned'>>(db: Db, id: string, b: B): Promise<B> {
  const known = await notes<unknown>(db, [`learned:${id}`, ...b.campaigns.map((c) => `said:${c.id}`)]);
  if (!known.size) return b;
  const learned = known.get(`learned:${id}`)?.data as Learned | undefined;
  return {
    ...b,
    ...(learned && { learned }),
    campaigns: b.campaigns.map((c) => {
      const said = known.get(`said:${c.id}`)?.data as Said | undefined;
      return said && c.results ? { ...c, results: { ...c.results, said } } : c;
    }),
  };
}
