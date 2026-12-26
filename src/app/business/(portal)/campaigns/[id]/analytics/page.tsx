import { redirect } from 'next/navigation';

/** The product plan lists this address. The numbers live on the campaign's own page. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/business/campaigns/${id}`);
}
