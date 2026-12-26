import type { Metadata } from 'next';
import { AmountScreen } from '@/features/withdraw/AmountScreen';

export const metadata: Metadata = { title: 'Take money out' };

export default function Page() {
  return <AmountScreen />;
}
