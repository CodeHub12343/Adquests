import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Portal } from '@/features/portal/Portal';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: { default: 'For business', template: `%s | ${brand} for business` }, robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <Portal>{children}</Portal>;
}
