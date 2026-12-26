import type { Metadata } from 'next';
import { CloseScreen } from '@/features/profile/CloseScreen';

export const metadata: Metadata = { title: 'Close my account' };

export default function Page() {
  return <CloseScreen />;
}
