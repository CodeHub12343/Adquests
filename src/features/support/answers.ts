import { ranks, rankAfter, type Rank } from '@/data/ranks';
import type { Terms } from '@/features/pricing/terms';
import { shortMoney } from '@/lib/money';

/** The questions people ask most. Where an answer depends on the person, it uses their own rank. */
export function commonQuestions(rank: Rank, { first, scores }: Pick<Terms, 'first' | 'scores'>) {
  const next = rankAfter(rank, scores);
  const top = ranks.at(-1)!.name;
  return [
    { q: 'When can I take money out?', a: `Once you reach ${shortMoney(first)} the first time. After that you can take out smaller amounts.` },
    { q: 'Why is my money being checked?', a: 'We make sure answers came from a real person. If something looks off, a person decides, not a computer.' },
    { q: 'My answer was marked wrong', a: 'Open the receipt and tap This looks wrong. You keep what you’ve already earned.' },
    next
      ? { q: `How do I reach ${next.name}?`, a: `Get your score to ${next.score}${next.skills ? ` and prove ${next.skills === 1 ? 'one skill' : 'two skills'}` : ''}. ${next.skills ? 'Finishing ads raises it too.' : 'Proving a skill is the quickest way.'}` }
      : { q: `What comes after ${top}?`, a: `Nothing. ${top} is the top rank, so you already see the best-paid work.` },
    { q: 'Will a bad review cost me?', a: 'Never. Two stars pays the same as five.' },
    { q: 'Is my ID shown to brands?', a: 'No. Brands only see groups of people, never you.' },
  ];
}

/** Every longer word has to appear somewhere in the question or its answer. */
export function searchHelp<T extends { q: string; a: string }>(list: readonly T[], words: string): T[] {
  const wanted = words.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  return list.filter(({ q, a }) => wanted.every((w) => `${q} ${a}`.toLowerCase().includes(w)));
}
