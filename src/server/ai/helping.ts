import { commonQuestions } from '@/features/support/answers';
import type { Terms } from '@/features/pricing/terms';
import { brand } from '@/lib/brand';
import type { Db } from '../db';
import { rulesToday } from '../records';
import { draftKey, waitingThreads, type Draft, type Waiting } from '../support';
import { askAi } from './ask';
import { makeNote } from './notes';
import { field, line, onlyWords, quoted, shapeOf } from './words';

const system = `You draft replies for the support team of ${brand}, an app that pays people to watch ads and answer questions about them. A member of the team reads your draft, changes it if they need to, and sends it.

Write "draft": two to four short, friendly sentences in plain words, with no greeting and no sign-off. Write "short": the same answer in one sentence.

Only state facts that are in the help answers you are given. You can't see this person's account, balance or answers. When the reply depends on something you can't see, say that you're looking into it. Never promise money, a refund, a date or a decision, never ask for a password, a code or card details, and never say you've done something.

${onlyWords}`;

const shape = shapeOf({ draft: { type: 'string' }, short: { type: 'string' } });

/** SAMPLE: a first draft from our own help answers, picked by the words they share. */
function pretendReply(said: string, help: { q: string; a: string }[]): Draft {
  const of = (text: string) => new Set(text.toLowerCase().match(/[a-z$0-9’']{4,}/g) ?? []);
  const asked = of(said);
  const [best] = help.map((h) => ({ a: h.a, shared: [...of(`${h.q} ${h.a}`)].filter((w) => asked.has(w)).length })).sort((x, y) => y.shared - x.shared);
  const answer = best && best.shared >= 2 ? best.a : 'I’m looking into this now, and I’ll write back as soon as I know more.';
  return { draft: `Thanks for writing. ${answer} If that doesn’t help, just write back here.`, short: answer };
}

async function draftFor(db: Db, t: Waiting, terms: Terms, now: Date) {
  const help = commonQuestions(t.rank, terms);
  await makeNote<Draft>(db, draftKey(t.id), String(t.last), now, () =>
    askAi(db, {
      job: 'helping',
      who: draftKey(t.id),
      now,
      system,
      words: [`<help>\n${help.map((h) => `${h.q}\n${h.a}`).join('\n\n')}\n</help>`, t.before.length ? quoted('earlier', t.before.slice(-4).join('\n\n')) : '', quoted('message', `${t.title}\n${t.said.join('\n')}`)].filter(Boolean).join('\n\n'),
      shape,
      most: 2000,
      effort: 'low',
      wait: 40,
      pretend: () => pretendReply(t.said.join(' '), help),
      read: (data) => {
        const [draft, short] = [line(field(data, 'draft'), 1500), line(field(data, 'short'), 500)];
        return draft && short ? { draft, short } : null;
      },
    }),
  );
}

/** Gets drafts ready for the messages that have waited longest. */
export async function draftReplies(db: Db, now: Date, most = 5) {
  const { terms } = await rulesToday(db, now);
  for (const t of await waitingThreads(db, most)) await draftFor(db, t, terms, now);
}
