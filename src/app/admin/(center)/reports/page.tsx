import type { Metadata } from 'next';
import { Numbers } from '@/features/admin/NumbersPage';
import { numbers } from '@/features/admin/numbers';
import { getDb } from '@/server/db';
import { isDemo } from '@/server/demo';
import { staffHere } from '@/server/here';
import { realNumbers } from '@/server/numbers';

export const metadata: Metadata = { title: 'Numbers' };

export default async function Page() {
  // The layout sends anyone else away, but a page is asked for separately and mustn't answer them either.
  if (!(await staffHere())) return null;
  return <Numbers numbers={isDemo() ? numbers : await realNumbers(await getDb(), new Date())} />;
}
