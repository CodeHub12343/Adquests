import type { Metadata } from 'next';
import { findAd } from '@/data/ads';
import { AdBriefScreen } from '@/features/ads/AdBriefScreen';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: findAd((await params).id)?.brand ?? 'An ad for you' };
}

/** Which ads someone can open depends on them, so the screen says when one isn't there. */
export default async function Page({ params }: Props) {
  return <AdBriefScreen id={(await params).id} />;
}
