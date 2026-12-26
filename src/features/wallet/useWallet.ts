import { useMemo } from 'react';
import { trouble } from '@/components/Notice';
import { money, useStanding } from '@/features/account/money';
import { useTerms } from '@/features/pricing/TermsProvider';
import { api } from '@/lib/api';
import { newId } from '@/lib/newId';
import { balanceOf, hasWithdrawn, leftToWithdraw, minimumFor, type Account, type Request } from './ledger';

/** Answers whether it was sent. The request's own id means asking again never sends it twice. */
export async function askToWithdraw({ id, amount, to }: Request): Promise<boolean> {
  const sent = await money('POST', '/api/withdrawals', { id, amount, to: to.id });
  trouble.set(sent.ok ? null : sent.message);
  return sent.ok;
}

/** Goes to the payment company's page for a bank and an ID. Gives back what went wrong, or null when it's on its way. */
export async function openPayeePage(then: '' | 'closing'): Promise<string | null> {
  const opened = await api<{ url: string }>('POST', '/api/wallet/payee', { then });
  if (!opened.ok) return opened.status === 401 ? (window.location.assign('/login'), null) : opened.message;
  window.location.assign(opened.data.url);
  return null;
}
/** Finds out how far they got there. */
export const lookAtPayee = () => money('POST', '/api/wallet/payee/look');

/** SAMPLE: only with the practice company, and only the last four digits ever leave this page. A real one takes them on its own page. */
export async function addBank(accountNumber: string): Promise<Account | null> {
  const added = await money<{ account: Account }>('POST', '/api/wallet/accounts', { id: newId(), last4: accountNumber.slice(-4) });
  trouble.set(added.ok ? null : added.message);
  return added.ok ? added.data.account : null;
}

export function useWallet() {
  const { wallet: saved } = useStanding();
  const terms = useTerms();
  return useMemo(() => {
    const balance = balanceOf(saved);
    const withdrawn = hasWithdrawn(saved);
    return {
      wallet: saved,
      balance,
      withdrawn,
      minimum: minimumFor(saved, terms),
      left: leftToWithdraw(saved, terms),
      /** How far along the way to the first withdrawal, from 0 to 1. It stays full afterwards. */
      progress: withdrawn ? 1 : Math.min(1, balance / terms.first),
      moving: saved.withdrawals.findLast((w) => !w.arrivedAt && !w.returnedAt),
    };
  }, [saved, terms]);
}
