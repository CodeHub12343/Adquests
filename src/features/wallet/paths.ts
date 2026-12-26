const withdrawals = '/app/wallet/withdrawals';

/** Every wallet address, so a link can't point at a page that has moved. */
export const paths = {
  wallet: '/app/wallet',
  activity: '/app/wallet/transactions',
  amount: withdrawals,
  bank: `${withdrawals}/bank`,
  identity: `${withdrawals}/identity`,
  send: `${withdrawals}/send`,
  track: (id: string) => `${withdrawals}/${id}`,
} as const;
