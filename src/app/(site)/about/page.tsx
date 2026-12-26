import type { Metadata } from 'next';
import { AboutPage } from '@/features/site/AboutPage';
import { brand } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'About',
  description: `Who makes ${brand}, and why.`,
};

export default function Page() {
  return <AboutPage />;
}
