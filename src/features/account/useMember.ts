import { useMemo } from 'react';
import type { Ad } from '@/data/ads';
import type { PlanetId } from '@/data/planets';
import type { Rank } from '@/data/ranks';
import { startNews } from '@/features/news/useNews';
import { api } from '@/lib/api';
import { setHere } from '@/lib/here';
import { store } from '@/lib/store';
import { settingsFor } from '@/features/news/settings';
import { trouble } from '@/components/Notice';
import { lookAtMoney, money, moneyOf, showStanding, useStanding } from './money';
import { usualSecurity, type Choices, type HowOften, type Interest, type Profile } from './profile';
import { nothingYet, type Progress, type Standing } from './standing';

export { picked, type HowOften, type Interest } from './profile';

export type Member = Profile & Progress;

const nobody: Profile = {
  id: '',
  name: '',
  contact: { kind: 'email', value: '' },
  birthday: { year: 2000, month: 1, day: 1 },
  country: '',
  interests: [],
  learn: false,
  planet: 'green',
  waitingFor: [],
  paused: false,
  settings: settingsFor('new', false),
  security: usualSecurity,
  region: null,
  languages: ['English'],
  joinedAt: '',
  closedAt: null,
  others: [],
};

const profile = store<Profile>(nobody);

export const useProfile = profile.use;

export function useMember(): Member {
  const p = profile.use();
  const { progress: g } = useStanding();
  return useMemo(() => ({ ...p, ...g, reached: { Explorer: p.joinedAt, ...g.reached } }), [p, g]);
}

export const isOpen = (id: string) => profile.get().id === id;

/** Starts every screen on this account, as the server just described it. */
export function openPerson(next: Profile, money?: Standing) {
  if (money || !isOpen(next.id)) showStanding(money ?? nothingYet);
  moneyOf(next.id);
  setHere({ person: { id: next.id, name: next.name } });
  profile.set(next);
}

const signedOut = () => window.location.assign('/login');

let waiting: Partial<Choices> | null = null;
/** Changes on their way. Until they land, the server's version is older than the screen's. */
let onTheWay = 0;
const settled = () => !waiting && onTheWay === 0;

/** Gets the server's version again. If they've been signed out from somewhere else, this is where they find out. */
export async function refresh() {
  if (!settled() || !profile.get().id) return;
  void lookAtMoney();
  const got = await api<Profile>('GET', '/api/users/me');
  if (got.ok && settled()) openPerson(got.data);
  if (!got.ok && got.status === 401) signedOut();
}

let timer: ReturnType<typeof setTimeout> | undefined;
let sending: Promise<void> = Promise.resolve();

export function flush() {
  clearTimeout(timer);
  const part = waiting;
  waiting = null;
  if (!part) return;
  onTheWay++;
  sending = sending.then(async () => {
    const saved = await api('PATCH', '/api/users/me', part);
    onTheWay--;
    if (saved.ok) return trouble.set(null);
    if (saved.status === 401) return signedOut();
    trouble.set(saved.status === 0 ? 'That didn’t save. Check your connection.' : 'That didn’t save. Try it again.');
    // The screen goes back to what's really saved.
    void refresh();
  });
}

/** Shows the change at once, and sends it a moment later so dragging something saves once. */
function save(part: Partial<Choices>) {
  profile.set({ ...profile.get(), ...part });
  waiting = { ...waiting, ...part };
  clearTimeout(timer);
  timer = setTimeout(flush, 350);
}

export const setInterests = (change: (list: readonly Interest[]) => readonly Interest[]) => save({ interests: change(profile.get().interests) });

/** They said no to this ad, so its topic shows up less. A topic they never picked goes straight to hardly ever. */
export function dislike(ad: Pick<Ad, 'id' | 'topic' | 'brand' | 'real'>) {
  // A business's own ad never comes back once they've said no to it.
  if (ad.real) void money('POST', '/api/ad-sessions/dislike', { ad: ad.id });
  setInterests((list) => {
    const why = `You didn’t like the ${ad.brand} ad`;
    const known = list.find((i) => i.id === ad.topic);
    if (!known) return [...list, { id: ad.topic, often: 0, why }];
    return list.map((i) => (i === known ? { ...i, often: (i.often === 2 ? 1 : 0) as HowOften, why } : i));
  });
}

export const setPlanet = (planet: PlanetId) => save({ planet });
export const setRegion = (region: Choices['region']) => save({ region });
export const setLanguages = (languages: Choices['languages']) => save({ languages });
export const setLearn = (learn: boolean) => save({ learn });
export const setPaused = (paused: boolean) => save({ paused });
export const saveSettings = (settings: Choices['settings']) => save({ settings });
export const saveSecurity = (security: Choices['security']) => save({ security });

export function waitFor(words: string) {
  const { waitingFor } = profile.get();
  if (!waitingFor.includes(words)) save({ waitingFor: [...waitingFor, words] });
}

/** For changes that can't wait, such as locking someone out. */
export async function change(path: string, body: object, guess: Partial<Profile>) {
  const before = profile.get();
  profile.set({ ...before, ...guess });
  onTheWay++;
  const done = await api<Profile>('POST', path, body);
  onTheWay--;
  if (done.ok) return profile.set({ ...profile.get(), closedAt: done.data.closedAt, others: done.data.others, security: done.data.security, paused: done.data.paused });
  if (done.status === 401) return signedOut();
  profile.set(before);
  trouble.set('That didn’t work. Try it again.');
}

export async function signOut() {
  flush();
  await sending;
  const done = await api('POST', '/api/auth/sign-out');
  if (!done.ok) return trouble.set('We couldn’t sign you out. Try it again.');
  signedOut();
}

/** Anything here that doesn't work says why. Each answers whether it worked. */
async function ask(path: string, body?: object) {
  const done = await money('POST', path, body);
  trouble.set(done.ok ? null : done.message);
  return done.ok;
}

export const passIdCheck = () => ask('/api/users/me/id-check');
export const addSkills = (skills: readonly string[]) => ask('/api/rankings/skills', { skills });
export const reachRank = (rank: Rank) => ask('/api/rankings', { rank });

/** The server pays out whatever is there, even under the usual minimum, then starts the 30 days. */
export async function closeAccount() {
  if (profile.get().closedAt) return;
  await change('/api/users/me/closed', { closed: true }, { closedAt: new Date().toISOString(), paused: false, others: [] });
  await lookAtMoney();
}

/** Money that's already on its way still arrives. Everything else is as they left it. */
export const reopenAccount = () => void change('/api/users/me/closed', { closed: false }, { closedAt: null });

/** SAMPLE: opens someone made up, with clean browser records to match. */
export function showSample(person: Profile) {
  openPerson(person);
  startNews('sample');
}
