import type { Metadata } from 'next';
import { CompareScreen } from '@/features/explore/CompareScreen';

export const metadata: Metadata = { title: 'Compare two phones' };

export default function Page() {
  return <CompareScreen />;
}
