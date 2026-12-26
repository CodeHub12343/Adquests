import type { Metadata } from 'next';
import { ReachedScreen } from '@/features/ranks/ReachedScreen';

export const metadata: Metadata = { title: 'You reached a new rank' };

export default async function Page({ params }: { params: Promise<{ rank: string }> }) {
  return <ReachedScreen slug={(await params).rank} />;
}
