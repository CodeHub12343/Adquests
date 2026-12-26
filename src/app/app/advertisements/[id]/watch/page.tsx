import type { Metadata } from 'next';
import { findAd } from '@/data/ads';
import { SessionScreen } from '@/features/session/SessionScreen';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ad = findAd((await params).id);
  return { title: ad ? `Watching ${ad.brand}` : 'Watching an ad' };
}

export default async function Page({ params }: Props) {
  return <SessionScreen id={(await params).id} />;
}
