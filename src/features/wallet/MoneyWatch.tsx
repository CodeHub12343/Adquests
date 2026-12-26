'use client';

import { useEffect } from 'react';
import { lookAtMoney } from '@/features/account/money';
import { useWallet } from './useWallet';

/** While money is on its way, asks how it's getting on: often at first, then now and then. */
export function MoneyWatch() {
  const { moving } = useWallet();
  const since = moving && Date.parse(moving.sentAt ?? moving.askedAt);

  useEffect(() => {
    if (since === undefined) return;
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      if (!document.hidden) await lookAtMoney();
      wait();
    };
    const wait = () => {
      timer = setTimeout(look, Date.now() - since < 90_000 ? 1500 : 30_000);
    };
    wait();
    return () => clearTimeout(timer);
  }, [since]);

  return null;
}
