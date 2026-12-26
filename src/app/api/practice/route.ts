import type { Db } from '@/server/db';
import { route } from '@/server/http';
import { payCompany } from '@/server/pay/company';
import { lookAtQuestion } from '@/server/pay/incoming';
import { playPractice, practiceItems, practiceMoves } from '@/server/pay/practice';
import { settleActedAll } from '@/server/pay/rounds';
import { oneOf, Refused, text } from '@/server/refused';

const onlyHere = (db: Db) => {
  if (!payCompany(db, new Date())?.acted) throw new Refused(404, 'There’s nothing here.');
};

/** SAMPLE: the practice payment company's side of things. It answers "nothing here" once a real one is connected. */
export const GET = route(async ({ db, now }) => {
  onlyHere(db);
  await db.tx((t) => settleActedAll(t, now));
  return { items: await practiceItems(db, now) };
});

export const POST = route(async ({ db, body, now }) => {
  onlyHere(db);
  const id = text(body.id, 80);
  const move = oneOf(body.move, practiceMoves);
  await db.tx(async (t) => {
    await playPractice(t, id, move, now);
    const question = move === 'question' ? id.replace(/^in:/, 'question:') : move === 'win' || move === 'lose' ? id : null;
    // Whatever was paid has to be in our books before a bank can ask about it.
    await settleActedAll(t, now);
    if (question) await lookAtQuestion(t, payCompany(t, now)!, question, now);
  });
  return { items: await practiceItems(db, now) };
});
