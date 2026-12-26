import { dislikeAd } from '@/server/earning';
import { moneyRoute } from '@/server/moneyRoute';

export const POST = moneyRoute(dislikeAd);
