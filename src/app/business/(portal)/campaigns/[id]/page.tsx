import type { Metadata } from 'next';
import { CampaignPage } from '@/features/portal/CampaignPage';

export const metadata: Metadata = { title: 'Results' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CampaignPage key={id} id={id} />;
}
