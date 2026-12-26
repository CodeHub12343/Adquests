import type { Metadata } from 'next';
import { CountryScreen } from '@/features/signup/CountryScreen';

export const metadata: Metadata = { title: 'Where you live' };

export default function Page() {
  return <CountryScreen />;
}
