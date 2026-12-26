import type { Metadata } from 'next';
import { SecurityScreen } from '@/features/security/SecurityScreen';

export const metadata: Metadata = { title: 'Security' };

export default function Page() {
  return <SecurityScreen />;
}
