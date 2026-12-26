import type { Ad } from '@/data/ads';
import type { Rank } from '@/data/ranks';
import { newcomer, type Points } from '@/features/ranks/score';
import type { Thread } from '@/features/support/threads';
import { emptyWallet, type Wallet } from '@/features/wallet/ledger';
import type { Cents } from '@/lib/money';

/** What someone has done so far. */
export type Progress = {
  rank: Rank;
  /** When they reached each rank so far. */
  reached: Partial<Record<Rank, string>>;
  /** The score they arrived with. What they do in the app is added on top. */
  points: Points;
  /** Skills they've said they have. Each counts once its quiz is passed. */
  skills: readonly string[];
  idChecked: boolean;
  /** People who joined with their link. */
  friends: readonly string[];
};

/** Something they wrote that one of our staff has read. The id starts like its receipt's. */
export type Decided = { id: string; ad: string; amount: Cents; paid: boolean; why?: string; at: string };

export type Hold = { kind: 'paused' | 'id'; why: string; at: string; /** What to call it when they ask for another look. */ about: string };

/** Everything about someone's money and progress. Only the server works any of it out. */
export type Standing = {
  /** Where people give their bank and ID: on our own pages, on the payment company's, or nowhere yet. */
  pay: 'here' | 'away' | 'shut';
  progress: Progress;
  wallet: Wallet;
  /** Ads that have already paid them today. */
  today: readonly string[];
  /** Ads with no money behind them right now. */
  dry: readonly string[];
  /** Ads from real campaigns that this person can open. */
  offers: readonly Ad[];
  decided: readonly Decided[];
  /** Their messages with our staff. */
  threads: readonly Thread[];
  /** Why nothing can be paid out right now, when one of our staff has stopped it. */
  hold: Hold | null;
};

export const newProgress: Progress = { rank: 'Explorer', reached: {}, points: newcomer, skills: [], idChecked: false, friends: [] };
export const nothingYet: Standing = { pay: 'shut', progress: newProgress, wallet: emptyWallet, today: [], dry: [], offers: [], decided: [], threads: [], hold: null };
