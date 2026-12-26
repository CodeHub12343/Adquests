import { needPerson, route } from '@/server/http';
import { startPayment } from '@/server/pay/incoming';

export const POST = route(async ({ req, db, body, now }) => {
  const { userId } = await needPerson(db, now);
  // It's one of our own pages, or the request wouldn't have got this far.
  return startPayment(db, userId, body, now, new URL(req.headers.get('origin')!).origin);
});
