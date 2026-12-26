import { isObject } from '@/lib/isObject';
import { alertNames, type AlertId, type Business, type MailOften, type Member, type Role } from './types';

/** The part of a business the server keeps: who it is, who works there, and whether we've checked it. */
export type BusinessAccess = {
  id: string;
  /** What the person who's signed in may do here. */
  role: Role;
  you: string;
  joined: boolean;
  company: Business['company'];
  owner: Business['owner'];
  checks: Business['checks'];
  /** Everyone but the owner. */
  team: Member[];
  settings: { alerts?: Business['alerts']; mailOften?: MailOften };
};

type FromAccess = 'joined' | 'company' | 'owner' | 'checks' | 'team' | 'alerts' | 'mailOften';
/** The rest of it: campaigns, money, bills and what's been learned. */
export type Kept = Omit<Business, FromAccess>;

export const usualAlerts = (): Business['alerts'] => {
  const byText: AlertId[] = ['low', 'empty', 'problem'];
  return Object.fromEntries((Object.keys(alertNames) as AlertId[]).map((id) => [id, { email: true, text: byText.includes(id) }])) as Business['alerts'];
};

export const nothingKept = (fee: number): Kept => ({
  campaigns: [],
  entries: [],
  bills: [],
  fee,
  days: [],
  asked: [],
  group: null,
  auto: { on: false, below: 30_000 },
  card: null,
  bank: null,
  billTo: { name: '', tax: '', email: '' },
  learned: null,
});

/** Both halves together, which is what every page and every rule works with. */
export const together = (a: BusinessAccess, kept: Kept): Business => ({
  ...kept,
  joined: a.joined,
  company: a.company,
  owner: a.owner,
  checks: a.checks,
  team: a.team,
  alerts: a.settings.alerts ?? usualAlerts(),
  mailOften: a.settings.mailOften ?? 'week',
  billTo: { ...kept.billTo, name: kept.billTo.name || a.company.name, email: kept.billTo.email || a.owner.email },
});

export const isAlerts = (value: unknown): value is Business['alerts'] =>
  isObject(value) && (Object.keys(alertNames) as AlertId[]).every((id) => isObject(value[id]) && typeof (value[id] as Record<string, unknown>).email === 'boolean' && typeof (value[id] as Record<string, unknown>).text === 'boolean');

export const looksLikeSite = (text: string) => /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(text.trim());
