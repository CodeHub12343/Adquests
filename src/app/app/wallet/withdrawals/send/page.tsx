import type { Metadata } from 'next';
import { SendScreen } from '@/features/withdraw/SendScreen';

export const metadata: Metadata = { title: 'Send it' };

export default function Page() {
  return <SendScreen />;
}
