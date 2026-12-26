'use client';

import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Notice } from '@/components/Notice';
import { WhenReady } from '@/components/WhenReady';
import { useHere } from '@/lib/here';
import { useOnReturn } from '@/lib/useOnReturn';
import type { BusinessAccess, Kept } from './access';
import { flushEdit, openBusiness, refreshBusiness, useAccess } from './useBusiness';

function Keep() {
  const mine = useAccess()?.id;
  const here = useHere().business?.id;
  useEffect(() => {
    if (mine && here && here !== mine) window.location.reload();
  }, [mine, here]);
  useOnReturn(refreshBusiness, flushEdit);
  return <Notice />;
}

/** Puts the business the server found in front of every page inside it. */
export function SignedBusiness({ view, children }: { view: { business: BusinessAccess; kept: Kept }; children: ReactNode }) {
  const open = useAccess();
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    // Coming back to a page can bring back an older copy, so what's already open wins.
    if (open?.id === view.business.id) void refreshBusiness();
    else openBusiness(view.business, view.kept);
    setReady(true);
    // Only when the server sends something new.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  return (
    <WhenReady>
      {ready && children}
      <Keep />
    </WhenReady>
  );
}
