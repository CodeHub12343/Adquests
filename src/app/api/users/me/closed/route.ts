import { stopEveryAd } from '@/server/earning';
import { needPerson, route } from '@/server/http';
import { profileOf, setClosed } from '@/server/people';
import { yes } from '@/server/refused';
import { payOutOnClosing } from '@/server/wallets';

export const POST = route(async ({ db, body, now }) => {
  const me = await needPerson(db, now);
  await db.tx(async (t) => {
    const closed = yes(body.closed);
    if (closed) {
      await stopEveryAd(t, me.userId, now);
      await payOutOnClosing(t, me.userId, now);
    }
    await setClosed(t, me, closed, now);
  });
  return profileOf(db, me);
});
