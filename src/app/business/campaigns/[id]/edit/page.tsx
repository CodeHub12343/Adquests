import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Builder } from '@/features/portal/builder/Builder';

export const metadata: Metadata = { title: 'Your campaign', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <Builder key={id} id={id} />
    </Suspense>
  );
}
