import { useCallback, useMemo, useState } from 'react';
import { trouble } from '@/components/Notice';
import { api } from '@/lib/api';
import { store } from '@/lib/store';
import { capital } from '@/lib/words';
import { perform, type Change } from './actions';
import { staffDoor } from './links';
import { staffNamed, whoMay } from './staff';
import type { Admin, Staff } from './types';

/** `sample` is true in a test copy, where the people and the numbers are made up. */
export type Desk = { me: string; records: Admin; sample: boolean };

/** What the server says. Nothing about people or money is saved in this browser. */
const desk = store<Desk | null>(null);
/** Email addresses someone has asked to see since the page opened. */
const emails = store<Record<string, string>>({});

export const isDeskOpen = () => desk.get() !== null;
export const openDesk = desk.set;
export const useDesk = desk.use;
export const useShownEmails = emails.use;
export const getAdmin = () => desk.get()!.records;

const out = () => window.location.assign(staffDoor);

export async function signOut() {
  const done = await api('POST', '/api/admin/sign-out');
  if (done.ok) out();
  else trouble.set('We couldn’t sign you out. Try it again.');
}

let active = false;
/** Someone moved, typed or tapped. The next look at the records tells the server. */
export const stillHere = () => {
  active = true;
};

let onTheWay = 0;

/** Gets what other staff have done since. The server signs out anyone who's been quiet, and this is how the page finds out. */
export async function refreshDesk() {
  if (onTheWay) return;
  const got = await api<Desk>('GET', `/api/admin/records${active ? '?here' : ''}`);
  if (!got.ok) return void (got.status === 401 && out());
  active = false;
  if (!onTheWay) desk.set(got.data);
}

type Did = { result: 'done' | 'role' | 'rule'; records: Admin; shown?: { id: string; text: string } };
let sending: Promise<void> = Promise.resolve();

/** One at a time and in order, because each change builds on the one before. */
function send(call: NonNullable<Change['call']>) {
  onTheWay++;
  sending = sending.then(async () => {
    const done = await api<Did>('POST', '/api/admin/records', call);
    onTheWay--;
    if (done.ok) {
      const { result, records, shown } = done.data;
      const now = desk.get();
      if (now && !onTheWay) desk.set({ ...now, records });
      if (shown) emails.set({ ...emails.get(), [shown.id]: shown.text });
      if (result !== 'done') trouble.set('Someone changed that before you, so nothing was saved. This page is up to date now.');
      return;
    }
    if (done.status === 401) return out();
    trouble.set(done.status === 0 ? 'That didn’t save. Check your connection.' : 'That didn’t save. Try it again.');
    await refreshDesk();
  });
}

/** Compares our books with the payment company's right now. Gives back what went wrong, or null. */
export async function checkMoneyNow(): Promise<string | null> {
  onTheWay++;
  const done = await api<{ records: Admin }>('POST', '/api/admin/money');
  onTheWay--;
  if (!done.ok) return done.status === 401 ? (out(), null) : done.message;
  const now = desk.get();
  if (now && !onTheWay) desk.set({ ...now, records: done.data.records });
  return null;
}

export type Result = 'done' | 'role' | 'rule';

/** Shows a change at once, and asks the server to make it. The server decides: this only saves people the wait. */
export function act(change: Change): Result {
  const now = desk.get();
  if (!now || !change.call) return 'rule';
  const done = perform(now.records, now.me, change, new Date());
  if ('stopped' in done) return done.stopped;
  desk.set({ ...now, records: done.next });
  send(change.call);
  return 'done';
}

export type Said = { text: string; bad?: boolean };

/** Inside the admin center someone is always signed in. */
export function useAdmin(): { a: Admin; me: Staff } {
  const { me, records } = desk.use()!;
  return { a: records, me: staffNamed(records, me) ?? records.staff[0]! };
}

/** Runs a change and says how it went. */
export function useDo() {
  const { a, me } = useAdmin();
  const [said, setSaid] = useState<Said>({ text: '' });
  const run = useCallback(
    (change: Change, text: string, otherwise = 'That can’t be done now.'): boolean => {
      const result = act(change);
      if (result === 'done') setSaid({ text });
      else if (result === 'rule') setSaid({ text: otherwise, bad: true });
      else {
        const other = whoMay(a, change.area, me);
        setSaid({ text: other ? `That isn’t part of your job here. Ask ${other.name}.` : 'That isn’t part of your job here.', bad: true });
      }
      return result === 'done';
    },
    [a, me],
  );
  return useMemo(() => ({ said, say: setSaid, run, hush: () => setSaid({ text: '' }) }), [said, run]);
}

const minutes = (since: string, now: Date) => Math.max(1, Math.round((now.getTime() - Date.parse(since)) / 60_000));

/** "40 minutes", "2 hours", "1 day" */
export function waited(since: string, now: Date): string {
  const m = minutes(since, now);
  if (m < 60) return `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'}`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'}`;
}

export const longestFirst = <T extends { since: string }>(list: readonly T[]) => [...list].sort((x, y) => (x.since < y.since ? -1 : 1));

export const whoDid = (a: Admin, who: string) => (who === 'computer' ? 'The computer' : (staffNamed(a, who)?.name ?? capital(who.split('-')[0]!)));
