import type { Metadata } from 'next';
import { AgreeScreen } from '@/features/signup/AgreeScreen';

export const metadata: Metadata = { title: 'Before we start' };

export default function Page() {
  return <AgreeScreen />;
}
