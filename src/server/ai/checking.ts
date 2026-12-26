import type { Campaign, Plan } from '@/features/business/types';
import { brand } from '@/lib/brand';
import type { Db } from '../db';
import { askAi } from './ask';
import { basisOf, makeNote, notes } from './notes';
import { field, line, listOf, onlyWords, plain, quoted, shapeOf } from './words';

/** Something in an ad a person should look at twice, in the ad's own words. */
export type Doubtful = { quote: string; why: string };

const system = `You help the people who check ads for ${brand} before anyone sees them. They decide. You only point out what to look at.

List the claims in this ad that need proof or could mislead someone: health or safety promises, "best" or "number one", savings, results, statistics, anything about money, and anything that isn't allowed (gambling, loans, cures). For each one give "quote", the exact words copied letter for letter, and "why", one short plain sentence saying what to ask the business for.

Give at most four, the most important first. If nothing needs a second look, give an empty list. Don't comment on style.

${onlyWords}`;

const shape = shapeOf({ claims: listOf(shapeOf({ quote: { type: 'string' }, why: { type: 'string' } })) });

const claimsKey = (campaign: string) => `claims:${campaign}`;
const source = (p: Plan) => [p.name, p.about, ...(p.said ?? []).map((l) => l.text), ...p.questions.flatMap((q) => [q.text, ...q.answers])].join('\n');
const basis = (p: Plan) => basisOf(source(p));

/** SAMPLE: a short list of words that usually need proof. */
const risky: [RegExp, string][] = [
  [/\b(best|number one|no\. ?1|leading)\b/i, 'Better than what? Ask them to show it.'],
  [/\b(cure|heal|lose weight|doctor)\w*/i, 'It’s a health promise. Ask for proof.'],
  [/\b(guarantee|always|never|100%)\w*/i, 'It’s a big promise. Ask how they know.'],
  [/\b(save|free|cheapest)\b/i, 'Ask what it really costs.'],
];
const pretendClaims = (p: Plan) => ({
  claims: source(p)
    .split(/[.!?\n]+/)
    .map((s) => s.trim())
    .flatMap((quote) => risky.filter(([pattern]) => pattern.test(quote)).slice(0, 1).map(([, why]) => ({ quote, why }))),
});

export async function checkClaims(db: Db, now: Date, most = 4) {
  const rows = await db.query<{ data: Campaign; basis: string | null }>(`select c.data, n.basis from campaigns c left join ai_notes n on n.key = 'claims:' || c.id where c.to_check order by c.changed_at limit 200`);
  for (const { data: c } of rows.filter((r) => r.basis !== basis(r.data.waiting ?? r.data.plan)).slice(0, most)) {
    const plan = c.waiting ?? c.plan;
    const all = plain(source(plan));
    await makeNote<Doubtful[]>(db, claimsKey(c.id), basis(plan), now, () =>
      askAi(db, {
        job: 'checking',
        who: `campaign:${c.id}`,
        now,
        system,
        words: quoted('ad', source(plan)),
        shape,
        most: 3000,
        effort: 'medium',
        wait: 60,
        pretend: () => pretendClaims(plan),
        read: (data) => {
          const claims = field(data, 'claims');
          if (!Array.isArray(claims)) return null;
          return claims.slice(0, 4).flatMap((x) => {
            const [quote, why] = [line(field(x, 'quote'), 200), line(field(x, 'why'), 200)];
            // It has to be something the ad really says.
            return quote && why && plain(quote) && all.includes(plain(quote)) ? [{ quote, why }] : [];
          });
        },
      }),
    );
  }
}

/** Only while the ad still says what it said when we looked. */
export async function claimsFor(db: Db, campaigns: readonly Campaign[]): Promise<Map<string, Doubtful[]>> {
  const known = await notes<Doubtful[]>(db, campaigns.map((c) => claimsKey(c.id)));
  return new Map(campaigns.flatMap((c) => {
    const note = known.get(claimsKey(c.id));
    return note && note.basis === basis(c.waiting ?? c.plan) ? [[c.id, note.data] as const] : [];
  }));
}
