import { describe, expect, it } from 'vitest';
import { addDays, toDay } from '@/lib/dates';
import { sum } from '@/lib/money';
import { agree, askForNumber, correct, dropProposal, flipJob, flipSwitch, giveQueue, holdPayout, judgeAd, judgeBusiness, judgeCase, judgeId, lookedAtEmail, matchMoney, pausePayouts, perform, proposeRules, readyToSend, reply, sendPayouts, setCap, setRole, setSure, settleDispute, stopAd, stopClient, type Change } from './actions';
import { balanced, inBank, potTotals, spokenFor } from './books';
import { changesIn, discountSteps, firstRules, lengthOutOfOrder, nextMonday, ruleProblem, rulesOn } from './rules';
import { sampleAdmin } from './sample';
import { agreer, may, staffNamed } from './staff';
import type { Admin, Area, Rules } from './types';

const now = new Date(2026, 11, 25, 9, 52);
const start = sampleAdmin(now);
const names = ['Explorer', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'];

const by = (who: string, a: Admin, change: Change, at = now): Admin => {
  const out = perform(a, who, change, at);
  if ('stopped' in out) throw new Error(`stopped: ${out.stopped}`);
  return out.next;
};
const stopped = (who: string, a: Admin, change: Change) => {
  const out = perform(a, who, change, now);
  return 'stopped' in out ? out.stopped : 'done';
};
const person = (a: Admin, id: string) => a.people.find((p) => p.id === id)!;
const payout = (a: Admin, id: string) => a.payouts.find((p) => p.id === id)!;
const level = (a: Admin) => {
  expect(inBank(a)).toBe(spokenFor(a));
  expect(a.entries.every(balanced)).toBe(true);
};

describe('the books', () => {
  it('start level, at the amounts on the page', () => {
    expect(inBank(start)).toBe(142_000_000);
    expect(Object.values(potTotals(start))).toEqual([41_261_425, 68_823_050, 23_648_575, 5_841_950, 2_425_000]);
    level(start);
  });

  it('stay level through a whole day of money moving', () => {
    let a = by('ella', start, sendPayouts(readyToSend(start).map((p) => p.id)));
    a = by('priya', a, matchMoney('Strido'));
    a = by('ella', a, settleDispute('owen', 400, 'us', 'It was long enough'));
    a = by('ella', a, settleDispute('kwame', 150, 'business', 'Thirty is thirty'));
    a = by('ella', a, correct('E-90412', 500, 'Leo’s wallet', 'Us', 'Paid too much'));
    a = by('priya', a, agree(a.proposals[0]!.id));
    level(a);
    expect(inBank(a)).toBe(142_000_000 - 11_250 - 50_000 - 20_000);
    expect(new Set(a.entries.map((e) => e.id)).size).toBe(a.entries.length);
  });

  it('never change an entry that’s already there', () => {
    const a = by('ella', by('ella', start, sendPayouts(['p-leo'])), matchMoney('Volta'));
    expect(a.entries.slice(-start.entries.length)).toEqual(start.entries);
  });

  it('match nameless money once, and only to a business we know', () => {
    const a = by('ella', start, matchMoney('Volta'));
    expect(potTotals(a).unused - potTotals(start).unused).toBe(250_000);
    expect(stopped('ella', a, matchMoney('Volta'))).toBe('rule');
    expect(stopped('ella', start, matchMoney('Nobody'))).toBe('rule');
  });
});

describe('payouts', () => {
  it('leave the wallet once, however often they’re sent', () => {
    const a = by('priya', start, sendPayouts(['p-leo']));
    expect(person(a, 'leo').wallet).toBe(0);
    expect(payout(a, 'p-leo').stage).toBe('moving');
    expect(stopped('priya', a, sendPayouts(['p-leo']))).toBe('rule');
    expect(stopped('priya', start, sendPayouts(['p-leo', 'p-leo']))).toBe('done');
    expect(person(by('priya', start, sendPayouts(['p-leo', 'p-leo'])), 'leo').wallet).toBe(0);
  });

  it('wait for an ID, and a “yes” makes them ready', () => {
    expect(stopped('ella', start, sendPayouts(['p-marisol']))).toBe('rule');
    const a = by('ella', start, judgeId('marisol', 'yes'));
    expect(payout(a, 'p-marisol').state).toBe('ready');
    expect(person(a, 'marisol').needsId).toBe(false);
    expect(stopped('ella', a, sendPayouts(['p-marisol']))).toBe('done');
  });

  it('can’t be let go after a refused ID', () => {
    const a = by('ella', start, judgeId('joel', 'no'));
    expect(payout(a, 'p-joel').state).toBe('held');
    expect(stopped('ella', a, holdPayout('p-joel', false))).toBe('rule');
    expect(stopped('ella', a, sendPayouts(['p-joel']))).toBe('rule');
  });

  it('stop while payouts are switched off or the person is paused', () => {
    expect(stopped('ella', by('ella', start, flipSwitch('payouts', false)), sendPayouts(['p-leo']))).toBe('rule');
    const paused = by('ella', start, pausePayouts('leo', true, 'Checking something'));
    expect(payout(paused, 'p-leo').state).toBe('held');
    expect(stopped('ella', paused, sendPayouts(['p-leo']))).toBe('rule');
    expect(stopped('ella', paused, holdPayout('p-leo', false))).toBe('rule');
    expect(person(paused, 'leo').wallet).toBe(11_250);
    expect(payout(by('ella', paused, pausePayouts('leo', false, 'All fine')), 'p-leo').state).toBe('ready');
  });

  it('can be held and let go, and ones that came back get one question', () => {
    const held = by('priya', start, holdPayout('p-hana', true));
    expect(readyToSend(held).map((p) => p.person)).toEqual(['Leo', 'Chloe']);
    expect(readyToSend(by('priya', held, holdPayout('p-hana', false)))).toHaveLength(3);
    expect(stopped('priya', by('priya', start, askForNumber('p-grace')), askForNumber('p-grace'))).toBe('rule');
  });
});

describe('two people for anything big', () => {
  const draft = (change: Partial<Rules>): Rules => ({ ...firstRules, ...change });
  const monday = nextMonday(now);
  const asked = by('ella', start, proposeRules('prices', draft({ fee: 20 }), monday, names));
  const id = asked.proposals[0]!.id;

  it('nothing changes until someone else says yes, and the day comes', () => {
    expect(rulesOn(asked, addDays(now, 30)).fee).toBe(25);
    expect(stopped('ella', asked, agree(id))).toBe('rule');
    expect(stopped('priya', asked, agree(id))).toBe('rule');
    const agreed = by('helen', asked, agree(id));
    expect(rulesOn(agreed, now).fee).toBe(25);
    expect(rulesOn(agreed, addDays(now, 14)).fee).toBe(20);
  });

  it('the owner needs someone too', () => {
    const a = by('helen', start, proposeRules('prices', draft({ fee: 20 }), monday, names));
    expect(stopped('helen', a, agree(a.proposals[0]!.id))).toBe('rule');
    expect(stopped('ella', a, agree(a.proposals[0]!.id))).toBe('rule');
    expect(stopped('priya', a, agree(a.proposals[0]!.id))).toBe('done');
  });

  it('a late yes still gives people notice', () => {
    const late = addDays(now, 40);
    const a = by('helen', asked, agree(id), late);
    const p = a.proposals[0]!;
    expect(p.kind === 'rules' && p.starts > toDay(late)).toBe(true);
  });

  it('refuses rules that don’t work, an empty change, a second request and a start in the past', () => {
    const ask = (d: Rules, day = monday) => stopped('ella', start, proposeRules('prices', d, day, names));
    expect(ask(firstRules)).toBe('rule');
    expect(ask(draft({ lengths: [50, 40, 300, 400, 600, 1000] }))).toBe('rule');
    expect(ask(draft({ fee: 20 }), toDay(now))).toBe('rule');
    expect(stopped('ella', asked, proposeRules('prices', draft({ fee: 30 }), monday, names))).toBe('rule');
    expect(stopped('ella', start, proposeRules('ranks', draft({ weights: [30, 20, 20, 15, 10] }), monday, names))).toBe('rule');
    expect(stopped('ella', start, proposeRules('platform', draft({ countries: [] }), monday, names))).toBe('rule');
  });

  it('only sends the part of the rules that page is about', () => {
    expect(changesIn('ranks', draft({ fee: 20, scores: [0, 30, 50, 80, 90, 97] }), firstRules)).toEqual({ scores: [0, 30, 50, 80, 90, 97] });
  });

  it('corrections wait, stay inside the entry’s size and can be dropped', () => {
    const fix = (amount: number, why = 'Paid too much') => correct('E-90412', amount, 'Leo’s wallet', 'Us', why);
    const a = by('ella', start, fix(500));
    expect(a.entries).toHaveLength(start.entries.length);
    expect(stopped('ella', a, agree(a.proposals[0]!.id))).toBe('rule');
    expect(stopped('ella', a, fix(100))).toBe('rule');
    expect(stopped('ella', start, fix(5000))).toBe('rule');
    expect(stopped('ella', start, fix(0))).toBe('rule');
    expect(stopped('ella', start, fix(500, 'x'))).toBe('rule');
    expect(by('priya', a, dropProposal(a.proposals[0]!.id)).proposals).toEqual([]);
    expect(stopped('jonas', a, dropProposal(a.proposals[0]!.id))).toBe('role');
  });

  it('knows who to ask', () => {
    expect(agreer(start, 'rules', 'ella')?.id).toBe('helen');
    expect(agreer(start, 'rules', 'helen')?.id).toBe('priya');
    expect(agreer(start, 'correction', 'ella')?.id).toBe('priya');
    expect(agreer(start, 'correction', 'priya')?.id).toBe('helen');
  });
});

describe('who may do what', () => {
  it('follows each person’s job', () => {
    const can = (id: string) => (['people', 'businesses', 'ads', 'money', 'safety', 'rules', 'staff'] as Area[]).filter((x) => may(staffNamed(start, id), x));
    expect(can('priya')).toEqual(['money']);
    expect(can('jonas')).toEqual(['businesses', 'ads', 'safety']);
    expect(can('ella')).not.toContain('staff');
    expect(stopped('jonas', start, sendPayouts(['p-leo']))).toBe('role');
    expect(stopped('priya', start, judgeAd('glow', 'no', '', 3))).toBe('role');
    expect(stopped('nobody', start, sendPayouts(['p-leo']))).toBe('role');
  });

  it('always keeps an owner', () => {
    expect(stopped('helen', start, setRole('helen', 'look'))).toBe('rule');
    const two = by('helen', start, setRole('priya', 'owner'));
    expect(stopped('priya', two, setRole('helen', 'manager'))).toBe('done');
    expect(stopped('ella', start, setRole('ella', 'owner'))).toBe('role');
  });
});

describe('the log', () => {
  it('gains one line for everything done, and never loses any', () => {
    const steps: Change[] = [lookedAtEmail('hana'), giveQueue('payouts', 'payouts', 'priya'), judgeBusiness('fizzle', 'yes'), judgeAd('glow', 'more', 'No proof', 3), stopAd('quiet', true), stopClient('volta', true), reply('grace', 'It’s safe'), judgeCase('phone', 'pause', ['Ana']), flipJob('talking', false), setSure('marking', 85), setCap(1_200_000)];
    const a = steps.reduce((x, change) => by('helen', x, change), start);
    expect(a.log).toHaveLength(start.log.length + steps.length);
    expect(a.log.slice(steps.length)).toEqual(start.log);
    expect(a.log.every((l) => l.did && l.why && l.who)).toBe(true);
  });

  it('says nothing about things that weren’t allowed', () => {
    const out = perform(start, 'ella', judgeBusiness('riches', 'yes'), now);
    expect(out).toEqual({ stopped: 'rule' });
  });
});

describe('decisions', () => {
  it('can’t approve an ad with a problem, or a business that failed a check', () => {
    expect(stopped('ella', start, judgeAd('glow', 'yes', '', 3))).toBe('rule');
    expect(stopped('ella', start, judgeAd('glow', 'more', '  ', 3))).toBe('rule');
    expect(stopped('ella', start, judgeBusiness('riches', 'yes'))).toBe('rule');
    expect(by('ella', start, judgeBusiness('fizzle', 'yes')).clients.at(-1)?.name).toBe('Fizzle Drinks');
  });

  it('a fraud case leaves out whoever looks real, and takes no money', () => {
    const a = by('jonas', by('priya' as string, start, holdPayout('p-hana', true)), judgeCase('phone', 'pause', ['Ana', 'Rex']));
    expect(potTotals(a)).toEqual(potTotals(start));
    expect(stopped('jonas', start, judgeCase('copied', 'pause', ['Ola', 'Mia', 'Jun', 'Pat']))).toBe('rule');
    expect(stopped('jonas', start, judgeCase('copied', 'fine', []))).toBe('done');
  });

  it('a dispute is paid once, never more than the deal, always with a reason', () => {
    const why = 'Both answers mean thirty';
    const a = by('ella', start, settleDispute('kwame', 150, 'business', why));
    const moved = a.entries[0]!.moves.map((m) => m.amount);
    expect(moved).toEqual([-188, 150, 38]);
    expect(sum(moved)).toBe(0);
    expect(stopped('ella', a, settleDispute('kwame', 150, 'us', why))).toBe('rule');
    expect(stopped('ella', start, settleDispute('kwame', 151, 'us', why))).toBe('rule');
    expect(stopped('ella', start, settleDispute('kwame', 150, 'us', 'short'))).toBe('rule');
    expect(by('ella', start, settleDispute('owen', 0, 'us', why)).entries).toHaveLength(start.entries.length);
    expect(person(by('ella', start, settleDispute('owen', 400, 'us', why)), 'owen').wallet).toBe(725);
  });
});

describe('the rules', () => {
  it('start the same as the rest of the app, and work', () => {
    expect(ruleProblem(firstRules)).toBeNull();
    expect(lengthOutOfOrder(firstRules.lengths)).toBe(-1);
    expect(firstRules).toMatchObject({ fee: 25, first: 10_000, later: 500, bonus: 200, discount: null, age: 18 });
  });

  it('catch every kind of mistake', () => {
    const bad = (change: Partial<Rules>) => ruleProblem({ ...firstRules, ...change });
    expect(bad({ weights: [40, 20, 20, 15, 15] })).toBe('The five parts add up to 110. Take 10 off.');
    expect(bad({ scores: [0, 50, 50, 80, 90, 97] })).toBeTruthy();
    expect(bad({ lengths: [50, 100, 300, 250, 600, 1000] })).toBe('30 seconds should pay more than 20.');
    expect(bad({ later: 20_000 })).toBeTruthy();
    expect(bad({ age: 17 })).toBeTruthy();
  });

  it('discount steps run from the fee down to 10%', () => expect(discountSteps(25)).toEqual([25, 22, 19, 16, 13, 10]));
  it('changes start on a Monday, with notice', () => expect(nextMonday(now)).toBe('2026-12-28'));
});
