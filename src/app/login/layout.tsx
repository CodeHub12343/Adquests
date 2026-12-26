import type { ReactNode } from 'react';
import { WhenReady } from '@/components/WhenReady';

export default function SignInLayout({ children }: { children: ReactNode }) {
  return <WhenReady>{children}</WhenReady>;
}
