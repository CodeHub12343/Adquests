import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { ClosedGate } from '@/features/account/gates';
import { KeepFresh, Signed } from '@/features/account/Signed';
import { MoneyWatch } from '@/features/wallet/MoneyWatch';
import { WhenReady } from '@/components/WhenReady';
import { personHere } from '@/server/here';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const here = await personHere();
  if (!here) redirect('/login');
  // They've picked a password, but haven't told us who they are yet.
  if (!here.profile) redirect('/register');
  return (
    <WhenReady>
      <Signed profile={here.profile} standing={here.standing}>
        <MoneyWatch />
        <ClosedGate>{children}</ClosedGate>
        <KeepFresh />
      </Signed>
    </WhenReady>
  );
}
