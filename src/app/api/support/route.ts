import { moneyRoute } from '@/server/moneyRoute';
import { writeToUs } from '@/server/support';

export const POST = moneyRoute(writeToUs);
