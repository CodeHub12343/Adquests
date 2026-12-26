import { ladder, rankPlace, type Rank, type Rung } from '@/data/ranks';
import { monthName, sameMonth } from '@/lib/dates';
import { shortMoney } from '@/lib/money';

export const payRange = ({ from, to }: Pick<Rung, 'from' | 'to'>) => `${shortMoney(from)} to ${shortMoney(to)}`;

const points = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;
const skillWords = ['', 'one skill', 'two skills'] as const;

type You = { rank: Rank; reached: Partial<Record<Rank, string>>; total: number; skills: number; /** What each rank starts at. */ scores: readonly number[] };

/** What a rank means for this person: when they got there, or what opens it. */
export function standing(level: Rung, { rank, reached, total, skills, scores }: You, now: Date): string {
  const here = rankPlace(rank);
  const place = rankPlace(level.name);
  const next = ladder(scores)[here + 1];

  if (place < here) {
    const at = reached[level.name];
    const when = !at ? 'already' : sameMonth(new Date(at), now) ? 'this month' : `in ${monthName(new Date(at))}`;
    return place === 0 ? `You started here${at ? ` ${when}` : ''}` : `You got here ${when}`;
  }
  if (place === here) {
    if (!next) return 'You’re here. There’s nothing higher.';
    if (total < next.score) return `You’re here. ${next.name} opens in ${points(next.score - total)}.`;
    return skills < next.skills ? `You’re here. ${next.name} needs ${skillWords[next.skills]}.` : `You’re here. ${next.name} is open.`;
  }
  if (level.skills) return `Opens at ${points(level.score)} and ${skillWords[level.skills]}`;
  return total >= level.score && place === here + 1 ? 'It’s open. Go and get it.' : `Opens at ${points(level.score)}. You have ${total}.`;
}
