import { useMemo } from 'react';
import { useTerms } from '@/features/pricing/TermsProvider';
import { requestProblem, usableAccounts, type Account } from '@/features/wallet/ledger';
import { useWallet } from '@/features/wallet/useWallet';
import { ofPerson } from '@/lib/here';
import type { Cents } from '@/lib/money';
import { newId } from '@/lib/newId';
import { isObject } from '@/lib/isObject';
import { savedState } from '@/lib/savedState';

type Draft = { id: string | null; amount: Cents | null; accountId: string | null };

/** A withdrawal that's been started but not sent. Forgotten when the tab closes. */
const draft = savedState<Draft>({
  key: 'paymenow.withdrawal.v1',
  area: 'session',
  owner: ofPerson,
  initial: { id: null, amount: null, accountId: null },
  parse: (saved) => (isObject(saved) ? (saved as Draft) : null),
});

/** Any change makes it a new request, so an old one can't be sent with new details. */
export const editRequest = (change: Partial<Omit<Draft, 'id'>>) => draft.update((d) => ({ ...d, ...change, id: newId() }));

/** What will be sent, once it's allowed. The amount and account fall back to everything, to the first account. */
export function useRequest() {
  const saved = draft.use();
  const terms = useTerms();
  const { wallet, balance, minimum } = useWallet();
  return useMemo(() => {
    const accounts = usableAccounts(wallet);
    const to: Account | null = accounts.find((a) => a.id === saved.accountId) ?? accounts[0] ?? null;
    const sent = wallet.withdrawals.find((w) => w.id === saved.id);
    // Once it's sent, the next one starts fresh from the whole balance.
    const amount = !sent && saved.amount !== null && saved.amount >= minimum && saved.amount <= balance ? saved.amount : balance;
    const ready = !sent && saved.id !== null && to && !requestProblem(wallet, { amount }, terms) ? { id: saved.id, amount, to } : null;
    return { accounts, to, amount, ready, sent };
  }, [saved, wallet, balance, minimum, terms]);
}

