import { ranks } from '@/data/ranks';
import * as actions from './actions';
import type { Change } from './actions';
import { jobs, switches } from './jobs';
import { roles } from './staff';
import { topics, type Rules } from './types';

/** Every change the server will make when staff ask for it. Anything that isn't on this list can't be done from outside. */
const makers = {
  pausePayouts: actions.pausePayouts,
  lookedAtEmail: actions.lookedAtEmail,
  judgeId: actions.judgeId,
  reply: actions.reply,
  judgeAnswer: actions.judgeAnswer,
  giveMessage: actions.giveMessage,
  giveQueue: actions.giveQueue,
  judgeBusiness: actions.judgeBusiness,
  stopClient: actions.stopClient,
  judgeAd: actions.judgeAd,
  stopAd: actions.stopAd,
  pauseQuestion: actions.pauseQuestion,
  sendPayouts: actions.sendPayouts,
  holdPayout: actions.holdPayout,
  askForNumber: actions.askForNumber,
  matchMoney: actions.matchMoney,
  correct: actions.correct,
  judgeCase: actions.judgeCase,
  settleDispute: actions.settleDispute,
  proposeRules: actions.proposeRules,
  agree: actions.agree,
  dropProposal: actions.dropProposal,
  flipSwitch: actions.flipSwitch,
  flipJob: actions.flipJob,
  setSure: actions.setSure,
  setCap: actions.setCap,
  setRole: actions.setRole,
  addStaff: actions.addStaff,
  removeStaff: actions.removeStaff,
  /** For ads and messages that still live in one browser. It can only write a line under the name of whoever asked. */
  wrote: actions.wrote,
};
export type CommandName = keyof typeof makers;
type Maker = (...args: never[]) => Change;

/** The same functions, but each change also remembers how to ask the server for it. */
const commands = Object.fromEntries((Object.entries(makers) as [CommandName, Maker][]).map(([name, make]) => [name, (...args: never[]): Change => ({ ...make(...args), call: { name, args } })])) as typeof makers;

export const {
  pausePayouts, lookedAtEmail, judgeId, judgeAnswer, reply, giveMessage, giveQueue, judgeBusiness, stopClient, judgeAd, stopAd, pauseQuestion, sendPayouts, holdPayout, askForNumber,
  matchMoney, correct, judgeCase, settleDispute, proposeRules, agree, dropProposal, flipSwitch, flipJob, setSure, setCap, setRole, addStaff, removeStaff, wrote,
} = commands;

type Test = (value: unknown) => boolean;
const text = (most: number): Test => (v) => typeof v === 'string' && v.length <= most;
const id = text(80);
const words = text(2000);
const flag: Test = (v) => typeof v === 'boolean';
const whole: Test = (v) => Number.isSafeInteger(v);
const one = (all: readonly string[]): Test => (v) => typeof v === 'string' && all.includes(v);
const many = (test: Test, most: number): Test => (v) => Array.isArray(v) && v.length <= most && v.every(test);
const maybe = (test: Test): Test => (v) => v === undefined || v === null || test(v);

const verdict = one(['yes', 'more', 'no']);
const area = one(['people', 'businesses', 'ads', 'money', 'safety', 'rules', 'staff']);
const queue = one(['payouts', 'ads', 'answers', 'messages', 'ids', 'disputes', 'businesses', 'fraud']);
const role = one(Object.keys(roles));

const isRules: Test = (v) => {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<keyof Rules, unknown>;
  const numbers = (n: number): Test => (x) => many(whole, n)(x) && (x as unknown[]).length === n;
  return (
    numbers(6)(r.scores) && numbers(5)(r.weights) && numbers(6)(r.lengths) && [r.fee, r.first, r.later, r.bonus, r.age].every((n) => whole(n) && (n as number) >= 0) &&
    (r.discount === null || one(['spend', 'run', 'rank'])(r.discount)) && many(text(60), 300)(r.countries) && (r.room === null || whole(r.room))
  );
};

/** What each command has to be given. Requests come from outside, so nothing about them is taken on trust. */
const shapes: Record<CommandName, Test[]> = {
  pausePayouts: [id, flag, words],
  lookedAtEmail: [id],
  judgeId: [id, verdict],
  reply: [id, words],
  judgeAnswer: [id, one(['yes', 'no']), maybe(words)],
  giveMessage: [id, id],
  giveQueue: [queue, text(40), maybe(id)],
  judgeBusiness: [id, verdict, maybe(words)],
  stopClient: [id, flag],
  judgeAd: [id, verdict, words, whole],
  stopAd: [id, flag],
  // A campaign's id and a question's id, together.
  pauseQuestion: [text(160), flag],
  sendPayouts: [many(id, 500)],
  holdPayout: [id, flag],
  askForNumber: [id],
  matchMoney: [text(120)],
  correct: [id, whole, text(120), text(120), words],
  judgeCase: [id, one(['pause', 'id', 'fine']), many(text(120), 200)],
  settleDispute: [id, whole, one(['business', 'us']), words],
  proposeRules: [one(['ranks', 'prices', 'platform']), isRules, (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v), () => true],
  agree: [id],
  dropProposal: [id],
  flipSwitch: [one(switches.map((s) => s.id)), flag],
  flipJob: [one(jobs.map((j) => j.id)), flag],
  setSure: [one(jobs.map((j) => j.id)), whole],
  setCap: [whole],
  setRole: [id, role],
  addStaff: [text(40), text(120), text(40), role],
  removeStaff: [id],
  wrote: [area, text(200), words, one(topics)],
};

/** Turns a request from outside back into a change, or null when it isn't one we know. */
export function commandFrom(name: unknown, args: unknown): Change | null {
  if (typeof name !== 'string' || !Object.hasOwn(shapes, name) || !Array.isArray(args)) return null;
  const known = name as CommandName;
  const shape = shapes[known];
  if (args.length > shape.length || !shape.every((test, i) => test(args[i]))) return null;
  // JSON has no undefined, and a missing value should mean the same as leaving it out.
  const clean = args.map((v, i) => (v === null && known !== 'giveQueue' && i === shape.length - 1 ? undefined : v));
  if (known === 'proposeRules') clean[3] = ranks.map((r) => r.name);
  return (makers[known] as (...a: unknown[]) => Change)(...clean);
}
