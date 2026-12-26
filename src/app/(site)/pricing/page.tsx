import type { Metadata } from 'next';
import { PricingPage } from '@/features/site/PricingPage';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'You set the reward for each person and we add a fee. Work out your bill before you start.',
};

export default function Page() {
  return <PricingPage />;
}
