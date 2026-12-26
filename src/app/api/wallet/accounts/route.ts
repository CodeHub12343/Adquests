import { moneyRoute } from '@/server/moneyRoute';
import { addPayee } from '@/server/wallets';

export const POST = moneyRoute(async (db, me, body) => ({ account: await addPayee(db, me, body) }));
