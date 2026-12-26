import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { SamplesScreen } from '@/features/samples/SamplesScreen';
import { isDemo } from '@/server/demo';

export const metadata: Metadata = { title: 'Sample accounts', robots: { index: false } };

export default async function Page() {
  // Read when the page is asked for, not when the app is built.
  await connection();
  if (!isDemo()) notFound();
  return <SamplesScreen />;
}
