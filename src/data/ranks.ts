import type { ArtName } from '@/components/Art';
import type { Cents } from '@/lib/money';

type Level = {
  name: string;
  /** What ads pay at this rank. */
  from: Cents;
  to: Cents;
  /** SAMPLE: the score that opens it, and how many proven skills it needs. */
  score: number;
  skills: number;
  what: string;
  art: ArtName;
  /** The light behind its badge, and a pale version for words. */
  tint: string;
  pale: string;
};

/** The six levels, lowest first. */
export const ranks = [
  { name: 'Explorer', from: 10, to: 100, score: 0, skills: 0, what: 'Short ads and first questions.', art: 'rankExplorer', tint: '#23607A', pale: '#BFE3F5' },
  { name: 'Bronze', from: 100, to: 300, score: 25, skills: 0, what: 'Standard questions and product feedback.', art: 'rankBronze', tint: '#7A3B1D', pale: '#FFC6A3' },
  { name: 'Silver', from: 300, to: 1000, score: 50, skills: 0, what: 'Longer ads and side-by-side comparisons.', art: 'rankSilver', tint: '#46595A', pale: '#E4ECEA' },
  { name: 'Gold', from: 1000, to: 2500, score: 80, skills: 0, what: 'Detailed reviews and research panels.', art: 'rankGold', tint: '#7A5200', pale: '#FFDC8A' },
  { name: 'Platinum', from: 2500, to: 5000, score: 90, skills: 1, what: 'Specialist research and product testing.', art: 'rankPlatinum', tint: '#54408F', pale: '#DCCFFF' },
  { name: 'Diamond', from: 5000, to: 10_000, score: 97, skills: 2, what: 'Expert panels and paid interviews.', art: 'rankDiamond', tint: '#0E6670', pale: '#AEEBF0' },
] as const satisfies readonly Level[];

export type Rank = (typeof ranks)[number]['name'];

/** A level with the score that opens it today. */
export type Rung = Omit<(typeof ranks)[number], 'score' | 'skills'> & { score: number; skills: number };

/** The six levels with today's scores, which the owner can change. */
export const ladder = (scores: readonly number[]): Rung[] => ranks.map((r, i) => ({ ...r, score: scores[i] ?? r.score }));

export const isRank = (value: unknown): value is Rank => ranks.some((r) => r.name === value);

export const rankPlace = (rank: Rank) => ranks.findIndex((r) => r.name === rank);

/** What this rank's ads pay, from least to most. */
export const levelOf = (rank: Rank) => ranks[rankPlace(rank)]!;

export const rankAfter = (rank: Rank, scores: readonly number[]): Rung | undefined => ladder(scores)[rankPlace(rank) + 1];
