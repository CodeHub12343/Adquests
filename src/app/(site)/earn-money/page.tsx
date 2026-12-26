import type { Metadata } from 'next';
import { EarnPage } from '@/features/site/EarnPage';

export const metadata: Metadata = {
  title: 'What pays',
  description: 'See what you could do with five seconds, a minute or an hour, and what each kind of ad pays.',
};

export default function Page() {
  return <EarnPage />;
}
