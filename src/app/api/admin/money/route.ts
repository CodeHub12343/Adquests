import { may } from '@/features/admin/staff';
import { needStaff, route } from '@/server/http';
import { checkMoney } from '@/server/pay/check';
import { payCompany } from '@/server/pay/company';
import { nobody } from '@/server/pay/incoming';
import { Refused } from '@/server/refused';
import { adminRecords } from '@/server/staff';

/** Runs the daily check now. It only looks, so it doesn't need a second person. */
export const POST = route(async ({ db, now }) => {
  const id = await needStaff(db, now);
  const { staff } = await adminRecords(db, now);
  const me = staff.find((s) => s.id === id);
  if (!me || !may(me, 'money')) throw new Refused(403, 'That isn’t part of your job here.');
  const company = payCompany(db, now);
  if (!company) throw nobody();
  await checkMoney(db, company, now);
  return { records: await adminRecords(db, now) };
});
