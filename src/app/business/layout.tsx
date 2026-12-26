import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { SignedBusiness } from '@/features/business/SignedBusiness';
import { businessHere } from '@/server/here';

export default async function BusinessLayout({ children }: { children: ReactNode }) {
  const here = await businessHere();
  if (!here) redirect('/sign-in');
  if (!here.view) redirect('/join/business');
  return <SignedBusiness view={here.view}>{children}</SignedBusiness>;
}
