import type { Metadata } from 'next';
import { InformationScreen } from '@/features/profile/InformationScreen';

export const metadata: Metadata = { title: 'Your information' };

export default function Page() {
  return <InformationScreen />;
}
