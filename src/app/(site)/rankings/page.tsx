import type { Metadata } from 'next';
import { RanksPage } from '@/features/site/RanksPage';

export const metadata: Metadata = {
  title: 'Ranks',
  description: 'Six ranks, what each one pays, and the five things that make up your score.',
};

export default function Page() {
  return <RanksPage />;
}
