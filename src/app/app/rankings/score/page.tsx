import type { Metadata } from 'next';
import { ScoreScreen } from '@/features/ranks/ScoreScreen';

export const metadata: Metadata = { title: 'My score' };

export default function Page() {
  return <ScoreScreen />;
}
