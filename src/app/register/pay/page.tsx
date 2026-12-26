import type { Metadata } from 'next';
import { PayScreen } from '@/features/signup/PayScreen';

export const metadata: Metadata = { title: 'How you get paid' };

export default function Page() {
  return <PayScreen />;
}
