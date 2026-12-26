import type { Cents } from '@/lib/money';
import * as act from './actions';
import type { Ability } from './team';
import type { Audience, Business, Plan } from './types';

type Change = Business | null;
type Command<A extends unknown[]> = { may: (...args: A) => Ability; run: (b: Business, now: Date, ...args: A) => Change };
const command = <A extends unknown[]>(may: Ability | ((...args: A) => Ability), run: Command<A>['run']): Command<A> => ({ may: typeof may === 'function' ? may : () => may, run });

const moneyParts = ['pay', 'budget', 'daily', 'most'];
const planPart = (plan: Partial<Plan> | null): Ability => (Object.keys(plan ?? {}).some((k) => moneyParts.includes(k)) ? 'budget' : 'make');

/**
 * Everything someone in a business can do. The page runs one to show it at once, and the server runs the same one to
 * make it real, with its own copy of the records. New ids come from the page, so both make the same campaign.
 */
export const commands = {
  takeOut: command('money', (b, now) => act.takeOut(b, now)),
  giveTo: command('budget', (b, now, id: string, amount: Cents) => act.giveTo(b, id, amount, now)),
  start: command('run', (b, now, id: string) => act.start(b, id, now)),
  pause: command('run', (b, now, id: string) => act.pause(b, id, now)),
  stop: command('run', (b, now, id: string) => act.stop(b, id, now)),
  takeBack: command('run', (b, now, id: string) => act.takeBack(b, id, now)),
  newDraft: command('make', (b, now, id: string, plan: Partial<Plan> | null) => act.newDraft(b, now, plan ?? undefined, id)),
  copy: command('make', (b, now, id: string, as: string) => act.copy(b, id, now, as)),
  edit: command((_id: string, plan: Partial<Plan>) => planPart(plan), (b, _now, id, plan) => act.edit(b, id, plan)),
  discardEdit: command('make', (b, _now, id: string) => act.discardEdit(b, id)),
  removeDraft: command('make', (b, _now, id: string) => act.removeDraft(b, id)),
  /** Sending puts the budget aside, so it needs someone who may set one. */
  send: command('budget', (b, now, id: string) => act.send(b, id, now)),
  answerSuggestion: command('make', (b, _now, id: string, choice: 'new' | 'old') => act.answerSuggestion(b, id, choice)),
  saveGroup: command('make', (b, _now, group: Audience) => ({ ...b, group })),
  setAuto: command('money', (b, _now, auto: Business['auto']) => ({ ...b, auto })),
  setBillTo: command('money', (b, _now, billTo: Business['billTo']) => ({ ...b, billTo })),
};

export type CommandName = keyof typeof commands;
export type Args<N extends CommandName> = (typeof commands)[N] extends Command<infer A> ? A : never;
