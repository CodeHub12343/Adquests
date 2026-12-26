import { moneyRoute } from '@/server/moneyRoute';
import { passIdCheck } from '@/server/standing';

export const POST = moneyRoute((db, me) => passIdCheck(db, me));
