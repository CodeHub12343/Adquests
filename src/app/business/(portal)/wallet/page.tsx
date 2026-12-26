import type { Metadata } from 'next';
import { WalletPage } from '@/features/portal/WalletPage';
import { moneyOnly } from '@/server/here';

export const metadata: Metadata = { title: 'Wallet' };

export default async function Page() {
  await moneyOnly();
  return <WalletPage />;
}
