import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { PracticePayScreen } from '@/features/practice/PracticePayScreen';
import { getDb } from '@/server/db';
import { payCompany } from '@/server/pay/company';
import { practicePayment } from '@/server/pay/practice';

export const metadata: Metadata = { title: 'Practice payment', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const db = await getDb();
  if (!payCompany(db, new Date())?.acted) notFound();
  const payment = await practicePayment(db, (await params).id);
  if (!payment) notFound();
  return <PracticePayScreen payment={payment} />;
}
