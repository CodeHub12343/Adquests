import type { Ad } from '@/data/ads';
import { ranks, type Rank } from '@/data/ranks';
import { worlds, type World } from '@/data/worlds';
import { maxReward } from '@/features/ads/milestones';
import { shortMoney, type Cents } from '@/lib/money';

export const quickSeconds = 30;

export type Filters = { quick: boolean; big: boolean };

/** What counts as a big reward depends on what someone's rank can see. */
export const bigPay = (rank: Rank): Cents => Math.min(500, ranks.find((r) => r.name === rank)!.to / 2);

export type Place = World & { count: number; up: Cents };

/** Each world with the ads in it that pass the filters. */
export const placesFor = (ads: readonly Ad[], { quick, big }: Filters, least: Cents): Place[] =>
  worlds.map((w) => {
    const here = ads.filter((ad) => ad.world === w.id && (!quick || ad.seconds < quickSeconds) && (!big || maxReward(ad) >= least));
    return { ...w, count: here.length, up: Math.max(0, ...here.map(maxReward)) };
  });

/** The words that make search show the same ads as a world with these filters on. */
export const searchFor = ({ noun }: Pick<World, 'noun'>, { quick, big }: Filters, least: Cents) =>
  `${noun[0]!.toUpperCase()}${noun.slice(1)} ads${quick ? ` under ${quickSeconds} seconds` : ''}${big ? `${quick ? ',' : ''} ${shortMoney(least)} and up` : ''}`;

type Spot = { x: number; y: number };

export const nearest = (at: Spot): number => {
  const far = worlds.map((w) => Math.hypot(w.x - at.x, w.y - at.y));
  return far.indexOf(Math.min(...far));
};

/** The map can't be dragged off into empty space. */
export const inside = ({ x, y }: Spot): Spot => ({ x: Math.max(-340, Math.min(250, x)), y: Math.max(-250, Math.min(280, y)) });

/** The world beside this one in the direction of an arrow key, or the same one at the edge. */
export function neighbour(from: number, dx: number, dy: number): number {
  const here = worlds[from]!;
  let best = from;
  let cost = Infinity;
  worlds.forEach((w, i) => {
    const along = (w.x - here.x) * dx + (w.y - here.y) * dy;
    const aside = Math.abs((w.x - here.x) * dy) + Math.abs((w.y - here.y) * dx);
    if (i !== from && along > 0 && along + aside * 2 < cost) {
      cost = along + aside * 2;
      best = i;
    }
  });
  return best;
}
