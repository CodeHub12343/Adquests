import type { Metadata } from 'next';
import { JoinPage } from '@/features/site/JoinPage';

export const metadata: Metadata = {
  title: 'Join free',
  description: 'Make an account with your email. It’s free.',
};

export default function Page() {
  return <JoinPage mode="join" />;
}
