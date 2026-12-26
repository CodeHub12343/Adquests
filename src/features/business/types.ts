import type { ArtName } from '@/components/Art';
import type { Cents } from '@/lib/money';

/** `changes`: we asked for something to be fixed. `ready`: approved, waiting for the business to start it. `empty`: out of money. */
export type Status = 'draft' | 'changes' | 'checking' | 'ready' | 'scheduled' | 'running' | 'paused' | 'empty' | 'finished' | 'cancelled';

export const steps = ['watch', 'answer', 'rate', 'more'] as const;
export type Step = (typeof steps)[number];
/** What one person earns for each step, in the order of `steps`. */
export type Pay = readonly [Cents, Cents, Cents, Cents];

export const kinds = [
  'Video ad',
  'Interactive ad',
  'Quiz ad',
  'What people know test',
  'Product review',
  'Side-by-side test',
  'Voice interview',
  'App test',
  'Website test',
  'Packaging test',
  'New idea test',
  'Focus group',
  'Study over several days',
] as const;
export type Kind = (typeof kinds)[number];

export const lengths = [5, 10, 20, 30, 45, 60] as const;
export type Length = (typeof lengths)[number];

export const places = ['Northeast', 'South', 'Midwest', 'West'] as const;
export const likes = ['Running', 'Outdoors', 'Fitness', 'Fashion', 'Gaming', 'Travel', 'Tech', 'Food'] as const;
export const languages = ['English', 'Spanish'] as const;
export const facts = ['Age group', 'Region', 'Interests', 'Language'] as const;

export type Place = (typeof places)[number];
export type Like = (typeof likes)[number];
export type Language = (typeof languages)[number];
export type Fact = (typeof facts)[number];

/** An empty list means anyone. `to` of 70 means 70 and over. */
export type Audience = { from: number; to: number; places: Place[]; likes: Like[]; languages: Language[] };

/** `fact` has a right answer. `pick` is an opinion with choices, so nothing is marked wrong. */
export type AnswerKind = 'fact' | 'pick' | 'stars' | 'open';
export type Question = {
  id: string;
  kind: AnswerKind;
  text: string;
  /** Only for `fact` and `pick`. */
  answers: string[];
  /** The place of the right answer. Only used by `fact`. */
  right: number;
  /** The business has approved these exact words. Any edit clears it. */
  ok: boolean;
};

/** An uploaded ad. `id` is where we keep it. SAMPLE campaigns have none, so a stand-in plays instead. `seconds` is a video's real length. */
export type AdFile = { id?: string; name: string; video: boolean; seconds?: number };

/** One line of captions and the second it shows from. */
export type Caption = { at: number; text: string };

/** Everything a business decides about a campaign. */
export type Plan = {
  name: string;
  about: string;
  goal: number;
  kind: Kind;
  file: AdFile | null;
  seconds: Length;
  /** They've checked the captions. */
  captions: boolean;
  /** The captions themselves. Older plans don't have any. */
  said?: Caption[];
  audience: Audience;
  know: Fact[];
  questions: Question[];
  pay: Pay;
  budget: Cents;
  /** 0 means no limit, for both. */
  daily: Cents;
  most: number;
  /** Calendar days, like 2027-01-11. */
  starts: string;
  ends: string;
};

/** How many people were paid for a step, and at what price. A new price starts a new line, so old deals stay as they were. */
export type Paid = { step: Step; pay: Cents; people: number };

export type AnswerSet = { tab: string; question: string; answers: { text: string; people: number; right?: boolean }[]; lesson: string };

export type Results = {
  started: number;
  /** Right on the first try. Null when there was nothing to get right. */
  firstTry: number | null;
  /** People who gave 5, 4, 3, 2 and 1 stars. */
  stars: readonly [number, number, number, number, number] | null;
  sets: AnswerSet[];
  said?: { start: string; strong: string; end: string; quotes: string[] };
  /** The latest things people wrote, newest first. Never with a name. */
  wrote?: { question: string; text: string }[];
};

export type Campaign = {
  id: string;
  art: ArtName;
  status: Status;
  /** When it got this status. */
  since: string;
  plan: Plan;
  /** Our fee, out of 100. It's fixed when the campaign is sent, so a later change never touches it. */
  fee: number;
  /** Changes being typed. Nothing in here counts until it's sent. */
  edit?: Plan;
  /** New words or a new ad for a campaign that's already approved. The old version carries on until we've checked this. */
  waiting?: Plan;
  /** Nobody has typed anything yet, so it stays out of the list. */
  blank?: boolean;
  /** Money put in. */
  budget: Cents;
  paid: Paid[];
  /** Promised to people who are halfway through. Part of what's left. */
  held: { people: number; amount: Cents };
  /** What went back to the wallet at the end. */
  returned: Cents;
  results: Results | null;
  /** What we asked to have changed. */
  fix?: string;
  /** Our own staff have stopped it. Nobody new can start until they let it run again. */
  halted?: boolean;
  /** Questions our staff have paused. People are paid for that step without being asked. */
  quiet?: string[];
};

/** Each entry changes "ready to spend" by `amount`, except money that hasn't arrived yet. */
export type Entry = {
  id: string;
  at: string;
  kind: 'added' | 'topped-up' | 'setup' | 'more' | 'back' | 'refund' | 'fixed' | 'questioned' | 'settled';
  amount: Cents;
  by?: 'card' | 'bank';
  campaign?: string;
  /** Still on its way: from the bank for money coming in, or to it for a refund. */
  coming?: boolean;
  /** It never got there, so it doesn't count. */
  failed?: boolean;
};

export type Bill = {
  number: string;
  /** Like 2026-12. */
  month: string;
  /** Our fee that month, out of 100. */
  fee: number;
  lines: { campaign: string; name: string; people: number; earned: Cents }[];
};

export type Role = 'owner' | 'marketing' | 'campaigns' | 'money' | 'reports';
export type Member = { id: string; name: string; email: string; role: Role; invited?: boolean };

export type Asked = { id: string; campaign: string; text: string; right: number; better?: string; choice?: 'new' | 'old' };

export const alertNames = {
  checked: 'A campaign’s approved or needs changes',
  low: 'Money’s running low',
  empty: 'A campaign’s out of money',
  finished: 'A campaign finishes',
  results: 'There’s something new in the results',
  arrived: 'Money arrives in your wallet',
  problem: 'There’s a problem with a payment',
} as const;
export type AlertId = keyof typeof alertNames;

export type MailOften = 'never' | 'week' | 'month';

export type Business = {
  /** Has finished the two sign-up forms. */
  joined: boolean;
  /** Our fee today, out of 100, for anything that hasn't been sent yet. */
  fee: number;
  company: { name: string; website: string; address: string; registration: string };
  owner: { name: string; job: string; email: string; phone: string };
  /** `passed` is the day we finished checking the business. `note` is what we asked for, or why we said no. */
  checks: { /** They've opened a link we sent to their email. */ email: boolean; website: boolean; id: boolean; passed: string | null; note?: string; refused?: boolean };
  campaigns: Campaign[];
  entries: Entry[];
  bills: Bill[];
  /** People who watched to the end, day by day, oldest first. */
  days: { day: string; people: number }[];
  asked: Asked[];
  group: Audience | null;
  auto: { on: boolean; below: Cents };
  /** Last four digits only. The payment company keeps the rest. */
  card: string | null;
  bank: string | null;
  billTo: { name: string; tax: string; email: string };
  team: Member[];
  alerts: Record<AlertId, { email: boolean; text: boolean }>;
  mailOften: MailOften;
  learned: { remember: string; wrong: string; like: string; off: string } | null;
};
