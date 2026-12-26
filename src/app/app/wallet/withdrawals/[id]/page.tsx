import type { Metadata } from 'next';
import { TrackScreen } from '@/features/withdraw/TrackScreen';

export const metadata: Metadata = { title: 'Follow your money' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TrackScreen id={(await params).id} />;
}
