import { useMemo } from 'react';
import { trouble } from '@/components/Notice';
import { feePercent } from '@/features/pricing/bill';
import { api, type Answer } from '@/lib/api';
import { setHere } from '@/lib/here';
import { newId } from '@/lib/newId';
import { store } from '@/lib/store';
import { nothingKept, together, type BusinessAccess, type Kept } from './access';
import * as act from './actions';
import { commands, type Args, type CommandName } from './commands';
import { newBusiness } from './sample';
import { mayDo, type Ability } from './team';
import type { Business, Plan, Role } from './types';

/** What the server says about the business. Nothing about campaigns or money is saved in this browser. */
const business = store<Business>(newBusiness('', ''));
const access = store<BusinessAccess | null>(null);
export const useAccess = access.use;

/** Starts every page on this business, as the server just described it. Without `kept`, its campaigns and money stay as they were. */
export function openBusiness(a: BusinessAccess, kept?: Kept) {
  setHere({ business: { id: a.id, name: a.company.name } });
  const same = access.get()?.id === a.id;
  access.set(a);
  business.set(together(a, kept ?? (same ? business.get() : nothingKept(feePercent))));
}

type View = { business: BusinessAccess; kept: Kept };

/** Commands on their way. Until they land, the server's version is older than the page's. */
let onTheWay = 0;
let line: Promise<void> = Promise.resolve();
/** The latest of something being typed or dragged, saved once it stops. */
let typed: { name: CommandName; args: unknown[]; timer: ReturnType<typeof setTimeout> } | null = null;

/** Gets the server's version again. A new job, a decision on an ad or being taken off the team all show up here. */
export async function refreshBusiness() {
  if (onTheWay || typed) return;
  const got = await api<View | { business: null }>('GET', '/api/advertisers/me');
  if (onTheWay || typed) return;
  if (got.ok && got.data.business) return openBusiness(got.data.business, got.data.kept);
  if (got.ok || got.status === 401) window.location.assign('/sign-in');
}

/** One at a time and in order, because each builds on the one before. */
function queue(name: CommandName, args: unknown[]) {
  onTheWay++;
  line = line.then(async () => {
    const done = await api<View>('POST', '/api/campaigns', { name, args });
    onTheWay--;
    if (done.ok) {
      if (!onTheWay && !typed) openBusiness(done.data.business, done.data.kept);
      return;
    }
    if (done.status === 401) return window.location.assign('/sign-in');
    trouble.set(done.message);
    await refreshBusiness();
  });
}

/** Typing and dragging save a moment after they stop, or as soon as anything else happens. */
export function flushEdit() {
  if (!typed) return;
  const { name, args, timer } = typed;
  clearTimeout(timer);
  typed = null;
  queue(name, args);
}

/** Waits until the server has everything typed so far. */
export async function saved() {
  flushEdit();
  await line;
}

function wait(name: CommandName, args: unknown[]) {
  const same = typed && typed.name === name && (name !== 'edit' || typed.args[0] === args[0]) ? typed : null;
  if (!same) flushEdit();
  else clearTimeout(same.timer);
  const all = same && name === 'edit' ? [args[0], { ...(same.args[1] as object), ...(args[1] as object) }] : args;
  typed = { name, args: all, timer: setTimeout(flushEdit, 500) };
}

/** Shows a change at once and asks the server to make it. The server decides: this only saves people the wait. */
function run<N extends CommandName>(name: N, ...args: Args<N>): boolean {
  const { may, run: change } = commands[name] as unknown as { may: (...args: unknown[]) => Ability; run: (b: Business, now: Date, ...args: unknown[]) => Business | null };
  if (!mayDo(access.get()?.role ?? 'reports', may(...args))) {
    trouble.set(`Your job here doesn’t include that. Ask ${business.get().owner.name || 'the owner'}.`);
    return false;
  }
  const next = change(business.get(), new Date(), ...args);
  if (!next) return false;
  business.set(next);
  if (name === 'edit' || name === 'setAuto') wait(name, args);
  else {
    flushEdit();
    queue(name, args);
  }
  return true;
}

/** Sends a change to the server, then shows what it saved. Gives back what went wrong, or null. */
async function send(method: 'POST' | 'PATCH' | 'DELETE', path: string, body: object): Promise<string | null> {
  const done: Answer<{ business: BusinessAccess }> = await api(method, path, body);
  if (done.ok) return openBusiness(done.data.business), null;
  if (done.status === 401) window.location.assign('/sign-in');
  return done.message;
}

const me = '/api/advertisers/me';
const team = '/api/advertisers/team';
export const saveCompany = (company: Business['company']) => send('PATCH', me, { part: 'company', ...company });
export const saveOwner = (owner: Business['owner']) => send('PATCH', me, { part: 'owner', ...owner });
export const sendProof = async (step: 'website' | 'id') => trouble.set(await send('PATCH', me, { part: 'proof', step }));
export const saveSettings = async (settings: BusinessAccess['settings']) => {
  const before = access.get();
  if (before) openBusiness({ ...before, settings: { ...before.settings, ...settings } });
  const wrong = await send('PATCH', me, { part: 'settings', ...settings });
  if (wrong && before) openBusiness(before);
  trouble.set(wrong);
};
export const invite = (email: string) => send('POST', team, { email });
export const setJob = async (id: string, role: Role) => trouble.set(await send('PATCH', team, { id, role }));
export const removeMember = (id: string) => send('DELETE', team, { id });

export async function signOut() {
  const done = await api('POST', '/api/auth/sign-out');
  if (done.ok) window.location.assign('/sign-in');
  else trouble.set('We couldn’t sign you out. Try it again.');
}

/** What the person who's signed in may do. */
export function useMay(): (what: Ability) => boolean {
  const role = access.use()?.role ?? 'reports';
  return (what) => mayDo(role, what);
}

export const useBusiness = business.use;
export const getBusiness = business.get;

export function useCampaign(id: string) {
  const b = useBusiness();
  return useMemo(() => act.find(b, id), [b, id]);
}

/** Goes to the payment company's page. Gives back what went wrong, or null when the page is on its way. */
export async function addMoney(id: string, amount: number, by: 'card' | 'bank'): Promise<string | null> {
  await saved();
  const opened = await api<{ url: string }>('POST', '/api/campaign-funding', { id, amount, by });
  if (!opened.ok) return opened.status === 401 ? (window.location.assign('/sign-in'), null) : opened.message;
  window.location.assign(opened.data.url);
  return null;
}

export type Paid = { state: 'new' | 'open' | 'coming' | 'paid' | 'failed'; amount: number; by: 'card' | 'bank'; why: string | null };
/** Asks how a payment went, once they're back from paying. */
export async function lookAtPayment(id: string): Promise<Paid | null> {
  const got = await api<View & { payment: Paid }>('POST', '/api/campaign-funding/look', { id });
  if (!got.ok) return null;
  openBusiness(got.data.business, got.data.kept);
  return got.data.payment;
}
export const takeOut = () => run('takeOut');
export const giveTo = (id: string, amount: number) => run('giveTo', id, amount);
export const startCampaign = (id: string) => run('start', id);
export const pauseCampaign = (id: string) => run('pause', id);
export const stopCampaign = (id: string) => run('stop', id);
export const takeBack = (id: string) => run('takeBack', id);
export const editPlan = (id: string, part: Partial<Plan>) => run('edit', id, part);
export const discardEdit = (id: string) => run('discardEdit', id);
export const removeDraft = (id: string) => run('removeDraft', id);
export const sendCampaign = (id: string) => run('send', id);
export const answerSuggestion = (id: string, choice: 'new' | 'old') => run('answerSuggestion', id, choice);
export const saveGroup = (group: NonNullable<Business['group']>) => run('saveGroup', group);
export const setAuto = (auto: Business['auto']) => run('setAuto', auto);
export const setBillTo = (billTo: Business['billTo']) => run('setBillTo', billTo);

/** Starts a campaign and gives back its id, or null when it isn't their job. */
export function newDraft(plan?: Partial<Plan>): string | null {
  const id = newId();
  return run('newDraft', id, plan ?? null) ? id : null;
}

export function copyCampaign(from: string): string | null {
  const id = newId();
  return run('copy', from, id) ? id : null;
}
