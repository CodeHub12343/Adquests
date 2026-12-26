'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getBusiness, newDraft } from '@/features/business/useBusiness';
import { builderPage } from '../links';

/** Starts an empty campaign, then opens the builder on it. Opening it twice uses the same empty one. */
export function NewCampaign() {
  const router = useRouter();
  useEffect(() => {
    if (!getBusiness().joined) return router.replace('/business/start');
    const id = newDraft();
    router.replace(id ? builderPage(id) : '/business/dashboard');
  }, [router]);
  return null;
}
