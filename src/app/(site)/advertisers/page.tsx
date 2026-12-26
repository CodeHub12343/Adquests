import type { Metadata } from 'next';
import { BusinessPage } from '@/features/site/BusinessPage';

export const metadata: Metadata = {
  title: 'For business',
  description: 'Ask people about your ad, choose what each answer is worth and see who really watched.',
};

export default function Page() {
  return <BusinessPage />;
}
