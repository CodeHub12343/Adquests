'use client';

import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Notice } from '@/components/Notice';
import { useHere } from '@/lib/here';
import { useOnReturn } from '@/lib/useOnReturn';
import type { Profile } from './profile';
import type { Standing } from './standing';
import { flush, isOpen, openPerson, refresh, useProfile } from './useMember';

/** Puts the person the server found in front of every screen inside it. */
export function Signed({ profile, standing, children }: { profile: Profile | null; standing?: Standing | null; children: ReactNode }) {
  const [ready, setReady] = useState(!profile);
  useLayoutEffect(() => {
    // Coming back to a page can bring back an older copy of them, so what's already open wins.
    if (profile && isOpen(profile.id)) void refresh();
    else if (profile) openPerson(profile, standing ?? undefined);
    setReady(true);
  }, [profile, standing]);
  return ready ? children : null;
}

/** Keeps this page honest: it notices a sign-out somewhere else, and someone else signing in here. */
export function KeepFresh() {
  const mine = useProfile().id;
  const here = useHere().person?.id;
  useEffect(() => {
    if (mine && here && here !== mine) window.location.reload();
  }, [mine, here]);
  useOnReturn(refresh, flush);
  return <Notice />;
}
