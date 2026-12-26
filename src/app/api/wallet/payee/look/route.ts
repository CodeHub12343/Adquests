import { moneyRoute } from '@/server/moneyRoute';
import { lookAtMyPayee } from '@/server/pay/outgoing';

export const POST = moneyRoute(undefined, (db, userId, _body, now) => lookAtMyPayee(db, userId, now));
