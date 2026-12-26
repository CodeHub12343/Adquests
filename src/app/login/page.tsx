import type { Metadata } from 'next';
import { ContactScreen } from '@/features/signup/ContactScreen';

export const metadata: Metadata = { title: 'Sign in' };

export default function Page() {
  return <ContactScreen mode="back" />;
}
