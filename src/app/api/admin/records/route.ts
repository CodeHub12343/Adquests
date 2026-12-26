import { isDemo } from '@/server/demo';
import { needStaff, route } from '@/server/http';
import { adminRecords, doCommand } from '@/server/staff';

/** The page asks by itself every so often, which doesn't count as someone being there. `?here` does. */
export const GET = route(async ({ req, db, now }) => {
  const me = await needStaff(db, now, new URL(req.url).searchParams.has('here'));
  return { me, records: await adminRecords(db, now), sample: isDemo() };
});

export const POST = route(async ({ db, body, now }) => doCommand(db, await needStaff(db, now), body.name, body.args, now));
