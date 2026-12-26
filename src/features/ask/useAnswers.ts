import { useRef, useState } from 'react';
import type { Ad } from '@/data/ads';
import { useStanding } from '@/features/account/money';
import { dislike, useMember } from '@/features/account/useMember';
import { useAds } from '@/features/ads/useAds';
import { useJobOn, useTerms } from '@/features/pricing/TermsProvider';
import { useScore } from '@/features/ranks/useScore';
import { beingChecked } from '@/features/wallet/ledger';
import { receiptsOf } from '@/features/wallet/receipts';
import { useWallet } from '@/features/wallet/useWallet';
import { daysBetween } from '@/lib/dates';
import { understand } from '@/features/explore/search';
import { api } from '@/lib/api';
import { answer, commandFor, type Answer, type Command } from './answers';

/** What someone meant, when our own list of phrases doesn't know it. */
export async function askMeaning(words: string): Promise<{ command: Command; search: string } | undefined> {
  const got = await api<{ command: Command; search: string }>('POST', '/api/ai/understand', { text: words.slice(0, 200) });
  return got.ok ? got.data : undefined;
}

/**
 * A conversation that remembers which ad is "this" and which ones it already offered. The AI only works out what someone
 * means. Every answer, and every number in it, comes from our own rules.
 */
export function useAnswers() {
  const member = useMember();
  const all = useAds();
  const { today: done, dry } = useStanding();
  const open = all.filter((ad) => !done.includes(ad.id) && !dry.includes(ad.id));
  const ads = open.length ? open : all;
  const { wallet, balance, left } = useWallet();
  const score = useScore();
  const terms = useTerms();
  const [now, setNow] = useState<Answer | null>(null);
  const [about, setAbout] = useState<Ad | null>(null);
  const [offered, setOffered] = useState<readonly string[]>([]);

  const mayThink = useJobOn('talking');
  const [thinking, setThinking] = useState(false);
  const latest = useRef(0);

  const ask = async (words: string) => {
    const turn = ++latest.current;
    const unknown = commandFor(words, understand(words, ads)) === 'none';
    setThinking(unknown && mayThink);
    const meant = unknown && mayThink ? await askMeaning(words) : undefined;
    // They've asked something else since.
    if (turn !== latest.current) return;
    setThinking(false);
    const today = receiptsOf(wallet.entries.filter((e) => !e.checking)).filter((r) => daysBetween(r.at, new Date()) === 0);
    // Once every ad has had its turn, they start again.
    const fresh = offered.length >= ads.length ? [] : offered;
    const next = answer(words, { member, ads, balance, left, checking: beingChecked(wallet), score, today, about, offered: fresh, terms }, meant);
    if (next.disliked) dislike(next.disliked);
    if (next.ad) setAbout(next.ad);
    const shown = next.ad ?? next.disliked;
    if (shown && !fresh.includes(shown.id)) setOffered([...fresh, shown.id]);
    setNow(next);
  };

  return { answer: now, ask, thinking };
}
