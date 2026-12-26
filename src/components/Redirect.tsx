'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Shown in place of a screen that was opened too early. Goes where it should have started, without adding to history. */
export function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => router.replace(to), [router, to]);
  return null;
}
