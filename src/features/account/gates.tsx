'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Redirect } from '@/components/Redirect';
import { accountPaths } from '@/features/profile/paths';
import { useMember } from './useMember';

type Props = { children: ReactNode };

/** While an account is closed, the only page is the one that can open it again. */
export function ClosedGate({ children }: Props) {
  const { closedAt } = useMember();
  const path = usePathname();
  return closedAt && path !== accountPaths.close ? <Redirect to={accountPaths.close} /> : children;
}

/** Someone on a break sees no ads. Home is where they can wake up. */
export function BreakGate({ children }: Props) {
  return useMember().paused ? <Redirect to="/app/dashboard" /> : children;
}
