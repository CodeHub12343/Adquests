import type { Metadata } from 'next';
import { BankScreen } from '@/features/withdraw/BankScreen';

export const metadata: Metadata = { title: 'Add a bank account' };

export default function Page() {
  return <BankScreen />;
}
