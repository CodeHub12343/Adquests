import { workingPlan } from '@/features/business/actions';
import { draftQuestions, putAnotherWay, question, questionProblem } from '@/features/business/plan';
import { mayDo } from '@/features/business/team';
import type { Campaign, Plan, Question } from '@/features/business/types';
import { brand } from '@/lib/brand';
import { businessOf } from '../businesses';
import type { Db } from '../db';
import { readName } from '../planCheck';
import { Refused, type Body } from '../refused';
import { askAi, type NoAnswer } from './ask';
import { field, line, listOf, onlyWords, plain, quoted, shapeOf } from './words';

const longestQuestion = 120;
const longestAnswer = 60;

const system = `You write questions for ${brand}. People watch a business's ad, then answer questions about it. The business reads every question you write and approves it before anyone sees it.

You are given what the business wrote about its ad, and the ad's captions when there are any. Write:
- one to three questions with a right answer, in "facts". Each checks something the ad really says.
- one question to answer with stars, in "stars".
- one open question to answer in their own words, in "open". It should be as easy to criticize as to praise.

For each fact, give three short answers with exactly one right, the place of the right one counting from 0, and in "quote" the exact words from the material that prove it, copied letter for letter. If the material doesn't say something, don't ask about it, and never add facts, numbers or claims of your own. The two wrong answers must clearly be wrong, must be believable, and must not name a real company.

Use plain, friendly words, as you'd ask a friend. Questions are at most ${longestQuestion} characters and answers at most ${longestAnswer}. Write in the language of the material.

${onlyWords}`;

const fact = shapeOf({ text: { type: 'string' }, answers: listOf({ type: 'string' }), right: { type: 'integer' }, quote: { type: 'string' } });
const shape = shapeOf({ facts: listOf(fact), stars: { type: 'string' }, open: { type: 'string' } });

type Material = Pick<Plan, 'name' | 'about' | 'said'>;
const sentencesOf = (text: string) => text.split(/[.!?\n]+/).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 4);
const allOf = ({ about, said }: Material) => [about, ...(said ?? []).map((l) => l.text)].join('\n');

/** SAMPLE: takes the end off a sentence and asks for it back, so it can only ever ask about what's written. */
function pretendWriting(m: Material) {
  const lines = [...new Set(sentencesOf(allOf(m)))];
  const cut = lines.map((s) => ({ s, start: s.split(/\s+/).slice(0, -2).join(' '), end: s.split(/\s+/).slice(-2).join(' ') }));
  const facts = cut.slice(0, 2).map(({ s, start, end }) => ({ text: `Finish the line: “${start}…”`, answers: [end, ...new Set([...cut.filter((x) => x.end !== end).map((x) => x.end), 'It didn’t say', 'Nobody knows'])].slice(0, 3), right: 0, quote: s }));
  return { facts, stars: 'How many stars would you give it?', open: 'What would stop you buying it?' };
}

/** Whether the business really said this. The quote has to be theirs, and the right answer has to come from it. */
export function proven(source: string, quote: string, answer: string): boolean {
  const said = plain(quote);
  if (said.split(' ').length < 2 || !` ${plain(source)} `.includes(` ${said} `)) return false;
  const inQuote = new Set(said.split(' '));
  const words = plain(answer).split(' ');
  const numbers = words.filter((w) => /\d/.test(w));
  return numbers.every((n) => inQuote.has(n)) && words.some((w) => (w.length > 2 || /\d/.test(w)) && inQuote.has(w));
}

/** Keeps the questions that hold up. A fact we can't find in the business's own words is dropped. */
export function readQuestions(data: unknown, m: Material): Question[] | null {
  const source = `${m.name}\n${allOf(m)}`;
  const facts = field(data, 'facts');
  const kept = (Array.isArray(facts) ? facts : []).slice(0, 3).flatMap((f): Question[] => {
    const [text, quote, right, given] = [line(field(f, 'text'), longestQuestion), field(f, 'quote'), field(f, 'right'), field(f, 'answers')];
    const answers = (Array.isArray(given) ? given : []).map((a) => line(a, longestAnswer));
    if (!text || typeof quote !== 'string' || answers.length !== 3 || answers.includes(null) || !Number.isInteger(right)) return [];
    const answer = answers[right as number];
    if (!answer || !proven(source, quote, answer)) return [];
    const q = { ...question('fact', text, answers as string[]), right: right as number };
    return questionProblem(q) ? [] : [q];
  });
  const usual = draftQuestions(m);
  const other = (kind: 'stars' | 'open') => question(kind, line(field(data, kind), longestQuestion) ?? usual.find((q) => q.kind === kind)!.text);
  // With nothing to go on, the only safe thing to check is what the ad was for.
  return [...(kept.length ? kept : [usual[0]!]), other('stars'), other('open')];
}

/** Their own campaign, if writing it is their job. */
async function theirPlan(db: Db, userId: string, id: unknown): Promise<{ business: string; plan: Plan }> {
  const a = await businessOf(db, userId);
  if (!a?.joined || a.checks.refused) throw new Refused(403, 'Finish setting up your business first.');
  if (!mayDo(a.role, 'make')) throw new Refused(403, 'Your job here doesn’t include that.', 'role');
  const [c] = await db.query<{ data: Campaign }>('select data from campaigns where id = $1 and business_id = $2', [readName(id), a.id]);
  if (!c) throw new Refused(404, 'We can’t find that campaign.');
  return { business: a.id, plan: workingPlan(c.data) };
}

export type Written = { questions: Question[] } | { why: NoAnswer };

/** Drafts only. The business has to approve each one before it's asked, and a change to any of them needs approving again. */
export async function writeQuestions(db: Db, userId: string, body: Body, now: Date): Promise<Written> {
  const { business, plan } = await theirPlan(db, userId, body.campaign);
  const got = await askAi(db, {
    job: 'writing',
    who: `business:${business}`,
    now,
    system,
    words: [quoted('name', plan.name), quoted('about', plan.about), plan.said?.length ? quoted('captions', plan.said.map((l) => l.text).join('\n')) : ''].filter(Boolean).join('\n'),
    shape,
    most: 6000,
    effort: 'medium',
    wait: 60,
    pretend: () => pretendWriting(plan),
    read: (data) => readQuestions(data, plan),
  });
  return got.ok ? { questions: got.data } : { why: got.why };
}

const rewordSystem = `You help a business ask a question in a different way. Write one new version of the question that means exactly the same, in plain, friendly words and in the same language. When answers are given, every one of them must still fit the new question, and the same one must still be right. Don't give the answer away, and don't add any facts. It can be at most ${longestQuestion} characters.

${onlyWords}`;

export type Reworded = { text: string } | { why: NoAnswer };

export async function reword(db: Db, userId: string, body: Body, now: Date): Promise<Reworded> {
  const { business, plan } = await theirPlan(db, userId, body.campaign);
  const id = readName(body.question);
  const q = plan.questions.find((x) => x.id === id);
  if (!q?.text.trim()) throw new Refused(400, 'Write the question first.');
  const got = await askAi(db, {
    job: 'writing',
    who: `business:${business}`,
    now,
    system: rewordSystem,
    words: [quoted('question', q.text), q.answers.length ? quoted('answers', q.answers.map((a, i) => `${a}${q.kind === 'fact' && i === q.right ? ' (right)' : ''}`).join('\n')) : ''].filter(Boolean).join('\n'),
    shape: shapeOf({ text: { type: 'string' } }),
    most: 2000,
    effort: 'low',
    wait: 30,
    pretend: () => ({ text: putAnotherWay(q.text) ?? '' }),
    read: (data) => {
      const text = line(field(data, 'text'), longestQuestion);
      return text && plain(text) !== plain(q.text) ? text : null;
    },
  });
  return got.ok ? { text: got.data } : { why: got.why };
}
