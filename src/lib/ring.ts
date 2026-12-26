import { sum, type Cents } from './money';

export type Arc = { length: number; rotate: number };

/** Splits a circle into one arc per reward. A bigger reward gets a bigger arc. */
export function rewardArcs(rewards: readonly Cents[]): Arc[] {
  const gap = rewards.length > 1 ? 10 : 0;
  const usable = 360 - gap * rewards.length;
  const total = sum(rewards);
  let at = -90 + gap / 2;
  return rewards.map((reward) => {
    const arc = { length: (usable * reward) / total, rotate: at };
    at += arc.length + gap;
    return arc;
  });
}
