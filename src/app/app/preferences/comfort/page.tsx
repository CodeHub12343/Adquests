import type { Metadata } from 'next';
import { ComfortScreen } from '@/features/comfort/ComfortScreen';

export const metadata: Metadata = { title: 'Language and comfort' };

export default function Page() {
  return <ComfortScreen settings />;
}
