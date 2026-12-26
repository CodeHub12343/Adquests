import type { Metadata } from 'next';
import { HomePage } from '@/features/site/HomePage';
import { brand } from '@/lib/brand';

export const metadata: Metadata = {
  title: { absolute: `${brand}: get paid to watch ads` },
  description: 'Watch ads, answer questions and say what you really think. Every step you finish pays, even if you stop early.',
};

export default function Page() {
  return <HomePage />;
}
