import { moneyRoute } from '@/server/moneyRoute';
import { addSkills } from '@/server/standing';

export const POST = moneyRoute(addSkills);
