import type { Admin, Area, Proposal, Role, Staff } from './types';

export const roles: Record<Role, { name: string; about: string }> = {
  owner: { name: 'Owner', about: 'handles everything' },
  manager: { name: 'Manager', about: 'runs the day, and asks the owner about the rules' },
  money: { name: 'Money', about: 'sends payouts and fixes the books' },
  people: { name: 'People and messages', about: 'answers people and checks IDs' },
  safety: { name: 'Ads and safety', about: 'checks ads, fraud and disputes' },
  look: { name: 'Can only look', about: 'can’t change anything' },
};

const day: Area[] = ['people', 'businesses', 'ads', 'money', 'safety'];
const allowed: Record<Role, Area[]> = {
  owner: [...day, 'rules', 'staff'],
  manager: [...day, 'rules'],
  money: ['money'],
  people: ['people'],
  safety: ['businesses', 'ads', 'safety'],
  look: [],
};

export const may = (who: Staff | undefined, area: Area) => !!who && allowed[who.role].includes(area);

export const staffNamed = (a: Admin, id: string) => a.staff.find((s) => s.id === id);

/** The person who'd do this for someone who can't, for "ask Priya". */
export const whoMay = (a: Admin, area: Area, me: Staff) => a.staff.find((s) => s.id !== me.id && s.role !== 'owner' && may(s, area)) ?? a.staff.find((s) => s.id !== me.id && may(s, area));

/**
 * Whoever says yes is never the one who asked. Rule changes always have the owner on one side:
 * the owner agrees to other people's, and the money person agrees to the owner's. Corrections go to the money person.
 */
export function mayAgree(a: Admin, p: Pick<Proposal, 'kind' | 'by'>, me: Staff | undefined): boolean {
  if (!me || me.id === p.by) return false;
  if (p.kind === 'correction') return me.role === 'money' || me.role === 'owner';
  return me.role === 'owner' || (me.role === 'money' && staffNamed(a, p.by)?.role === 'owner');
}

export function agreer(a: Admin, kind: Proposal['kind'], by: string): Staff | undefined {
  const could = a.staff.filter((s) => mayAgree(a, { kind, by }, s));
  return could.find((s) => s.role === (kind === 'rules' ? 'owner' : 'money')) ?? could[0];
}

/** Someone to pass work to. */
export const helperFor = (a: Admin, area: Area, me: Staff) => whoMay(a, area, me) ?? a.staff.find((s) => s.id !== me.id);
