import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { brand } from '@/lib/brand';

export const metadata: Metadata = { title: { default: 'Admin', template: `%s | ${brand} admin` }, robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
