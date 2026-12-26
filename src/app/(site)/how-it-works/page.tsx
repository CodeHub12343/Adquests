import type { Metadata } from 'next';
import { HowPage } from '@/features/site/HowPage';

export const metadata: Metadata = {
  title: 'How it works',
  description: 'From choosing what you like to money in your bank, in five steps.',
};

export default function Page() {
  return <HowPage />;
}
