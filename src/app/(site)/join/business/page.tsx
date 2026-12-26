import type { Metadata } from 'next';
import { JoinPage } from '@/features/site/JoinPage';

export const metadata: Metadata = {
  title: 'Join as a business',
  description: 'Set up your business to run campaigns.',
};

export default function Page() {
  return <JoinPage mode="join" start="business" />;
}
