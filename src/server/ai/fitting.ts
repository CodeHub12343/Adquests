import { interests, type InterestId } from '@/data/interests';
import { interestsFor } from '@/features/ads/targeting';
import type { Campaign, Plan } from '@/features/business/types';
import { brand } from '@/lib/brand';
import type { Db } from '../db';
import { askAi } from './ask';
import { basisOf, makeNote, notes } from './notes';
import { field, onlyWords, percent, quoted, shapeOf } from './words';

/** How well an ad goes with each topic, out of 100. */
export type Fit = Record<InterestId, number>;

const system = `You sort ads for ${brand}. For one ad, say how likely someone who likes each topic is to want to see it, from 0 (not at all) to 100 (it's exactly their thing). Judge only by what the ad is about. Most topics should be low.

The topics: ${interests.map((i) => `${i.id} (${i.name})`).join(', ')}.

${onlyWords}`;

const shape = shapeOf(Object.fromEntries(interests.map((i) => [i.id, { type: 'integer' }])));

const fitKey = (campaign: string) => `fit:${campaign}`;
const about = (p: Plan) => [p.name, p.about, (p.said ?? []).map((l) => l.text).join('\n')] as const;

/** SAMPLE: what the business picked fits best, then any topic its words mention. */
function pretendFit(p: Plan) {
  const picked = new Set(p.audience.likes.flatMap((l) => interestsFor[l]));
  const words = about(p).join(' ').toLowerCase();
  return Object.fromEntries(interests.map((i) => [i.id, picked.has(i.id) ? 90 : words.includes(i.name.toLowerCase().replace(/s$/, '')) ? 75 : 10]));
}

/** Works out each running ad once. It's told about the ad and nobody else: no person's likes ever leave our server. */
export async function fitCampaigns(db: Db, now: Date, most = 4) {
  const rows = await db.query<{ data: Campaign; basis: string | null }>(`select c.data, n.basis from campaigns c left join ai_notes n on n.key = 'fit:' || c.id where c.status = 'running' order by c.changed_at desc limit 500`);
  for (const { data: c } of rows.filter((r) => r.basis !== basisOf(...about(r.data.plan))).slice(0, most)) {
    const { plan } = c;
    const [name, text, captions] = about(plan);
    await makeNote<Fit>(db, fitKey(c.id), basisOf(...about(plan)), now, () =>
      askAi(db, {
        job: 'matching',
        who: `campaign:${c.id}`,
        now,
        system,
        words: [quoted('name', name), quoted('about', text), captions && quoted('captions', captions)].filter(Boolean).join('\n'),
        shape,
        most: 1500,
        effort: 'low',
        wait: 30,
        pretend: () => pretendFit(plan),
        read: (data) => {
          const each = interests.map((i) => [i.id, percent(field(data, i.id))] as const);
          return each.some(([, v]) => v === null) ? null : (Object.fromEntries(each) as Fit);
        },
      }),
    );
  }
}

export async function fitsOf(db: Db, campaigns: readonly string[]): Promise<Map<string, Fit>> {
  const known = await notes<Fit>(db, campaigns.map(fitKey));
  return new Map(campaigns.flatMap((c) => (known.has(fitKey(c)) ? [[c, known.get(fitKey(c))!.data] as const] : [])));
}

type Likes = readonly { id: InterestId; often: number }[];

/** Fixed sums with someone's own picks. A topic they've turned down pulls an ad back as much as a liked one lifts it. */
export function scoreFor(fit: Fit, likes: Likes): number {
  const best = Math.max(0, ...likes.filter((i) => i.often > 0).map((i) => fit[i.id] * (i.often > 1 ? 1 : 0.8)));
  const worst = Math.max(0, ...likes.filter((i) => i.often === 0).map((i) => fit[i.id]));
  return best - worst;
}

export const topTopic = (fit: Fit): InterestId | null => {
  const best = interests.reduce((a, b) => (fit[b.id] > fit[a.id] ? b : a));
  return fit[best.id] >= 70 ? best.id : null;
};
