import { markAnswer } from '@/server/ai/marking';
import { finishStep } from '@/server/earning';
import { moneyRoute } from '@/server/moneyRoute';

export const POST = moneyRoute(finishStep, markAnswer);
