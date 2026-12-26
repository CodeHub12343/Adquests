import type { Role } from './types';

export const jobs: Record<Role, { name: string; about: string }> = {
  owner: { name: 'Owner', about: 'There’s only one owner. To hand it over, write to us.' },
  marketing: { name: 'Marketing manager', about: 'Runs everything except the bank card and the team.' },
  campaigns: { name: 'Campaign manager', about: 'Runs campaigns inside the budgets you’ve set.' },
  money: { name: 'Money manager', about: 'Looks after the wallet and invoices, not the ads.' },
  reports: { name: 'Reports only', about: 'Can look, but can’t change anything.' },
};
export const roleIds = Object.keys(jobs) as Role[];

/** The server and the screens both ask this list, so they can't disagree. */
const allowed = {
  look: ['owner', 'marketing', 'campaigns', 'money', 'reports'],
  make: ['owner', 'marketing', 'campaigns'],
  run: ['owner', 'marketing', 'campaigns'],
  budget: ['owner', 'marketing'],
  money: ['owner', 'money'],
  company: ['owner', 'marketing'],
  team: ['owner'],
} as const satisfies Record<string, readonly Role[]>;

export type Ability = keyof typeof allowed;

export const mayDo = (role: Role, what: Ability) => (allowed[what] as readonly Role[]).includes(role);

export const abilities: { id: Ability; name: string }[] = [
  { id: 'look', name: 'See results' },
  { id: 'make', name: 'Make and change campaigns' },
  { id: 'run', name: 'Start and pause campaigns' },
  { id: 'budget', name: 'Set rewards and budgets' },
  { id: 'money', name: 'Add money and see invoices' },
  { id: 'company', name: 'Change the company details' },
  { id: 'team', name: 'Add and remove people' },
];
