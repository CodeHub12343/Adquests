import { useMemo } from 'react';
import { useMember } from '@/features/account/useMember';
import { useTerms } from '@/features/pricing/TermsProvider';
import { useWallet } from '@/features/wallet/useWallet';
import { rankReady, scoreOf } from './score';

export function useScore() {
  const member = useMember();
  const { entries } = useWallet().wallet;
  const terms = useTerms();
  return useMemo(() => {
    const score = scoreOf(member, entries, terms);
    return { ...score, ready: rankReady(member.rank, score, terms) };
  }, [member, entries, terms]);
}
