import type { Metadata } from 'next';
import { JoinPage } from '@/features/site/JoinPage';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in with your email and password.',
};

export default function Page() {
  return <JoinPage mode="back" />;
}
