import type { Metadata } from 'next';
import { ActivityScreen } from '@/features/wallet/ActivityScreen';

export const metadata: Metadata = { title: 'All activity' };

export default function Page() {
  return <ActivityScreen />;
}
