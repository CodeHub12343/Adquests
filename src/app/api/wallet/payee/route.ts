import { needPerson, route } from '@/server/http';
import { payeePage } from '@/server/pay/outgoing';
import { oneOf, Refused } from '@/server/refused';

/** Opens the payment company's own page, where someone gives their bank and shows their ID. */
export const POST = route(async ({ req, db, body, now }) => {
  const { userId } = await needPerson(db, now);
  const [open] = await db.query('select 1 from users u join profiles p on p.user_id = u.id where u.id = $1 and u.closed_at is null', [userId]);
  if (!open) throw new Refused(409, 'This account is closed. Open it again first.');
  const then = oneOf(body.then, ['', 'closing'] as const);
  return payeePage(db, userId, now, `${new URL(req.headers.get('origin')!).origin}/app/wallet/withdrawals/bank?back=1${then && `&for=${then}`}`);
});
