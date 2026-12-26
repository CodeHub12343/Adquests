import type { ReactNode } from 'react';
import { BreakGate } from '@/features/account/gates';

export default function Layout({ children }: { children: ReactNode }) {
  return <BreakGate>{children}</BreakGate>;
}
