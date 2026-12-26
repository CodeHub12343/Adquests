import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { settingsFor } from '@/features/news/settings';
import { invitesFor, inviteWaits } from './businesses';
import { sendCode, triesPerCode, useCode, type Address } from './codes';
import type { Db } from './db';
import { hashPassword, isPassword } from './passwords';
import { answerForDevice, createProfile, profileOf, saveChoices, setClosed, waitForCountry, type SignUpRules } from './people';
import { endSession, readSession, startSession, sweep } from './sessions';
import { askForPassword, askToConfirm, changePassword, confirmEmail, join, resetPassword, signIn as signInWith } from './signIn';
import { days, minutes, refusal, testDb, userFor } from './testing';

const now = new Date('2026-12-24T12:00:00Z');
const rules: SignUpRules = { open: true, countries: ['United States'], age: 18, room: null };
const details = { name: 'Clara', birthday: { year: 2000, month: 2, day: 29 }, country: 'United States', interests: ['cars', 'food', 'travel'].map((id) => ({ id, often: 1, why: 'You picked this' })), learn: false, messages: false, agreed: true };

let db: Db;
let n = 0;
/** Somebody new each time, so tests don't share limits. */
const someone = (): Address => ({ kind: 'email', value: `person${++n}@mail.example` });
const code = async (a: Address, at = now) => (await sendCode(db, a.value, '15550100100', `ip${n}`, at)).shown!;
const other = (c: string) => (c === '111111' ? '222222' : '111111');
const member = async () => {
  const id = await db.tx((t) => userFor(t, someone(), now));
  await createProfile(db, id, details, rules, now);
  return id;
};
const signIn = async (user: string, at = now, agent = 'iPhone') => (await readSession(db, await startSession(db, user, agent, at), at))!;

beforeAll(async () => {
  db = await testDb();
});
afterAll(() => db.close());

describe('staff codes', () => {
  it('work once', async () => {
    const a = someone();
    const c = await code(a);
    expect(c).toMatch(/^\d{6}$/);
    expect(await useCode(db, a.value, c, now)).toBe('right');
    expect(await useCode(db, a.value, c, now)).toBe('dead');
  });

  it('are never saved as they are', async () => {
    const a = someone();
    const c = await code(a);
    expect(JSON.stringify(await db.query('select * from sign_in_codes where value = $1', [a.value]))).not.toContain(`"${c}"`);
  });

  it('die after five wrong tries, even for the right code', async () => {
    const a = someone();
    const c = await code(a);
    for (let i = 1; i < triesPerCode; i++) expect(await useCode(db, a.value, other(c), now)).toBe('wrong');
    expect(await useCode(db, a.value, other(c), now)).toBe('dead');
    expect(await useCode(db, a.value, c, now)).toBe('dead');
  });

  it('stop after ten minutes, or when a newer one is sent', async () => {
    const a = someone();
    const first = await code(a);
    expect(await useCode(db, a.value, first, minutes(now, 11))).toBe('dead');
    const b = someone();
    const old = await code(b);
    const newer = await code(b, minutes(now, 1));
    if (old !== newer) expect(await useCode(db, b.value, old, minutes(now, 1))).toBe('wrong');
    expect(await useCode(db, b.value, newer, minutes(now, 1))).toBe('right');
  });

  it('can be asked for again straight after one is used, but not before', async () => {
    const a = someone();
    const first = await code(a);
    expect(await code(a, minutes(now, 0.1))).toBe(first);
    await useCode(db, a.value, first, minutes(now, 0.1));
    const second = await code(a, minutes(now, 0.2));
    expect(await useCode(db, a.value, second, minutes(now, 0.2))).toBe('right');
  });

  it('say nothing about who works here, even when they can’t be sent', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('PAYMENOW_DEMO', 'off');
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const [staff, stranger] = [someone().value, someone().value];
    const said = await refusal(sendCode(db, staff, '15550100100', 'x', now));
    expect(said).toMatch(/can’t send text messages/);
    expect(await refusal(sendCode(db, stranger, null, 'x', now))).toBe(said);
    // And it doesn't use up one of theirs.
    expect(await db.query('select 1 from sign_in_codes where value = $1', [staff])).toHaveLength(0);
    quiet.mockRestore();
    vi.unstubAllEnvs();
  });

  it('only work for the person they were sent to', async () => {
    const [a, b] = [someone(), someone()];
    const c = await code(a);
    expect(await useCode(db, b.value, c, now)).toBe('dead');
  });

  it('can’t be asked for without end', async () => {
    const a = someone().value;
    const ask = (at: Date) => sendCode(db, a, null, 'one', at);
    for (let i = 0; i < 100; i++) await ask(minutes(now, i / 2));
    expect(await refusal(ask(minutes(now, 51)))).toMatch(/lot of codes/);
    expect((await sendCode(db, someone().value, null, 'two', now)).shown).toBeUndefined();
  });
});

describe('passwords', () => {
  const good = 'green tables sing';
  let place = 0;
  const from = () => `place${++place}`;
  const fresh = async () => {
    const email = someone().value;
    return { email, user: await join(db, { email, password: good }, from(), now) };
  };
  const key = async (email: string, at = now) => (await askForPassword(db, { email }, from(), at)).shown!.split('#')[1]!;

  it('are kept only as a slow hash, different every time', async () => {
    const [one, two] = await Promise.all([hashPassword(good), hashPassword(good)]);
    expect(one).not.toBe(two);
    expect(one).not.toContain(good);
    expect(await isPassword(good, one)).toBe(true);
    expect(await isPassword(`${good} `, one)).toBe(false);
    expect(await isPassword(good, null)).toBe(false);
    await fresh();
    expect(JSON.stringify([await db.query('select * from passwords'), await db.query('select * from sign_in_tries')])).not.toMatch(/green|person\d+@/);
  });

  it('let the right person in, however they type their email', async () => {
    const { email, user } = await fresh();
    expect(await signInWith(db, { email: ` ${email.toUpperCase()} `, password: good }, from(), now)).toBe(user);
  });

  it('say the same thing for a wrong password and an unknown email', async () => {
    const { email } = await fresh();
    const wrong = await refusal(signInWith(db, { email, password: 'wrong tables sing' }, from(), now));
    expect(wrong).toMatch(/don’t match/);
    expect(await refusal(signInWith(db, { email: someone().value, password: good }, from(), now))).toBe(wrong);
    for (const password of [undefined, null, 7, '', {}, 'x'.repeat(5000)]) expect(await refusal(signInWith(db, { email, password }, from(), now))).not.toBe('allowed');
  });

  it('can’t be guessed over and over, even all at once', async () => {
    const { email, user } = await fresh();
    await createProfile(db, user, details, rules, now);
    const said = await Promise.all(Array.from({ length: 14 }, (_, i) => refusal(signInWith(db, { email, password: `guess number ${i}` }, 'thief', now))));
    expect(said.filter((s) => /don’t match/.test(s))).toHaveLength(10);
    expect(await refusal(signInWith(db, { email, password: good }, 'thief', now))).toMatch(/lot of tries/);
    // Signing up again is no way around it, and the owner still gets in from their own place.
    expect(await refusal(join(db, { email, password: good }, 'thief', now))).toMatch(/lot of tries/);
    expect(await signInWith(db, { email, password: good }, 'home', now)).toBe(user);
    expect(await signInWith(db, { email, password: good }, 'thief', minutes(now, 16))).toBe(user);
  }, 20_000);

  it('have to be good enough on the server too', async () => {
    const email = someone().value;
    for (const password of ['short', 'password123', email, undefined]) expect(await refusal(join(db, { email, password }, from(), now))).not.toBe('allowed');
    expect(await db.query('select 1 from contacts where value = $1', [email])).toHaveLength(0);
  });

  it('protect an account from someone signing up with its email', async () => {
    const { email, user } = await fresh();
    await createProfile(db, user, details, rules, now);
    expect(await refusal(join(db, { email, password: 'another one entirely' }, from(), now))).toMatch(/already has an account/);
    expect(await join(db, { email, password: good }, from(), now)).toBe(user);
  });

  it('let someone start again after leaving sign-up half done', async () => {
    const { email, user } = await fresh();
    const again = await join(db, { email, password: 'another one entirely' }, from(), now);
    expect(again).not.toBe(user);
    expect(await db.query('select 1 from users where id = $1', [user])).toHaveLength(0);
  });

  it('make one account when the button is pressed twice', async () => {
    const email = someone().value;
    await Promise.allSettled([1, 2].map(() => join(db, { email, password: good }, from(), now)));
    expect(await db.query('select 1 from contacts where value = $1', [email])).toHaveLength(1);
  });

  it('can be set again with a link, which signs everyone else out and shows the email is theirs', async () => {
    const { email, user } = await fresh();
    const old = await startSession(db, user, 'Mac', now);
    const k = await key(email);
    expect(JSON.stringify(await db.query('select * from email_links'))).not.toContain(k);
    expect(await resetPassword(db, { key: k, password: 'brand new words here' }, now)).toBe(user);
    expect(await readSession(db, old, now)).toBeNull();
    expect(await refusal(signInWith(db, { email, password: good }, from(), now))).toMatch(/don’t match/);
    expect(await signInWith(db, { email, password: 'brand new words here' }, from(), now)).toBe(user);
    expect(await db.query('select 1 from contacts where user_id = $1 and confirmed_at is not null', [user])).toHaveLength(1);
  });

  it('links work once, for half an hour, and only the newest', async () => {
    const { email } = await fresh();
    const first = await key(email);
    const second = await key(email);
    const set = (k: unknown, at = now) => refusal(resetPassword(db, { key: k, password: 'brand new words here' }, at));
    expect(await set(first)).toMatch(/stopped working/);
    expect(await set(second, minutes(now, 31))).toMatch(/stopped working/);
    expect(await refusal(resetPassword(db, { key: second, password: 'password1' }, now))).toMatch(/easy to guess/);
    const both = await Promise.all([set(second), set(second)]);
    expect(both.filter((s) => s === 'allowed')).toHaveLength(1);
    for (const odd of [undefined, '', "' or 1=1 --", 'x'.repeat(43)]) expect(await set(odd)).toMatch(/stopped working/);
  });

  it('give someone who used to sign in with a code a way back', async () => {
    const a = someone();
    const user = await userFor(db, a, now);
    expect(await refusal(signInWith(db, { email: a.value, password: good }, from(), now))).toMatch(/don’t match/);
    expect(await resetPassword(db, { key: await key(a.value), password: good }, now)).toBe(user);
  });

  it('links say nothing about who has an account, and say so when they can’t be sent', async () => {
    expect(await askForPassword(db, { email: someone().value }, from(), now)).toEqual({});
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('PAYMENOW_DEMO', 'off');
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { email } = await fresh();
    const [mine, nobody] = [await refusal(askForPassword(db, { email }, from(), now)), await refusal(askForPassword(db, { email: someone().value }, from(), now))];
    expect(mine).toMatch(/can’t send emails/);
    expect(nobody).toBe(mine);
    quiet.mockRestore();
    vi.unstubAllEnvs();
  });

  it('can be changed by someone who knows the old one, and everywhere else is signed out', async () => {
    const { email, user } = await fresh();
    const [here, there] = [await signIn(user), await startSession(db, user, 'Mac', now)];
    const link = await key(email);
    expect(await refusal(changePassword(db, here, { current: 'not this one', password: 'brand new words here' }, from(), now))).toMatch(/not your password/);
    await changePassword(db, here, { current: good, password: 'brand new words here' }, from(), now);
    expect(await readSession(db, there, now)).toBeNull();
    expect(await db.query('select 1 from sessions where id = $1', [here.id])).toHaveLength(1);
    expect(await refusal(resetPassword(db, { key: link, password: good }, now))).toMatch(/stopped working/);
  });

  it('don’t show an email is theirs, so nobody can walk into a team by typing a teammate’s address', async () => {
    const [{ email, user }, thief] = [await fresh(), await fresh()];
    const [b] = await db.query<{ id: string }>(`insert into businesses (name, owner_email) values ('Kettle', 'boss@firm.example') returning id`);
    await db.query(`insert into business_members (business_id, name, email, role) values ($1, 'New', $2, 'reports')`, [b!.id, email]);
    expect(await invitesFor(db, user)).toEqual([]);
    expect(await inviteWaits(db, user)).toBe(true);
    expect(await inviteWaits(db, thief.user)).toBe(false);
    const k = (await askToConfirm(db, user, from(), now)).shown!.split('#')[1]!;
    // Someone else's browser can't use it, and it can't set a password.
    expect(await refusal(confirmEmail(db, await signIn(thief.user), { key: k }, now))).toMatch(/stopped working/);
    expect(await refusal(resetPassword(db, { key: k, password: 'brand new words here' }, now))).toMatch(/stopped working/);
    await confirmEmail(db, await signIn(user), { key: k }, now);
    expect(await invitesFor(db, user)).toMatchObject([{ business: 'Kettle' }]);
    expect(await refusal(askToConfirm(db, user, from(), now))).toMatch(/already/);
  });
});

describe('being signed in', () => {
  it('needs the exact token, which isn’t saved anywhere', async () => {
    const user = await member();
    const token = await startSession(db, user, 'iPhone', now);
    expect((await readSession(db, token, now))?.userId).toBe(user);
    expect(await readSession(db, `${token}x`, now)).toBeNull();
    expect(JSON.stringify(await db.query('select * from sessions'))).not.toContain(token);
    await endSession(db, token);
    expect(await readSession(db, token, now)).toBeNull();
  });

  it('ends after 30 quiet days, and after 90 however busy', async () => {
    const user = await member();
    const quiet = await startSession(db, user, '', now);
    expect(await readSession(db, quiet, days(now, 31))).toBeNull();
    const busy = await startSession(db, user, '', now);
    for (const d of [20, 40, 60, 80, 89]) expect(await readSession(db, busy, days(now, d))).not.toBeNull();
    expect(await readSession(db, busy, days(now, 91))).toBeNull();
  });

  it('warns the other device about a new one, and can lock it out', async () => {
    const user = await member();
    const mine = await signIn(user);
    expect((await profileOf(db, mine))!.others).toEqual([]);
    const theirs = await startSession(db, user, 'Android', now);
    const [stranger] = (await profileOf(db, mine))!.others;
    expect(stranger).toMatchObject({ name: 'Android phone', unknown: true });
    await answerForDevice(db, mine, stranger!.id, 'stranger', now);
    expect(await readSession(db, theirs, now)).toBeNull();
    expect((await profileOf(db, mine))!.security.faceCheck).toBe(true);
  });

  it('can’t be ended by somebody else', async () => {
    const [ella, rex] = [await signIn(await member()), await signIn(await member())];
    await answerForDevice(db, rex, ella.id, 'stranger', now);
    expect(await db.query('select 1 from sessions where id = $1', [ella.id])).toHaveLength(1);
  });
});

describe('signing up', () => {
  const fresh = () => db.tx((t) => userFor(t, someone(), now));
  const tryTo = async (change: object, r = rules) => refusal(createProfile(db, await fresh(), { ...details, ...change }, r, now));

  it('checks everything the screens checked', async () => {
    expect(await tryTo({})).toBe('allowed');
    expect(await tryTo({ birthday: { year: 2008, month: 12, day: 25 } })).toMatch(/18 or over/);
    expect(await tryTo({ birthday: { year: 2008, month: 12, day: 24 } })).toBe('allowed');
    expect(await tryTo({ birthday: { year: 2001, month: 2, day: 29 } })).toMatch(/birthday/);
    expect(await tryTo({ country: 'Canada' })).toMatch(/not open/);
    expect(await tryTo({ country: 'Atlantis' })).toMatch(/not open/);
    expect(await tryTo({ interests: details.interests.slice(1) })).toMatch(/at least 3/);
    expect(await tryTo({ interests: [...details.interests, details.interests[0]] })).toMatch(/interests/);
    expect(await tryTo({ agreed: false })).toMatch(/agree/);
    expect(await tryTo({ name: '   ' })).toMatch(/name/);
  });

  it('follows the rules staff have set', async () => {
    expect(await tryTo({ country: 'Canada' }, { ...rules, countries: ['Canada'] })).toBe('allowed');
    expect(await tryTo({ birthday: { year: 2006, month: 1, day: 1 } }, { ...rules, age: 21 })).toMatch(/21 or over/);
    expect(await tryTo({}, { ...rules, open: false })).toMatch(/not taking new people/);
  });

  it('happens once', async () => {
    expect(await refusal(createProfile(db, await member(), details, rules, now))).toMatch(/already have/);
  });

  it('forgets someone who left halfway', async () => {
    const [left, stayed] = [await fresh(), await member()];
    await sweep(db, days(now, 2));
    expect((await db.query<{ id: string }>('select id from users where id = any($1::uuid[])', [[left, stayed]])).map((u) => u.id)).toEqual([stayed]);
  });
});

describe('an account', () => {
  it('saves what people choose', async () => {
    const me = await signIn(await member());
    await saveChoices(db, me.userId, { planet: 'pink', learn: true, waitingFor: ['boats', 'boats'], interests: [{ id: 'gaming', often: 2, why: 'You picked this' }] }, now);
    expect(await profileOf(db, me)).toMatchObject({ name: 'Clara', birthday: details.birthday, learn: true, waitingFor: ['boats'], interests: [{ id: 'gaming', often: 2 }] });
  });

  it('won’t change what rewards depend on, or anything it doesn’t know', async () => {
    const me = await signIn(await member());
    for (const change of [{ rank: 'Diamond' }, { country: 'Canada' }, { name: 'Rex' }, { birthday: details.birthday }, { closedAt: null }, { planet: 'x; drop table users' }, { learn: 'yes' }]) expect(await refusal(saveChoices(db, me.userId, change, now))).not.toBe('allowed');
  });

  it('keeps security messages on, whatever was sent', async () => {
    const me = await signIn(await member());
    const usual = settingsFor('new', true);
    await saveChoices(db, me.userId, { settings: { ...usual, hear: { ...usual.hear, security: [] } } }, now);
    expect((await profileOf(db, me))!.settings.hear.security).toEqual(['phone', 'email', 'text']);
  });

  it('can be closed, which signs out everywhere else, and opened again', async () => {
    const user = await member();
    const me = await signIn(user);
    const elsewhere = await startSession(db, user, 'Mac', now);
    await setClosed(db, me, true, now);
    expect((await profileOf(db, me))!.closedAt).toBe(now.toISOString());
    expect(await readSession(db, elsewhere, now)).toBeNull();
    await setClosed(db, me, false, now);
    expect((await profileOf(db, me))!.closedAt).toBeNull();
  });

  it('puts them on a country’s list, once', async () => {
    const user = await db.tx((t) => userFor(t, someone(), now));
    await waitForCountry(db, user, 'Ghana', now);
    await waitForCountry(db, user, 'Ghana', now);
    expect(await db.query('select 1 from waiting_countries where country = $1', ['Ghana'])).toHaveLength(1);
    expect(await refusal(waitForCountry(db, user, 'Atlantis', now))).toMatch(/don’t know/);
  });
});
