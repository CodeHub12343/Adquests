import type { Metadata } from 'next';
import { ComfortScreen } from '@/features/comfort/ComfortScreen';

export const metadata: Metadata = { title: 'Make it comfortable' };

export default function Page() {
  return <ComfortScreen />;
}
