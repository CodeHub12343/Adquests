import type { Metadata } from 'next';
import { ContactScreen } from '@/features/signup/ContactScreen';

export const metadata: Metadata = { title: 'Create account' };

export default function Page() {
  return <ContactScreen mode="new" />;
}
