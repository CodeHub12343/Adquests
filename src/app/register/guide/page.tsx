import type { Metadata } from 'next';
import { GuideScreen } from '@/features/signup/GuideScreen';

export const metadata: Metadata = { title: 'Meet your guide' };

export default function Page() {
  return <GuideScreen />;
}
