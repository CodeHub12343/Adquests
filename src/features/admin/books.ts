import { sum, type Cents } from '@/lib/money';
import { pots, type Admin, type BookEntry, type Pot } from './types';

export const balanced = ({ moves }: Pick<BookEntry, 'moves'>) => moves.every((m) => Number.isInteger(m.amount)) && sum(moves.map((m) => m.amount)) === 0;

/** How much an entry moved. */
export const sizeOf = ({ moves }: BookEntry): Cents => sum(moves.filter((m) => m.amount > 0).map((m) => m.amount));

const moved = (a: Admin, pot: Pot | 'outside') => sum(a.entries.flatMap((e) => e.moves.filter((m) => m.pot === pot).map((m) => m.amount)));

export const potTotals = (a: Admin) => Object.fromEntries(pots.map((p) => [p, a.opening[p] + moved(a, p)])) as Record<Pot, Cents>;

/** Counted on its own from what came in and went out, never from the pots. That's what makes the comparison mean something. */
export const inBank = (a: Admin): Cents => sum(Object.values(a.opening)) - moved(a, 'outside');

export const spokenFor = (a: Admin): Cents => sum(Object.values(potTotals(a)));

export const nextNumber = (a: Admin) => `E-${Math.max(0, ...a.entries.filter((e) => !e.real).map((e) => Number(e.id.slice(2)))) + 1}`;
