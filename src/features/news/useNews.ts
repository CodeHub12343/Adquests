import { useMemo } from 'react';
import { useMember } from '@/features/account/useMember';
import { useAds } from '@/features/ads/useAds';
import { useTerms } from '@/features/pricing/TermsProvider';
import { useScore } from '@/features/ranks/useScore';
import { useSecurity } from '@/features/security/useSecurity';
import { useStanding } from '@/features/account/money';
import { sampleThread } from '@/features/support/threads';
import { useWallet } from '@/features/wallet/useWallet';
import { ofPerson } from '@/lib/here';
import { isObject } from '@/lib/isObject';
import { savedState } from '@/lib/savedState';
import { newsFor } from './news';
import { useSettings } from './useSettings';

type Read = { seen: readonly string[]; cleared: readonly string[] };

const beginning = (kind: 'new' | 'sample'): Read => ({
  // SAMPLE: Ella has already looked at these.
  seen: kind === 'sample' ? ['near-Gold', 'friend-leo', `support-${sampleThread}-2`] : [],
  cleared: [],
});

const read = savedState<Read>({
  key: 'paymenow.news.v1',
  area: 'local',
  owner: ofPerson,
  initial: beginning('new'),
  parse: (saved) => (isObject(saved) && Array.isArray(saved.seen) && Array.isArray(saved.cleared) ? (saved as Read) : null),
});

export const startNews = (kind: 'new' | 'sample') => read.update(() => beginning(kind));

export const seenSoFar = () => read.get().seen;
/** Only saves when there's something to add. Saving redraws the list, and redrawing calls this again. */
export function markSeen(ids: readonly string[]) {
  if (ids.every((id) => read.get().seen.includes(id))) return;
  read.update((r) => ({ ...r, seen: [...new Set([...r.seen, ...ids])] }));
}
export const clearNews = (id: string) => read.update((r) => ({ ...r, cleared: [...r.cleared, id] }));
export const bringBack = (id: string) => read.update((r) => ({ ...r, cleared: r.cleared.filter((c) => c !== id) }));

export function useNews() {
  const member = useMember();
  const ads = useAds();
  const { wallet } = useWallet();
  const score = useScore();
  const terms = useTerms();
  const { others } = useSecurity();
  const { threads, decided, hold } = useStanding();
  const { hear } = useSettings();
  const { seen, cleared } = read.use();
  return useMemo(() => {
    const items = newsFor({ member, ads, wallet, score, devices: others, threads, decided, hold, hear, now: new Date(), terms }).filter((n) => !cleared.includes(n.id));
    return { items, unseen: items.filter((n) => !seen.includes(n.id)).length };
  }, [member, ads, wallet, score, others, threads, decided, hold, hear, terms, seen, cleared]);
}
