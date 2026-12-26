import type { Metadata } from 'next';
import { RulesPage } from '@/features/site/RulesPage';

export const metadata: Metadata = {
  title: 'The rules',
  description: 'Reward rules, terms, privacy and advertiser terms in plain words.',
};

export default function Page() {
  return <RulesPage />;
}
