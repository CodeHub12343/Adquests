import type { Ad, Milestone } from '@/data/ads';
import { sum, type Cents } from '@/lib/money';
import { inWords } from '@/lib/words';

export const rewardsOf = (ad: Ad): Cents[] => ad.milestones.map((m) => m.reward);

export const maxReward = (ad: Ad): Cents => sum(rewardsOf(ad));

/** What someone keeps after finishing the first `count` steps. */
export const earnedAfter = (ad: Ad, count: number): Cents => sum(rewardsOf(ad).slice(0, count));

/** How a step reads before it's done. */
export function offerLabel(ad: Ad, { kind, asks }: Milestone): string {
  switch (kind) {
    case 'watch':
      return ad.real?.video === false ? `Look for ${ad.seconds} seconds` : `Watch all ${ad.seconds} seconds`;
    case 'question':
      return asks && asks.length > 1 ? `Answer ${inWords(asks.length)} questions` : 'Answer a question';
    case 'rate':
      return 'Rate it, good or bad';
    case 'more':
      return 'Tell us a little more';
  }
}

/** How a step reads on the receipt. */
export function doneLabel({ kind }: Pick<Milestone, 'kind'>): string {
  switch (kind) {
    case 'watch':
      return 'Watched the ad';
    case 'question':
      return 'Answered a question';
    case 'rate':
      return 'Rated it';
    case 'more':
      return 'Told us a little more';
  }
}
