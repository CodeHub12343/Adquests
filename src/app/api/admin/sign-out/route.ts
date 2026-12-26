import { keepStaff, route, staffToken } from '@/server/http';
import { endStaffSession } from '@/server/sessions';

export const POST = route(async ({ db }) => {
  await endStaffSession(db, await staffToken());
  await keepStaff(null);
});
