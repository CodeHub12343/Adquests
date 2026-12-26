import { countryList } from '@/data/countries';
import type { Contact } from '@/features/account/contact';
import { isInterest, isPlanetId, usualSecurity, type Choices, type Device, type Interest, type Profile } from '@/features/account/profile';
import { languages, places, type Language, type Place } from '@/features/business/types';
import { isSettings, settingsFor, type Settings } from '@/features/news/settings';
import { ageOn, daysIn, fewestInterests } from '@/features/signup/rules';
import type { Address } from './codes';
import type { Db } from './db';
import { isId, list, oneOf, Refused, text, yes, type Body } from './refused';
import type { Session } from './sessions';

const json = JSON.stringify;

export const note = (db: Db, userId: string, said: string, now: Date) => db.query('insert into account_events (user_id, at, said) values ($1, $2, $3)', [userId, now, said]);

export const usedBrowser = (db: Db, userId: string, mark: string, now: Date) =>
  db.query('insert into device_marks (mark, user_id, first_at, last_at) values ($1, $2, $3, $3) on conflict (mark, user_id) do update set last_at = excluded.last_at', [mark, userId, now]);

export const hasProfile = async (db: Db, userId: string) => (await db.query('select 1 from profiles where user_id = $1', [userId])).length > 0;

/** (555) 010-0142 for the US, +234… for anywhere else. */
export const showPhone = (digits: string) => (/^1\d{10}$/.test(digits) ? `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}` : `+${digits}`);

type Row = {
  name: string;
  birthday: string;
  country: string;
  learn: boolean;
  planet: string;
  waiting_for: string[];
  paused: boolean;
  settings: Settings;
  security: Partial<typeof usualSecurity>;
  joined_at: Date;
  closed_at: Date | null;
  region: Place | null;
  languages: Language[];
};

export async function devicesOf(db: Db, me: Session): Promise<Device[]> {
  const rows = await db.query<{ id: string; device: string; kind: Device['kind']; place: string | null; made_at: Date; seen_at: Date; known: boolean }>(
    'select id, device, kind, place, made_at, seen_at, known from sessions where user_id = $1 and id <> $2 and ends_at > now() order by known, seen_at desc',
    [me.userId, me.id],
  );
  return rows.map((s) => ({ id: s.id, name: s.device, kind: s.kind, ...(s.place && { place: s.place }), at: (s.known ? s.seen_at : s.made_at).toISOString(), ...(!s.known && { unknown: true }) }));
}

/** Everything the app shows someone about themselves, or null if they haven't finished signing up. */
export async function profileOf(db: Db, me: Session): Promise<Profile | null> {
  const [p] = await db.query<Row>(
    'select p.name, p.birthday::text as birthday, p.country, p.learn, p.planet, p.waiting_for, p.paused, p.settings, p.security, p.joined_at, p.region, p.languages, u.closed_at from profiles p join users u on u.id = p.user_id where p.user_id = $1',
    [me.userId],
  );
  if (!p) return null;
  const [contact] = await db.query<Address>('select kind, value from contacts where user_id = $1 order by confirmed_at limit 1', [me.userId]);
  const interests = await db.query<{ id: string; often: number; why: string }>('select topic as id, often, why from interests where user_id = $1 order by place', [me.userId]);
  const [year, month, day] = p.birthday.split('-').map(Number) as [number, number, number];
  return {
    id: me.userId,
    name: p.name,
    contact: { kind: contact!.kind, value: contact!.kind === 'phone' ? showPhone(contact!.value) : contact!.value } satisfies Contact,
    birthday: { year, month, day },
    country: p.country,
    interests: interests.filter(isInterest),
    learn: p.learn,
    planet: isPlanetId(p.planet) ? p.planet : 'green',
    waitingFor: p.waiting_for,
    paused: p.paused,
    settings: p.settings,
    security: { ...usualSecurity, ...p.security },
    region: p.region,
    languages: p.languages,
    joinedAt: p.joined_at.toISOString(),
    closedAt: p.closed_at?.toISOString() ?? null,
    others: await devicesOf(db, me),
  };
}

const readInterests = (value: unknown): Interest[] => {
  const all = list(value, 60);
  if (!all.every(isInterest) || new Set(all.map((i) => i.id)).size !== all.length) throw new Refused(400, 'Those interests don’t look right.');
  return all.map(({ id, often, why }) => ({ id, often, why }));
};

async function saveInterests(db: Db, userId: string, all: readonly Interest[]) {
  await db.query('delete from interests where user_id = $1', [userId]);
  for (const [place, i] of all.entries()) await db.query('insert into interests (user_id, place, topic, often, why) values ($1, $2, $3, $4, $5)', [userId, place, i.id, i.often, i.why]);
}

const readRegion = (value: unknown): Place | null => (value === null || value === undefined ? null : oneOf(value, places));
const readLanguages = (value: unknown): Language[] => {
  const all = [...new Set(list(value, languages.length).map((l) => oneOf(l, languages)))];
  if (!all.length) throw new Refused(400, 'Pick at least one language.');
  return all;
};

/** Who may join today. Staff change these in the admin center. */
export type SignUpRules = { open: boolean; countries: readonly string[]; age: number; /** The most people who can have an account. */ room: number | null };

/** How many real accounts are open. */
export const peopleNow = async (db: Db) => (await db.query<{ n: number }>('select count(*)::int as n from profiles p join users u on u.id = p.user_id where u.sample is null and u.closed_at is null'))[0]!.n;

/** Finishes signing up. Everything the screens checked is checked again here, because a screen can be skipped. */
export async function createProfile(db: Db, userId: string, body: Body, rules: SignUpRules, now: Date) {
  if (!rules.open) throw new Refused(403, 'We’re not taking new people right now. Please try again later.');
  if (rules.room !== null) {
    // One at a time, or two people could both take the last place.
    await db.query('select pg_advisory_xact_lock(74208)');
    if ((await peopleNow(db)) >= rules.room) throw new Refused(403, 'We’re full for now. Please try again later.');
  }
  if (await hasProfile(db, userId)) throw new Refused(409, 'You already have an account.', 'known');
  const name = text(body.name, 40, 'Type your name, up to 40 letters.', 1);
  const b = (body.birthday ?? {}) as Record<string, unknown>;
  const [year, month, day] = [b.year, b.month, b.day] as [number, number, number];
  if (![year, month, day].every(Number.isInteger) || year < 1900 || month < 1 || month > 12 || day < 1 || day > daysIn(year, month)) throw new Refused(400, 'That birthday doesn’t look right.');
  if (ageOn({ year, month, day }, now) < rules.age) throw new Refused(403, `You have to be ${rules.age} or over.`);
  const country = countryList.find((c) => c.name === body.country);
  if (!country || !rules.countries.includes(country.name)) throw new Refused(403, 'We’re not open in that country yet.');
  const interests = readInterests(body.interests);
  if (interests.length < fewestInterests) throw new Refused(400, `Pick at least ${fewestInterests} interests.`);
  if (body.agreed !== true) throw new Refused(400, 'You have to agree to the terms first.');
  await db.query('insert into profiles (user_id, name, birthday, country, learn, settings, security, agreed_at, joined_at, region) values ($1, $2, $3::date, $4, $5, $6::jsonb, $7::jsonb, $8, $8, $9)', [
    userId,
    name,
    `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    country.name,
    yes(body.learn),
    json(settingsFor('new', yes(body.messages))),
    json(usualSecurity),
    now,
    country.name === 'United States' ? readRegion(body.region) : null,
  ]);
  await saveInterests(db, userId, interests);
  await note(db, userId, 'Joined', now);
}

/** Saves only what was sent. Names, birthdays and countries aren't here, because rewards depend on them. */
export async function saveChoices(db: Db, userId: string, body: Body, now: Date) {
  const change: Partial<Choices> = {};
  for (const [field, value] of Object.entries(body)) {
    if (field === 'interests') change.interests = readInterests(value);
    else if (field === 'learn') change.learn = yes(value);
    else if (field === 'paused') change.paused = yes(value);
    else if (field === 'region') change.region = readRegion(value);
    else if (field === 'languages') change.languages = readLanguages(value);
    else if (field === 'planet' && isPlanetId(value)) change.planet = value;
    else if (field === 'waitingFor') change.waitingFor = [...new Set(list(value, 50).map((w) => text(w, 80, undefined, 1)))];
    else if (field === 'settings' && isSettings(value)) {
      // Security messages can't be turned off, whatever the screen sent.
      const { hear, quiet } = value;
      change.settings = { hear: { ads: hear.ads, rewards: hear.rewards, withdrawals: hear.withdrawals, security: settingsFor('new', false).hear.security, tips: hear.tips }, quiet: { from: quiet.from, until: quiet.until } };
    } else if (field === 'security') {
      const s = (value ?? {}) as Body;
      change.security = { faceCheck: yes(s.faceCheck), tellMe: yes(s.tellMe) };
    } else throw new Refused(400, 'That can’t be changed here.');
  }
  if (change.interests) await saveInterests(db, userId, change.interests);
  if (change.security) await note(db, userId, `Face check for withdrawals ${change.security.faceCheck ? 'on' : 'off'}`, now);
  await db.query(
    `update profiles set learn = coalesce($2, learn), paused = coalesce($3, paused), planet = coalesce($4, planet),
     waiting_for = coalesce($5::jsonb, waiting_for), settings = coalesce($6::jsonb, settings), security = coalesce($7::jsonb, security),
     region = case when $8 then $9 else region end, languages = coalesce($10::jsonb, languages) where user_id = $1`,
    [userId, change.learn ?? null, change.paused ?? null, change.planet ?? null, change.waitingFor ? json(change.waitingFor) : null, change.settings ? json(change.settings) : null, change.security ? json(change.security) : null, change.region !== undefined, change.region ?? null, change.languages ? json(change.languages) : null],
  );
}

/** Closing signs them out everywhere else. `forget.ts` deletes their details once the time to come back is over. */
export async function setClosed(db: Db, me: Session, closed: boolean, now: Date) {
  const [changed] = await db.query(`update users set closed_at = $2 where id = $1 and (closed_at is null) = $3 returning id`, [me.userId, closed ? now : null, closed]);
  if (!changed) return;
  if (closed) {
    await db.query('delete from sessions where user_id = $1 and id <> $2', [me.userId, me.id]);
    await db.query('update profiles set paused = false where user_id = $1', [me.userId]);
  }
  await note(db, me.userId, closed ? 'Closed the account' : 'Opened the account again', now);
}

/** "It was me", "It wasn't", and signing out of other places. */
export async function answerForDevice(db: Db, me: Session, id: unknown, answer: 'mine' | 'stranger' | 'out' | 'all', now: Date) {
  if (answer === 'all') {
    await db.query('delete from sessions where user_id = $1 and id <> $2', [me.userId, me.id]);
    return note(db, me.userId, 'Signed out everywhere else', now);
  }
  if (!isId(id)) throw new Refused(400, 'We couldn’t find that device.');
  if (answer === 'mine') return db.query('update sessions set known = true where user_id = $1 and id = $2', [me.userId, id]);
  const [gone] = await db.query<{ device: string }>('delete from sessions where user_id = $1 and id = $2 and id <> $3 returning device', [me.userId, id, me.id]);
  if (gone) await note(db, me.userId, answer === 'stranger' ? `Said a sign-in on ${gone.device} wasn’t them` : `Signed out of ${gone.device}`, now);
  if (answer === 'stranger') await db.query(`update profiles set security = security || '{"faceCheck": true}'::jsonb where user_id = $1`, [me.userId]);
}

/** It's the email they signed up with. They may not have confirmed it, so the one message we send there has to be easy to say no to. */
export async function waitForCountry(db: Db, userId: string, country: unknown, now: Date) {
  if (!countryList.some((c) => c.name === country)) throw new Refused(400, 'We don’t know that country.');
  await db.query('insert into waiting_countries (country, kind, value, at) select $2, kind, value, $3 from contacts where user_id = $1 on conflict do nothing', [userId, country, now]);
}

