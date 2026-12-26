import type { Caption } from '@/features/business/types';
import type { ArtName } from '@/components/Art';
import type { Rank } from '@/data/ranks';
import type { Cents } from '@/lib/money';

export type Role = 'owner' | 'manager' | 'money' | 'people' | 'safety' | 'look';
export type Staff = { id: string; name: string; email: string; role: Role; art: ArtName };

/** The parts of the admin center, for deciding who may change what. */
export type Area = 'people' | 'businesses' | 'ads' | 'money' | 'safety' | 'rules' | 'staff';

export const topics = ['Money', 'People', 'Ads', 'Rules', 'Computer'] as const;
export type Topic = (typeof topics)[number];

/** One line of the activity log. Lines are only ever added. */
export type Line = { id: string; at: string; /** A staff id, or "computer". */ who: string; did: string; why: string; about: Topic };

export type Person = {
  id: string;
  name: string;
  email: string;
  rank: Rank;
  wallet: Cents;
  earned: Cents;
  /** Right answers on the first try, out of 100. */
  right: number;
  joined: string;
  isNew?: boolean;
  needsId?: boolean;
  paused?: boolean;
  history: { at: string; text: string }[];
  /** Has a real account. The email here is already covered up, and the server only shows it when someone asks. */
  real?: boolean;
};

export type Check = { name: string; text: string; ok: boolean };
export type Verdict = 'yes' | 'more' | 'no';

/** A business that wants to join. */
export type Applicant = { id: string; name: string; about: string; wants: string; since: string; checks: Check[]; verdict?: Verdict; /** Signed up for real, so the decision and the note reach them. */ real?: boolean };
/** A business that's already here. */
export type Client = { id: string; name: string; about: string; running: number; spent: Cents; stopped?: boolean };

export type IdCase = {
  id: string;
  name: string;
  amount: Cents;
  since: string;
  document: string;
  card: { name: string; born: string; ends: string; ended: boolean };
  account: { name: string; born: string };
  /** How sure the computer is, out of 100. */
  match: number;
  say: string;
  /** Where the head is in today's photo, out of 100. */
  lean: number;
  verdict?: Verdict;
};

export type Message = {
  id: string;
  from: string;
  who: string;
  title: string;
  text: string[];
  since: string;
  /** What the AI would say, long and short. */
  draft: string;
  short: string;
  /** What staff should know before sending. */
  note: string;
  reply?: string;
  /** The staff id of whoever has it now. */
  given?: string;
  /** Written in the app by a real person. The answer goes back to them. */
  real?: true;
};

export type AdCase = {
  id: string;
  name: string;
  business: string;
  what: string;
  since: string;
  pay: Cents;
  art: ArtName;
  captions: string[];
  claims: Check[];
  questions: { text: string; answer: string }[];
  /** What they uploaded, the words that go with it, and how long it runs. */
  file?: { url: string; video: boolean };
  said?: Caption[];
  /** Matches a campaign in the business portal. */
  campaign?: string;
  /** The business hasn't been let in yet, so its ads can't be either. */
  blocked?: boolean;
  verdict?: Verdict;
};

export type LiveAd = { id: string; name: string; business: string; art: ArtName; watched: number; complaint?: string; stopped?: boolean; /** A campaign in the database, not one of the sample morning's. */ real?: true };
export type AskedQuestion = { id: string; text: string; ad: string; /** Right answers out of 100. */ right: number; paused?: boolean; real?: true };

/** Whose money it is. Together these five always equal what's in the bank. */
export const pots = ['unused', 'campaigns', 'wallets', 'ours', 'sorting'] as const;
export type Pot = (typeof pots)[number];

/** `outside` is the world beyond our bank account: someone's card or their own bank. */
export type Move = { party: string; pot: Pot | 'outside'; amount: Cents; /** The real account, when a correction may touch it. */ key?: string };
/** Every entry's moves add up to zero, so money can't appear or vanish. */
export type BookEntry = { id: string; at: string; name: string; moves: Move[]; why: string; /** In the database's own books, which only the server writes. */ real?: boolean };

export type Payout = {
  id: string;
  person: string;
  /** The id of a real person. Samples are matched by name. */
  owner?: string;
  amount: Cents;
  to: string;
  at: string;
  stage: 'waiting' | 'moving' | 'arrived' | 'back';
  /** Only while waiting: `id` needs an ID check first, `held` was stopped by one of us. */
  state: 'ready' | 'id' | 'held';
  note: string;
  asked?: boolean;
};

export type FraudCase = {
  id: string;
  tab: string;
  title: [string, string];
  hub: string;
  art: ArtName;
  since: string;
  accounts: string[];
  money: Cents;
  saw: string[];
  ignored: string[];
  /** Accounts a person decided look real. */
  out: string[];
  verdict?: 'pause' | 'id' | 'fine';
  /** Found by our own checks. Samples aren't. */
  real?: true;
};

export type Dispute = {
  id: string;
  person: string;
  rank: Rank;
  business: string;
  ad: string;
  most: Cents;
  since: string;
  theirs: string;
  ours: string;
  suggestion: string;
  /** Who the computer thinks should pay. */
  payer: 'business' | 'us';
  saved: { when: string; what: string; detail: string }[];
  result?: { paid: Cents; by: 'business' | 'us'; why: string };
};

export type DiscountFor = 'spend' | 'run' | 'rank';

/** Everything the owner can change without a developer. */
export type Rules = {
  /** The score each rank starts at, lowest first. */
  scores: number[];
  /** What the score is made of, out of 100. */
  weights: number[];
  /** Our fee, out of 100. */
  fee: number;
  /** Suggested pay for each ad length. */
  lengths: Cents[];
  first: Cents;
  later: Cents;
  bonus: Cents;
  /** Who gets the 25% to 10% discount. Off while it's null. */
  discount: DiscountFor | null;
  countries: string[];
  age: number;
  /** The most people who can have an account, for a pilot. Nobody is turned away while it's null. */
  room: number | null;
};

export type RulePart = 'ranks' | 'prices' | 'platform';

/** Something that only happens once a second person says yes. */
export type Proposal = { id: string; by: string; at: string; what: string; agreed?: { by: string; at: string } } & (
  | { kind: 'rules'; part: RulePart; set: Partial<Rules>; /** A calendar day, like 2027-01-04. */ starts: string }
  | { kind: 'correction'; entry: string; amount: Cents; from: Omit<Move, 'amount'>; to: Omit<Move, 'amount'>; why: string }
);

export type SwitchId = 'joining' | 'ads' | 'payouts' | 'deposits';
export type JobId = 'matching' | 'writing' | 'marking' | 'talking' | 'interests' | 'fraud' | 'summing' | 'checking' | 'helping';

/** Why a written answer is waiting for a person: what the AI said, or why it didn't say anything. */
export type WhyHeld = 'unsure' | 'no' | 'same' | 'none' | 'off' | 'cap' | 'often' | 'failed';
/** A written answer with its reward set aside, until one of us reads it. */
export type HeldAnswer = { id: string; person: string; /** The ad, or the campaign's name. */ ad: string; business: string; since: string; reward: Cents; answers: { question: string; words: string; why: WhyHeld; sure?: number }[] };

/** What the AI has really done this month. */
export type AiUse = {
  /** Who answers. Nobody does on a hosted copy that hasn't been given one. */
  company: { name: string; model: string; /** No real AI is being asked. */ acted: boolean } | null;
  jobs: Partial<Record<JobId, { calls: number; failed: number; spent: Cents }>>;
  /** The usual time for an answer, in thousandths of a second. */
  took: number | null;
  /** How sure it was each time this week. */
  sures: Partial<Record<JobId, number[]>>;
};

export type QueueId = 'payouts' | 'ads' | 'answers' | 'messages' | 'ids' | 'disputes' | 'businesses' | 'fraud';

/** Something the daily check couldn't match up. */
export type MoneyFault = { what: 'unknown' | 'amount' | 'missing' | 'books'; id: string; kind: 'in' | 'back' | 'out' | 'undo' | 'other'; amount: Cents; ours?: Cents };
/** How things stand with the payment company. */
export type MoneyReport = {
  company: string | null;
  acted: boolean;
  /** What it has charged us for taking cards and bank payments. */
  charges: Cents;
  checked: { at: string; seen: number; faults: MoneyFault[] } | null;
  /** Payments a bank has taken back while it decides. */
  asked: { id: string; business: string; amount: Cents; taken: Cents; at: string }[];
  owed: Cents;
};

export type Admin = {
  money?: MoneyReport;
  /** When this sample was made. Its times count back from here. */
  made: string;
  staff: Staff[];
  log: Line[];
  given: Partial<Record<QueueId, string>>;
  people: Person[];
  applicants: Applicant[];
  clients: Client[];
  ids: IdCase[];
  messages: Message[];
  ads: AdCase[];
  live: LiveAd[];
  asked: AskedQuestion[];
  answers: HeldAnswer[];
  /** What was in each pot before the first entry we show. */
  opening: Record<Pot, Cents>;
  entries: BookEntry[];
  /** Money that came by bank without a name on it. */
  nameless: { amount: Cents; at: string; note: string; owner?: string };
  payouts: Payout[];
  cases: FraudCase[];
  disputes: Dispute[];
  /** The rules on the first day. Agreed proposals are added on top. */
  rules: Rules;
  proposals: Proposal[];
  off: Partial<Record<SwitchId, boolean>>;
  ai: { off: Partial<Record<JobId, boolean>>; sure: Partial<Record<JobId, number>>; cap: Cents; /** This month. Only a sample keeps a number here. The rest is added up from `aiUse`. */ spent: Cents };
  aiUse: AiUse;
};
