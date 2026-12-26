import { eachCosts, enoughFor, freeIn, readyToSpend } from '@/features/business/money';
import { giveTo, getBusiness, pauseCampaign, sendCampaign, startCampaign, takeBack } from '@/features/business/useBusiness';
import type { Campaign } from '@/features/business/types';

export const giveBy = 10_000;

export type Outcome = { text: string; bad?: boolean };

const again = (c: Campaign) => `“${c.plan.name}” is running again.`;

/** Moves $100 from the wallet. Says so plainly when it isn't there. */
export function give(c: Campaign): Outcome {
  if (readyToSpend(getBusiness()) < giveBy) return { text: 'There isn’t $100 in your wallet. Add money there first.', bad: true };
  if (!giveTo(c.id, giveBy)) return { text: 'This campaign can’t take more money now.', bad: true };
  const now = getBusiness().campaigns.find((x) => x.id === c.id);
  if (c.status === 'empty') return { text: now?.status === 'running' ? `$100 added. ${again(c)}` : '$100 added. It needs a little more before it can run.' };
  return { text: `$100 added to “${c.plan.name}”.` };
}

export type Move = { label: string; run: () => Outcome };

const needsMoney: Outcome = { text: 'There isn’t enough left for one more person. Add money first.', bad: true };

/** The main thing someone can do with a campaign right now, or null when there's nothing. */
export function moveFor(c: Campaign): Move | null {
  const name = `“${c.plan.name}”`;
  const starting = (label: string, text: string): Move => ({ label, run: () => (startCampaign(c.id) ? { text } : needsMoney) });
  switch (c.status) {
    case 'running':
      return { label: 'Pause', run: () => (pauseCampaign(c.id), { text: `${name} is paused. Anyone halfway through can finish.` }) };
    case 'paused':
      return starting('Start again', again(c));
    case 'ready':
      return starting('Start it', `${name} is live.`);
    case 'scheduled':
      return starting('Start now', `${name} has started early.`);
    case 'empty':
      return { label: 'Add $100', run: () => give(c) };
    case 'checking':
      return { label: 'Take it back', run: () => (takeBack(c.id), { text: `${name} is a draft again, and its money’s back in your wallet.` }) };
    case 'draft':
      return { label: 'Send to check', run: () => (sendCampaign(c.id) ? { text: `We’re checking ${name}. It usually takes a day.` } : { text: `${name} isn’t ready to send yet.`, bad: true }) };
    default:
      return null;
  }
}

/** "There's enough for 573 more." */
export const enough = (c: Campaign) => (eachCosts(c.plan.pay, c.fee) ? enoughFor(freeIn(c), c.plan.pay, c.fee) : 0);
