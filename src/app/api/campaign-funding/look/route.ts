import { businessView } from '@/server/campaigns';
import { needPerson, route } from '@/server/http';
import { lookAtPayment } from '@/server/pay/incoming';

export const POST = route(async ({ db, body, now }) => {
  const { userId } = await needPerson(db, now);
  const payment = await lookAtPayment(db, userId, body.id, now);
  return { payment, ...(await db.tx((t) => businessView(t, userId, now))) };
});
