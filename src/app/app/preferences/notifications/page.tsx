import type { Metadata } from 'next';
import { ChoicesScreen } from '@/features/news/ChoicesScreen';

export const metadata: Metadata = { title: 'What I hear about' };

export default function Page() {
  return <ChoicesScreen />;
}
