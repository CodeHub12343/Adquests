import type { Metadata } from 'next';
import { InvoicesPage } from '@/features/portal/InvoicesPage';
import { moneyOnly } from '@/server/here';

export const metadata: Metadata = { title: 'Invoices' };

export default async function Page() {
  await moneyOnly();
  return <InvoicesPage />;
}
