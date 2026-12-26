import type { Rank } from '@/data/ranks';
import type { Terms } from '@/features/pricing/terms';
import { commonQuestions } from '@/features/support/answers';

const words = (text: string) => new Set(text.toLowerCase().match(/[a-z$0-9’']{4,}/g) ?? []);

/** SAMPLE: a first draft from our own help answers. The real AI writes these in Part 2. A person always presses send. */
export function draftReply(name: string, text: string, rank: Rank, terms: Terms): { draft: string; short: string } {
  const asked = words(text);
  const [best] = commonQuestions(rank, terms)
    .map((q) => ({ q, shared: [...words(`${q.q} ${q.a}`)].filter((w) => asked.has(w)).length }))
    .sort((x, y) => y.shared - x.shared);
  const answer = best && best.shared >= 2 ? best.q.a : 'I’m looking into this now, and I’ll write back as soon as I know more.';
  return { draft: `Hi ${name}. Thanks for writing. ${answer} If that doesn’t help, just write back here.`, short: answer };
}
