import { moneyRoute } from '@/server/moneyRoute';
import { askToWithdraw } from '@/server/wallets';

export const POST = moneyRoute(askToWithdraw);
