import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { PracticeScreen } from '@/features/practice/PracticeScreen';
import { getDb } from '@/server/db';
import { payCompany } from '@/server/pay/company';
import { practiceItems } from '@/server/pay/practice';

export const metadata: Metadata = { title: 'Practice payment company', robots: { index: false } };

export default async function Page() {
  await connection();
  const db = await getDb();
  if (!payCompany(db, new Date())?.acted) notFound();
  return <PracticeScreen first={await practiceItems(db, new Date())} />;
}
