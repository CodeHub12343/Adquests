import { addDays, daysBetween, fromDay, toDay } from '@/lib/dates';
import { newId } from '@/lib/newId';
import { sum, type Cents } from '@/lib/money';
import { anyone } from './audience';
import { eachCosts, enoughFor, rewardOf, setAside } from './money';
import { lengths, type AnswerKind, type Kind, type Length, type Pay, type Plan, type Question } from './types';

export const stepNames = ['What and why', 'The ad', 'Who sees it', 'Questions', 'Rewards', 'Budget', 'Check'] as const;

export const goals: { name: string; kind: Kind }[] = [
  { name: 'If they remember it', kind: 'Video ad' },
  { name: 'What they think of it', kind: 'Product review' },
  { name: 'Which one they prefer', kind: 'Side-by-side test' },
  { name: 'If a new idea works', kind: 'New idea test' },
  { name: 'How they use it', kind: 'App test' },
];

/** SAMPLE: the starting rewards on the public price list, split between the steps. */
export const payByLength: Record<Length, Pay> = {
  5: [25, 25, 0, 0],
  10: [25, 50, 25, 0],
  20: [50, 100, 50, 100],
  30: [50, 100, 50, 200],
  45: [100, 150, 100, 250],
  60: [100, 200, 300, 400],
};

/** The suggested pay for a length, split the same way when the owner changes the total. The last step takes the odd cents. */
export function usualPay(length: Length, suggested: readonly Cents[]): Pay {
  const usual = payByLength[length];
  const total = suggested[lengths.indexOf(length)] ?? rewardOf(usual);
  const pay = usual.map((p) => Math.floor((p * total) / rewardOf(usual) / 5) * 5);
  pay[usual.findLastIndex((p) => p > 0)]! += total - sum(pay);
  return pay as unknown as Pay;
}

export const payPresets: { name: string; pay: Pay }[] = [
  { name: 'A quick look', pay: [25, 50, 25, 0] },
  { name: 'A good answer', pay: [50, 100, 50, 200] },
  { name: 'A proper review', pay: [100, 200, 300, 400] },
  { name: 'An interview', pay: [500, 1000, 1000, 2500] },
];

export const budgets: Cents[] = [100, 250, 500, 1000, 1500, 2500, 5000, 7500, 10_000, 25_000, 50_000, 100_000].map((dollars) => dollars * 100);

export const question = (kind: AnswerKind, text = '', answers: string[] = [], ok = false): Question => ({ id: newId(), kind, text, answers, right: 0, ok });

/** Answers to start from when someone picks how a question is answered. */
export const emptyAnswers: Record<AnswerKind, string[]> = { fact: ['', '', ''], pick: ['', ''], stars: [], open: [] };

export const blankPlan = (now: Date): Plan => ({
  name: '',
  about: '',
  goal: 0,
  kind: 'Video ad',
  file: null,
  seconds: 30,
  captions: false,
  audience: anyone,
  know: ['Age group', 'Region'],
  questions: [],
  pay: payByLength[30],
  budget: 150_000,
  daily: 25_000,
  most: 0,
  starts: toDay(addDays(now, 14)),
  ends: toDay(addDays(now, 42)),
});

/** SAMPLE: fills the builder in one go, for trying it out. */
export const examplePlan = (now: Date): Plan => ({
  ...blankPlan(now),
  name: 'Strido Trail 2',
  about: 'A trail shoe that grips on wet rock. The sole is made from old tires.',
  file: { name: 'trail-2-final.mp4', video: true },
  captions: true,
  audience: { ...anyone, to: 54, likes: ['Running', 'Outdoors'] },
  questions: [
    question('fact', 'What’s the sole made from?', ['Old tires', 'Cork', 'Leather']),
    question('fact', 'Where does it grip best?', ['On wet rock', 'On ice', 'On sand']),
    question('stars', 'How many stars would you give it?'),
    question('open', 'What would stop you buying it?'),
  ],
});

/** Three plain questions to start from without the AI. Only the name is used, so nothing about the product is made up. */
export function draftQuestions({ name }: Pick<Plan, 'name'>): Question[] {
  return [
    question('fact', 'What was the ad for?', [name.trim() || 'Your product', 'A phone plan', 'A trip abroad']),
    question('stars', 'How many stars would you give it?'),
    question('open', 'What would stop you buying it?'),
  ];
}

const twoWays = [
  ['What’s the sole made from?', 'What did they recycle to make the sole?'],
  ['Where does it grip best?', 'What kind of ground is it made for?'],
  ['How many stars would you give it?', 'Would you want one? Give it a star rating.'],
  ['What would stop you buying it?', 'What’s missing for you?'],
  ['What was the ad for?', 'What were they showing you?'],
];

/** SAMPLE: another way to ask the same thing, for a computer with no AI connected. Null when we haven't got one. */
export function putAnotherWay(text: string): string | null {
  const pair = twoWays.find((p) => p.includes(text));
  return pair?.find((p) => p !== text) ?? null;
}

/** What stops a question being approved, or null when it's ready. */
export function questionProblem(q: Question): string | null {
  if (!q.text.trim()) return 'Write the question first';
  if (q.kind !== 'fact' && q.kind !== 'pick') return null;
  const answers = q.answers.map((a) => a.trim().toLowerCase());
  if (answers.some((a) => !a)) return 'Fill in every answer first';
  return new Set(answers).size < answers.length ? 'Two of the answers are the same' : null;
}

/** Rewards nobody could earn, because no question goes with that step. */
function unpayable({ pay, questions }: Plan): string | null {
  const has = (...wanted: AnswerKind[]) => questions.some((q) => wanted.includes(q.kind));
  if (pay[1] > 0 && !has('fact', 'pick')) return 'There’s nothing to answer yet. Add a question with choices, or set “Answer” to $0';
  if (pay[2] > 0 && !has('stars')) return 'There’s nothing to rate yet. Add a star question, or set “Rate” to $0';
  if (pay[3] > 0 && !has('open')) return 'Nobody can say more yet. Add a question people answer in their own words, or set “Say more” to $0';
  return null;
}

export type Problem = { step: number; text: string };

export const toApprove = (plan: Plan) => plan.questions.filter((q) => !q.ok).length;

/** Everything that has to be fixed before the campaign can be sent, in step order. */
export function problemsWith(plan: Plan, fee: number, now: Date, alreadyRunning = false): Problem[] {
  const found: Problem[] = [];
  const add = (step: number, text: string | null | false) => text && found.push({ step, text });
  const left = toApprove(plan);
  add(1, !plan.name.trim() && 'Give it a name first');
  add(2, !plan.file && 'Add your ad first');
  add(2, plan.file?.video === true && plan.file.seconds !== undefined && lengthFor(plan.file.seconds) !== plan.seconds && `Your video’s ${Math.round(plan.file.seconds)} seconds long, so pick ${lengthFor(plan.file.seconds)}`);
  add(2, plan.file?.video === true && plan.file.id !== undefined && !plan.said?.length && 'Write the captions first');
  add(2, plan.file?.video === true && !plan.captions && 'Check the captions first');
  add(4, !plan.questions.length && 'Ask at least one question');
  add(4, left > 0 && (left === 1 ? 'One question still needs your OK' : `${left} questions still need your OK`));
  add(5, rewardOf(plan.pay) === 0 && 'Pay people something');
  add(5, rewardOf(plan.pay) > 0 && plan.pay[0] === 0 && 'Pay something for watching, so everyone earns');
  add(5, plan.questions.length > 0 && unpayable(plan));
  add(6, dateProblem(plan, now, alreadyRunning));
  add(6, rewardOf(plan.pay) > 0 && plan.budget < setAside(plan.pay, fee) && 'That’s not enough for one person');
  return found;
}

export function dateProblem({ starts, ends }: Plan, now: Date, alreadyRunning = false): string | null {
  if (!starts || !ends) return 'Pick both dates';
  if (ends < starts) return 'It ends before it starts. Check the dates';
  if (!alreadyRunning && starts < toDay(now)) return 'It can’t start in the past';
  return ends < toDay(now) ? 'It can’t end in the past' : null;
}

/** The most people who can take part, from the money and the limit on people. */
export const mostPeople = ({ budget, pay, most }: Plan, fee: number) => {
  const can = enoughFor(budget, pay, fee);
  return most ? Math.min(most, can) : can;
};

export const daysLong = ({ starts, ends }: Plan) => daysBetween(fromDay(starts), fromDay(ends)) + 1;

/** How many days it takes to reach everyone at the daily limit. */
export const daysNeeded = (plan: Plan, fee: number) => (plan.daily ? Math.ceil((mostPeople(plan, fee) * eachCosts(plan.pay, fee)) / plan.daily) : 1);

const acceptable = /\.(mp4|mov|jpe?g|png)$/i;
const biggest = 200 * 1024 * 1024;

export function fileProblem({ name, size }: { name: string; size: number }): string | null {
  if (!acceptable.test(name)) return 'That kind of file won’t work. Use MP4, MOV, JPG or PNG';
  return size > biggest ? 'That file’s too big. The most is 200 MB' : null;
}

/** The ad length a video counts as. A second over is fine, because few videos stop exactly on time. */
export const lengthFor = (seconds: number): Length | null => (seconds < 3 ? null : (lengths.find((l) => seconds <= l + 1) ?? null));
export const fits = (seconds: number) => lengthFor(seconds) !== null;

export const isVideo = (name: string) => /\.(mp4|mov)$/i.test(name);
