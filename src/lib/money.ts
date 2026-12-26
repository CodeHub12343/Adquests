/** Money is always a whole number of cents. Decimals can drift, cents can't. */
export type Cents = number;

export function formatMoney(cents: Cents): string {
  if (!Number.isInteger(cents)) throw new Error(`Money must be whole cents, got ${cents}`);
  const sign = cents < 0 ? '−' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  return `${sign}$${dollars}.${String(abs % 100).padStart(2, '0')}`;
}

export const sum = (amounts: readonly Cents[]): Cents => amounts.reduce((total, n) => total + n, 0);

/** For ranges and rules, where $3 reads better than $3.00. */
export const shortMoney = (cents: Cents) => formatMoney(cents).replace(/\.00$/, '');
