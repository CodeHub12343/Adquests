import { daysBetween, dayName, fromDay, monthAndDay } from '@/lib/dates';
import { shortMoney } from '@/lib/money';
import { runningLow } from './money';
import { problemsWith, toApprove } from './plan';
import type { Campaign, Kind, Status } from './types';
import { color } from '@/theme';

export const statusWords: Record<Status, string> = {
  draft: 'Draft',
  changes: 'Needs changes',
  checking: 'Being checked',
  ready: 'Ready',
  scheduled: 'Scheduled',
  running: 'Running',
  paused: 'Paused',
  empty: 'Out of money',
  finished: 'Finished',
  cancelled: 'Cancelled',
};

const good = 'var(--c-moneySoft)';
const waiting = color.waiting;
export const careful = color.careful;
const plain = 'var(--c-textSoft)';

const colors: Record<Status, string> = {
  draft: plain,
  changes: color.wrong,
  checking: waiting,
  ready: good,
  scheduled: waiting,
  running: good,
  paused: careful,
  empty: careful,
  finished: plain,
  cancelled: plain,
};

/** The status as people see it, with its colour. */
export const statusOf = (c: Campaign) => (c.halted ? { text: 'Stopped by us', color: careful } : runningLow(c) ? { text: 'Running low', color: careful } : { text: statusWords[c.status], color: colors[c.status] });

const interviews: Kind[] = ['Voice interview', 'Focus group', 'Study over several days'];

/** "20-second video", "Packaging test" */
export const kindWords = ({ kind, seconds, file }: Campaign['plan']) => (kind === 'Video ad' && (file?.video ?? true) ? `${seconds}-second video` : kind);

export const showsSeconds = ({ kind }: Campaign['plan']) => !interviews.includes(kind);

const counts = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** Small numbers read better as words at the start of a sentence. */
export const countWord = (n: number) => counts[n] ?? n.toLocaleString('en-US');

/** The one thing worth knowing about a campaign right now. */
export function noteOn(c: Campaign, now: Date): string {
  const since = new Date(c.since);
  if (c.halted) return 'We’ve stopped this one for now. We’ll email you about it';
  if (c.waiting) return 'Your change is being checked';
  if (c.fix && c.edit) return `Your change needs fixing: ${c.fix}`;
  if (c.fix && c.status === 'cancelled') return `Not allowed: ${c.fix}`;
  switch (c.status) {
    case 'draft': {
      const left = toApprove(c.plan);
      const first = problemsWith(c.plan, c.fee, now)[0];
      if (first && first.step < 4) return first.text;
      if (left) return `${countWord(left)} ${left === 1 ? 'question' : 'questions'} to approve`;
      return first?.text ?? 'Ready to send';
    }
    case 'changes':
      return c.fix ?? 'Something needs changing';
    case 'checking':
      return 'Usually takes a day';
    case 'ready':
      return 'Approved. Start it any time.';
    case 'scheduled':
      return `Starts ${monthAndDay(fromDay(c.plan.starts))}`;
    case 'paused': {
      const day = dayName(since, now);
      return `You paused it ${daysBetween(since, now) < 2 ? day.toLowerCase() : `on ${day}`}`;
    }
    case 'empty':
      return 'Add money to carry on';
    case 'finished':
    case 'cancelled':
      return c.returned ? `${shortMoney(c.returned)} went back to your wallet` : kindWords(c.plan);
    default:
      return kindWords(c.plan);
  }
}

/** The six formats people know dates by, minus the year. */
export const paidLabels = (kind: Kind) =>
  kind === 'Packaging test' || kind === 'Side-by-side test'
    ? ({ watch: 'Looked', answer: 'Picked one', rate: 'Rated it', more: 'Said more' } as const)
    : ({ watch: 'Watched', answer: 'Got it right', rate: 'Rated it', more: 'Said more' } as const);
