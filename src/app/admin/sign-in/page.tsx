import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignInPage } from '@/features/admin/SignInPage';
import { isDemo } from '@/server/demo';
import { staffHere } from '@/server/here';

export const metadata: Metadata = { title: 'Staff sign in' };

export default async function Page() {
  if (await staffHere()) redirect('/admin');
  return <SignInPage sample={isDemo()} />;
}
