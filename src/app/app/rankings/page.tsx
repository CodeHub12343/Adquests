import type { Metadata } from 'next';
import { RanksScreen } from '@/features/ranks/RanksScreen';

export const metadata: Metadata = { title: 'Ranks' };

export default function Page() {
  return <RanksScreen />;
}
