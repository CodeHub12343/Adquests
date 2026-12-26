import type { Metadata } from 'next';
import { AboutScreen } from '@/features/profile/AboutScreen';

export const metadata: Metadata = { title: 'Which ads fit you' };

export default function Page() {
  return <AboutScreen />;
}
