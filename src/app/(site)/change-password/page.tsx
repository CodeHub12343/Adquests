import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ChangePage } from '@/features/site/PasswordPages';
import { signedIn } from '@/server/here';

export const metadata: Metadata = { title: 'Change your password', robots: { index: false } };

export default async function Page() {
  if (!(await signedIn())) redirect('/sign-in');
  return <ChangePage />;
}
