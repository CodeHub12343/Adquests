import type { Metadata } from 'next';
import { InterestDnaScreen } from '@/features/interests/InterestDnaScreen';

export const metadata: Metadata = { title: 'Your Interest DNA' };

export default function Page() {
  return <InterestDnaScreen />;
}
