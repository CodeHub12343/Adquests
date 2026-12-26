import { describe, expect, it } from 'vitest';
import { captionAt, readCaptions } from './captions';
import { addDays, toDay, toMonth } from '@/lib/dates';
import { toCsv } from '@/lib/csv';
import { toPdf } from '@/lib/pdf';
import { sum } from '@/lib/money';
import { rewardByLength } from '@/features/pricing/bill';
import * as act from './actions';
import { anyone, groupWords, sameGroup, sizeOf } from './audience';
import { billTotal, eachCosts, enoughFor, freeIn, leftIn, readMoney, readyToSpend, runningLow, spentOn, watched, whereMoneyIs } from './money';
import { blankPlan, dateProblem, daysLong, daysNeeded, draftQuestions, examplePlan, fileProblem, mostPeople, payByLength, problemsWith, putAnotherWay, question, questionProblem } from './plan';
import { campaignTable, costPerPerson, funnel, lesson, rows, starsOf } from './report';
import { newBusiness, strido } from './sample';
import type { Business, Plan } from './types';
import { noteOn, statusOf } from './words';

const now = new Date(2026, 11, 24, 10);
const b = strido(now);
const at = (id: string, from: Business = b) => act.find(from, id)!;

/** Money put in is either still somewhere or has been spent. */
const allMoney = (x: Business) => {
  const { ready, campaigns, held } = whereMoneyIs(x);
  return ready + campaigns + held + sum(x.campaigns.map(spentOn));
};
const cameIn = (x: Business) => sum(x.entries.filter((e) => ['added', 'topped-up', 'refund'].includes(e.kind) && !(e.coming && e.amount > 0)).map((e) => e.amount));
const adds = (x: Business) => expect(allMoney(x)).toBe(cameIn(x));

const readyPlan = (change: Partial<Plan> = {}): Plan => {
  const plan = examplePlan(now);
  return { ...plan, budget: 100_000, questions: plan.questions.map((q) => ({ ...q, ok: true })), ...change };
};
const withDraft = (plan = readyPlan(), from = b) => {
  const next = act.newDraft(from, now, plan);
  return { b: next, id: next.campaigns[0]!.id };
};

describe('the sample business', () => {
  it('matches the amounts in the designs', () => {
    expect(whereMoneyIs(b)).toEqual({ ready: 190_000, campaigns: 899_125, held: 5875, back: 25_000 });
    expect(spentOn(at('light-as-air'))).toBe(356_625);
    expect(leftIn(at('light-as-air'))).toBe(143_375);
    expect(enoughFor(leftIn(at('which-box')), at('which-box').plan.pay, 25)).toBe(31);
    expect(costPerPerson(at('light-as-air'))).toBe(249);
    expect(sum(rows(b).map((r) => r.Spent))).toBe(1_080_000);
  });

  it('adds up everywhere', () => {
    adds(b);
    let balance = 0;
    for (const e of b.entries) expect((balance += e.amount)).toBeGreaterThanOrEqual(0);
    for (const c of b.campaigns) {
      expect(leftIn(c)).toBeGreaterThanOrEqual(c.held.amount);
      const billed = sum(b.bills.flatMap((x) => x.lines).filter((l) => l.campaign === c.id).map((l) => l.earned));
      expect(billTotal({ lines: [{ earned: billed }] as never, fee: 25 }).total).toBe(spentOn(c));
      for (const set of c.results?.sets ?? []) if (['Question', 'Picks', 'Who'].includes(set.tab)) expect(sum(set.answers.map((a) => a.people))).toBe(watched(c));
      if (c.results?.stars) expect(sum(c.results.stars)).toBe(funnel(c).find((f) => f.name === 'Rated it')!.people);
    }
    expect(['light-as-air', 'trail-shoe-story', 'back-to-school', 'summer-run'].map((id) => starsOf(at(id))!.toFixed(1))).toEqual(['3.9', '4.3', '3.2', '4.1']);
  });

  it('says what each campaign needs', () => {
    expect(statusOf(at('which-box')).text).toBe('Running low');
    expect(runningLow(at('light-as-air'))).toBe(false);
    expect(noteOn(at('kids-range'), now)).toBe('Four questions to approve');
    expect(noteOn(at('trail-shoe-story'), now)).toBe('You paused it on Monday');
    expect(noteOn(at('talk-to-runners'), now)).toBe('Starts January 12');
    expect(noteOn(at('summer-run'), now)).toBe('$150 went back to your wallet');
  });
});

describe('moving money', () => {
  it('counts card money now and bank money when it arrives', () => {
    const paid = { id: 'p', kind: 'added', amount: 50_000 } as const;
    const card = act.moneyIn(b, { ...paid, by: 'card' }, now);
    expect(readyToSpend(card)).toBe(240_000);
    expect(readyToSpend(act.moneyIn(card, { ...paid, by: 'card' }, now))).toBe(240_000);
    const bank = act.moneyIn(b, { ...paid, by: 'bank', coming: true }, now);
    expect(readyToSpend(bank)).toBe(190_000);
    adds(bank);
    const arrived = act.moneyIn(bank, { ...paid, by: 'bank' }, now);
    expect(readyToSpend(arrived)).toBe(240_000);
    expect(arrived.entries.find((e) => e.kind === 'refund')!.coming).toBe(true);
    expect(readyToSpend(act.moneyFailed(bank, { ...paid, by: 'bank' }, now))).toBe(190_000);
  });

  it('gives a campaign only money that is there', () => {
    const given = act.giveTo(b, 'which-box', 10_000, now)!;
    expect(readyToSpend(given)).toBe(180_000);
    expect(leftIn(at('which-box', given))).toBe(21_625);
    adds(given);
    expect(act.giveTo(b, 'which-box', 190_001, now)).toBeNull();
    expect(act.giveTo(b, 'summer-run', 10_000, now)).toBeNull();
    expect(act.giveTo(b, 'nothing', 10_000, now)).toBeNull();
  });

  it('starts an empty campaign again once it can pay someone', () => {
    expect(at('back-to-school', act.giveTo(b, 'back-to-school', 100, now)!).status).toBe('empty');
    expect(at('back-to-school', act.giveTo(b, 'back-to-school', 10_000, now)!).status).toBe('running');
  });

  it('asks for a top-up only when it’s low, switched on and has a card, and gives up after one fails', () => {
    const on = { ...b, auto: { on: true, below: 200_000 } };
    expect([on, { ...on, auto: { on: true, below: 185_000 } }, { ...on, auto: { on: false, below: 200_000 } }, { ...on, card: null }].map(act.runsLow)).toEqual([true, false, false, false]);
    const failed = act.moneyFailed(on, { id: 't', kind: 'topped-up', by: 'card', amount: act.topUpBy }, now);
    expect([failed.auto.on, readyToSpend(failed)]).toEqual([false, 190_000]);
  });

  it('gives back what nobody was promised when a campaign ends', () => {
    const ended = act.stop(b, 'light-as-air', now)!;
    expect(at('light-as-air', ended)).toMatchObject({ status: 'finished', returned: 137_500 });
    expect(leftIn(at('light-as-air', ended))).toBe(5875);
    expect(freeIn(at('light-as-air', ended))).toBe(0);
    adds(ended);
    expect(act.stop(ended, 'light-as-air', now)).toBeNull();
    expect(at('talk-to-runners', act.stop(b, 'talk-to-runners', now)!)).toMatchObject({ status: 'cancelled', returned: 250_000 });
  });

  it('sends spare money home once', () => {
    const out = act.takeOut(b, now)!;
    expect(whereMoneyIs(out)).toMatchObject({ ready: 0, back: 215_000 });
    adds(out);
    expect(act.takeOut(out, now)).toBeNull();
    const failed = act.refundFailed(out, out.entries.at(-1)!.id);
    expect(whereMoneyIs(failed)).toMatchObject({ ready: 190_000, back: 25_000 });
  });
});

describe('running a campaign', () => {
  it('starts and pauses', () => {
    const live = act.start(b, 'try-our-website', now)!;
    expect(at('try-our-website', live).status).toBe('running');
    expect(at('try-our-website', act.pause(live, 'try-our-website', now)!).status).toBe('paused');
    expect(act.start(b, 'back-to-school', now)).toBeNull();
    expect(act.start(b, 'winter-colors', now)).toBeNull();
    expect(act.pause(b, 'talk-to-runners', now)).toBeNull();
    expect(at('talk-to-runners', act.start(b, 'talk-to-runners', now)!).plan.starts).toBe('2026-12-24');
  });

  it('keeps up with the calendar', () => {
    expect(act.keepUp(b, now)).toBe(b);
    const later = act.keepUp(b, addDays(now, 19));
    expect(at('talk-to-runners', later).status).toBe('running');
    const end = act.keepUp(b, addDays(now, 31));
    expect(at('light-as-air', end).status).toBe('finished');
    adds(end);
  });

  it('takes a campaign back with its money', () => {
    const back = act.takeBack(b, 'winter-colors', now)!;
    expect(at('winter-colors', back)).toMatchObject({ status: 'draft', budget: 0 });
    expect(readyToSpend(back)).toBe(390_000);
    adds(back);
    expect(act.takeBack(b, 'light-as-air', now)).toBeNull();
  });
});

describe('making a campaign', () => {
  it('never leaves more than one untouched draft', () => {
    const once = act.newDraft(b, now);
    const twice = act.newDraft(once, now);
    expect(twice.campaigns.length).toBe(b.campaigns.length + 1);
    const typed = act.edit(twice, twice.campaigns[0]!.id, { name: 'X' })!;
    expect(act.newDraft(typed, now).campaigns.length).toBe(b.campaigns.length + 2);
  });

  it('sets the money aside when it is sent', () => {
    const d = withDraft();
    const sent = act.send(d.b, d.id, now)!;
    expect(at(d.id, sent)).toMatchObject({ status: 'checking', budget: 100_000 });
    expect(readyToSpend(sent)).toBe(90_000);
    adds(sent);
    expect(act.send(sent, d.id, now)).toBeNull();
  });

  it('will not send without enough money', () => {
    const d = withDraft(readyPlan({ budget: 250_000 }));
    expect(act.send(d.b, d.id, now)).toBeNull();
    expect(act.shortBy(d.b, at(d.id, d.b))).toBe(60_000);
    expect(act.sendProblem(d.b, at(d.id, d.b), now)?.step).toBe(6);
  });

  it('finds everything that is missing, in order', () => {
    const steps = (change: Partial<Plan>) => problemsWith(readyPlan(change), 25, now).map((p) => p.step);
    expect(problemsWith(readyPlan(), 25, now)).toEqual([]);
    expect(problemsWith(blankPlan(now), 25, now).map((p) => p.step)).toEqual([1, 2, 4]);
    expect(steps({ captions: false })).toEqual([2]);
    expect(steps({ file: { name: 'a.png', video: false }, captions: false })).toEqual([]);
    expect(steps({ pay: [0, 0, 0, 0] })).toEqual([5]);
    expect(steps({ questions: [question('open', 'Why?', [], true)] })).toEqual([5]);
    expect(steps({ budget: 100 })).toEqual([6]);
    expect(steps({ starts: '2026-12-23' })).toEqual([6]);
  });

  it('checks questions before they can be approved', () => {
    expect(questionProblem(question('fact', 'Which?', ['A', '']))).toMatch('every answer');
    expect(questionProblem(question('pick', 'Which?', ['Same', ' same ']))).toMatch('the same');
    expect(questionProblem(question('open', '  '))).toMatch('Write');
    for (const q of draftQuestions({ name: 'Strido' })) expect([q.ok, questionProblem(q)]).toEqual([false, null]);
    expect(putAnotherWay(putAnotherWay('What’s the sole made from?')!)).toBe('What’s the sole made from?');
    expect(putAnotherWay('Something else')).toBeNull();
  });

  it('works out dates and people', () => {
    const plan = readyPlan({ starts: '2027-01-11', ends: '2027-02-08', budget: 250_000, daily: 0 });
    expect(daysLong(plan)).toBe(29);
    expect(eachCosts(plan.pay, 25)).toBe(500);
    expect(mostPeople(plan, 25)).toBe(500);
    expect(mostPeople({ ...plan, most: 100 }, 25)).toBe(100);
    expect(daysNeeded({ ...plan, daily: 10_000 }, 25)).toBe(25);
    expect(dateProblem({ ...plan, ends: '2027-01-10' }, now)).toMatch('before it starts');
    expect(dateProblem({ ...plan, starts: '2026-12-01' }, now, true)).toBeNull();
    for (const { seconds, reward } of rewardByLength) expect(sum(payByLength[seconds])).toBe(reward);
  });

  it('refuses the wrong kind of file', () => {
    expect(fileProblem({ name: 'ad.MP4', size: 5 })).toBeNull();
    expect(fileProblem({ name: 'ad.exe', size: 5 })).toMatch('won’t work');
    expect(fileProblem({ name: 'ad.mov', size: 3e8 })).toMatch('too big');
  });
});

describe('changing a campaign that is already running', () => {
  const edited = (change: Partial<Plan>) => act.edit(b, 'light-as-air', change)!;

  it('leaves the live version alone until it is sent', () => {
    const e = edited({ name: 'New name', pay: [100, 100, 100, 100] });
    expect(at('light-as-air', e).plan).toBe(at('light-as-air').plan);
    expect(at('light-as-air', act.discardEdit(e, 'light-as-air')).edit).toBeUndefined();
  });

  it('uses new rewards for new people, and keeps old deals', () => {
    const sent = act.send(edited({ pay: [100, 100, 100, 100], budget: 520_000 }), 'light-as-air', now)!;
    expect(at('light-as-air', sent)).toMatchObject({ status: 'running', budget: 520_000 });
    expect(at('light-as-air', sent).plan.pay).toEqual([100, 100, 100, 100]);
    expect(spentOn(at('light-as-air', sent))).toBe(356_625);
    expect(at('light-as-air', sent).waiting).toBeUndefined();
    adds(sent);
  });

  it('has new words checked while the old ones carry on', () => {
    const sent = act.send(edited({ name: 'Lighter than air' }), 'light-as-air', now)!;
    expect(at('light-as-air', sent)).toMatchObject({ status: 'running', plan: { name: 'Light as air' }, waiting: { name: 'Lighter than air' } });
    expect(noteOn(at('light-as-air', sent), now)).toMatch('being checked');
  });

  it('cannot take back money that is spent or promised', () => {
    expect(act.send(edited({ budget: 300_000 }), 'light-as-air', now)).toBeNull();
    const least = act.leastBudget(at('light-as-air'));
    expect(least).toBe(362_500);
    const sent = act.send(edited({ budget: 400_000 }), 'light-as-air', now)!;
    expect(readyToSpend(sent)).toBe(290_000);
    adds(sent);
  });
});

describe('questions, groups and reports', () => {
  it('swaps in a better question', () => {
    const next = act.answerSuggestion(b, 'cost', 'new')!;
    expect(at('back-to-school', next).plan.questions[0]!.text).toBe('Is it more or less than $100?');
    expect(at('back-to-school', act.answerSuggestion(b, 'cost', 'old')!).plan).toBe(at('back-to-school').plan);
    expect(act.answerSuggestion(b, 'made', 'new')).toBeNull();
  });

  it('guesses the size of a group', () => {
    expect(sizeOf(anyone)).toBe(48_200);
    expect(sizeOf({ ...anyone, places: ['South'] })).toBeLessThan(sizeOf({ ...anyone, places: ['South', 'West'] }));
    expect(sizeOf({ ...anyone, likes: ['Food'] })).toBeLessThan(sizeOf({ ...anyone, likes: ['Food', 'Tech'] }));
    expect(sameGroup({ ...anyone, likes: ['Food', 'Tech'] }, { ...anyone, likes: ['Tech', 'Food'] })).toBe(true);
    expect(groupWords({ ...anyone, to: 54, likes: ['Running', 'Outdoors'] })).toBe('18 to 54, anywhere in the US, into running and outdoors');
  });

  it('reports what happened', () => {
    expect(funnel(at('light-as-air')).map((f) => f.people)).toEqual([1640, 1430, 1204, 1150, 880]);
    expect(funnel(at('which-box')).map((f) => f.name)).toEqual(['Started', 'Looked', 'Picked one']);
    const month = rows(b, toMonth(now));
    expect(sum(month.map((r) => r.Spent))).toBe(495_000);
    expect(lesson(rows(b), 'Cost per person', '')).toBe('“Back to school” was cheapest, but look at its stars before you copy it.');
    expect(lesson(rows(b), 'Spent', 'since August')).toBe('You’ve spent $10,800 since August, with our fee included.');
    expect(lesson(month, 'Stars', '')).toBe('“Light as air” gets 3.9 out of 5.');
    expect(lesson([], 'Stars', '')).toMatch('None');
  });

  it('starts a new business with nothing', () => {
    const fresh = newBusiness('Acme', 'a@acme.example');
    expect(whereMoneyIs(fresh)).toEqual({ ready: 0, campaigns: 0, held: 0, back: 0 });
    expect(rows(fresh)).toEqual([]);
    expect(act.keepUp(fresh, now)).toBe(fresh);
  });

  it('reads typed amounts', () => {
    expect(['500', '$1,250.50', '.5', ' 10 '].map(readMoney)).toEqual([50_000, 125_050, 50, 1000]);
    expect(['', 'abc', '1.234', '-5', '1e3'].map(readMoney)).toEqual([null, null, null, null, null]);
  });
});

describe('files to save', () => {
  it('makes spreadsheets that are safe to open', () => {
    expect(toCsv([['a,b', 'say "hi"'], ['=1+1', '-$5.00']])).toBe('\uFEFF"a,b","say ""hi"""\r\n\'=1+1,-$5.00\r\n');
    expect(toCsv(campaignTable(at('light-as-air')))).toContain('Watched,1430,$0.50,$715.00');
  });

  it('makes a PDF with correct positions', () => {
    const file = toPdf({ title: '“Light” (100%)', notes: ['Hé’s'], table: Array.from({ length: 80 }, (_, i) => [`Row ${i}`, '$1.00']), columns: [56, 460] });
    expect(file).toContain('/Count 3');
    expect(file).toContain('\\223Light\\224 \\(100%\\)');
    const starts = [...file.matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
    starts.forEach((s, i) => expect(file.slice(s).startsWith(`${i + 1} 0 obj`)).toBe(true));
    expect([...file].every((letter) => letter.charCodeAt(0) < 128)).toBe(true);
    expect(toDay(now)).toBe('2026-12-24');
  });
});

describe('what our own staff decide', () => {
  const now = new Date(2026, 11, 25, 10);
  const b = strido(now);
  const id = 'winter-colors';
  const status = (x: typeof b | null) => x?.campaigns.find((c) => c.id === id);

  it('an approved campaign waits for its first day', () => {
    expect(status(act.approve(b, id, now))?.status).toBe('scheduled');
    expect(act.approve(b, 'kids-range', now)).toBeNull();
    expect(act.approve({ ...b, checks: { ...b.checks, passed: null } }, id, now)).toBeNull();
  });

  it('sending back or refusing returns every cent', () => {
    for (const next of [act.sendBack(b, id, 'Show the lab test', now), act.refuse(b, id, 'Not allowed', now)]) {
      expect(readyToSpend(next!) - readyToSpend(b)).toBe(200_000);
      expect(status(next)?.budget).toBe(0);
    }
    expect(status(act.sendBack(b, id, 'Show the lab test', now))).toMatchObject({ status: 'changes', fix: 'Show the lab test' });
    expect(act.sendBack(b, id, '  ', now)).toBeNull();
  });

  it('a change to a running ad only goes live when it’s approved', () => {
    const c = b.campaigns.find((x) => x.id === 'light-as-air')!;
    const waiting = { ...b, campaigns: b.campaigns.map((x) => (x === c ? { ...c, waiting: { ...c.plan, about: 'New words', pay: [1, 1, 1, 1] as const } } : x)) };
    const yes = act.approve(waiting, c.id, now)!.campaigns.find((x) => x.id === c.id)!;
    expect(yes.plan.about).toBe('New words');
    expect(yes.plan.pay).toEqual(c.plan.pay);
    expect(yes.waiting).toBeUndefined();
    const no = act.sendBack(waiting, c.id, 'Prove it', now)!.campaigns.find((x) => x.id === c.id)!;
    expect(no.plan.about).toBe(c.plan.about);
    expect(no.edit?.about).toBe('New words');
    expect(readyToSpend(act.refuse(waiting, c.id, '', now)!)).toBe(readyToSpend(b));
  });
});

describe('caption files', () => {
  it('reads both usual kinds, and says when it isn’t one', () => {
    const srt = '\uFEFF1\r\n00:00:05,250 --> 00:00:07,000\r\n<i>It’s made from</i>\r\nold bottles.\r\n\r\n2\r\n00:00:00,000 --> 00:00:02,000\r\nMeet our shoe.\r\n';
    expect(readCaptions(srt)).toEqual([{ at: 0, text: 'Meet our shoe.' }, { at: 5.3, text: 'It’s made from old bottles.' }]);
    expect(readCaptions('WEBVTT\n\n00:03.500 --> 00:05.000 align:start\nHello')).toEqual([{ at: 3.5, text: 'Hello' }]);
    expect(readCaptions('just some words')).toBeNull();
    expect(captionAt([{ at: 2, text: 'a' }, { at: 4, text: 'b' }], 1)).toBe('');
    expect(captionAt([{ at: 2, text: 'a' }, { at: 4, text: 'b' }], 4.2)).toBe('b');
  });
});
