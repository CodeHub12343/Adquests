import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ForgotPage } from '@/features/site/PasswordPages';

export const metadata: Metadata = { title: 'Forgot your password?', robots: { index: false } };

export default function Page() {
  return (
    <Suspense>
      <ForgotPage />
    </Suspense>
  );
}
