import type { Metadata } from 'next';
import { IdentityScreen } from '@/features/withdraw/IdentityScreen';

export const metadata: Metadata = { title: 'ID check' };

export default function Page() {
  return <IdentityScreen />;
}
