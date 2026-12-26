import { moneyRoute } from '@/server/moneyRoute';
import { markRead } from '@/server/support';

export const POST = moneyRoute(markRead);
