import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { firstRules } from '@/features/admin/rules';
import { answerInvite, businessOf, invite, invitesFor, removeMember, saveCompany, saveOwner, saveSettings, sendProof, setJob, startBusiness } from './businesses';
import type { Db } from './db';
import { createProfile } from './people';
import { setSample } from './samples';
import { readStaffSession, startSession, startStaffSession } from './sessions';
import { signUpRules } from './records';
import { adminRecords, doCommand, staffArrives, staffPhone } from './staff';
import { days, emptyDb, minutes, refusal, testDb, userFor } from './testing';

const now = new Date('2026-12-24T12:00:00Z');
let db: Db;
let n = 0;
const user = (email = `boss${++n}@firm.example`) => db.tx((t) => userFor(t, { kind: 'email', value: email }, now));
const company = { name: 'Kettle Co', website: 'kettle.example', address: '1 High St', registration: '' };
const boss = { name: 'Clara Dunn', job: 'Owner', email: 'clara@kettle.example', phone: '(555) 010-0199' };

const open = async () => {
  const owner = await user();
  await startBusiness(db, owner, { company: 'Kettle' }, now);
  await saveCompany(db, owner, company);
  await saveOwner(db, owner, boss, now);
  return owner;
};
const join = async (owner: string, role: string) => {
  const email = `crew${++n}@firm.example`;
  await invite(db, owner, { email }, now);
  const worker = await user(email);
  const [asked] = await invitesFor(db, worker);
  await answerInvite(db, worker, asked!.id, true, now);
  await setJob(db, owner, { id: asked!.id, role });
  return worker;
};

beforeAll(async () => {
  db = await testDb();
});
afterAll(() => db.close());

describe('a business', () => {
  it('is started once, by someone with an email', async () => {
    const owner = await user();
    await startBusiness(db, owner, { company: 'Kettle' }, now);
    await startBusiness(db, owner, { company: 'Another' }, now);
    expect((await businessOf(db, owner))!.company.name).toBe('Kettle');
    const phone = await db.tx((t) => userFor(t, { kind: 'phone', value: '15550100111' }, now));
    expect(await refusal(startBusiness(db, phone, { company: 'X' }, now))).toMatch(/work email/);
  });

  it('is only finished once both forms are filled in', async () => {
    const owner = await user();
    await startBusiness(db, owner, { company: 'Kettle' }, now);
    expect(await refusal(saveOwner(db, owner, boss, now))).toMatch(/Fill in/);
    await saveCompany(db, owner, company);
    await saveOwner(db, owner, boss, now);
    expect(await businessOf(db, owner)).toMatchObject({ joined: true, role: 'owner', you: 'Clara', checks: { email: true, website: false, id: false, passed: null } });
  });

  it('can’t be opened by a stranger', async () => {
    await open();
    const rex = await user();
    expect(await businessOf(db, rex)).toBeNull();
    expect(await refusal(saveCompany(db, rex, company))).toMatch(/not in a business/);
  });
});

describe('a team', () => {
  it('only gets people who say yes', async () => {
    const owner = await open();
    await invite(db, owner, { email: 'Quiet@Firm.example' }, now);
    const quiet = await user('quiet@firm.example');
    expect(await businessOf(db, quiet)).toBeNull();
    const [asked] = await invitesFor(db, quiet);
    expect(asked!.business).toBe('Kettle Co');
    expect(await refusal(answerInvite(db, await user(), asked!.id, true, now))).toMatch(/isn’t there/);
    await answerInvite(db, quiet, asked!.id, false, now);
    expect(await invitesFor(db, quiet)).toEqual([]);
  });

  it('can do what their job says, and nothing more', async () => {
    const owner = await open();
    const [marketing, reports] = [await join(owner, 'marketing'), await join(owner, 'reports')];
    expect((await businessOf(db, marketing))!.role).toBe('marketing');
    expect((await businessOf(db, owner))!.owner.phone).not.toBe('');
    expect((await businessOf(db, marketing))!.owner.phone).toBe('');
    expect(await refusal(saveCompany(db, marketing, company))).toBe('allowed');
    expect(await refusal(saveCompany(db, reports, company))).toMatch(/Ask Clara Dunn/);
    expect(await refusal(saveSettings(db, reports, { mailOften: 'never' }))).toMatch(/doesn’t include/);
    for (const w of [marketing, reports]) {
      expect(await refusal(invite(db, w, { email: 'x@y.example' }, now))).toMatch(/doesn’t include/);
      const me = (await businessOf(db, w))!.team[0]!;
      expect(await refusal(setJob(db, w, { id: me.id, role: 'marketing' }))).toMatch(/doesn’t include/);
    }
  });

  it('has one owner, who can’t be made or removed here', async () => {
    const owner = await open();
    const worker = await join(owner, 'money');
    const { team } = (await businessOf(db, owner))!;
    expect(await refusal(setJob(db, owner, { id: team[0]!.id, role: 'owner' }))).not.toBe('allowed');
    const [top] = await db.query<{ id: string }>(`select id from business_members where user_id = $1`, [owner]);
    await removeMember(db, owner, { id: top!.id });
    expect((await businessOf(db, owner))!.role).toBe('owner');
    await removeMember(db, owner, { id: team[0]!.id });
    expect(await businessOf(db, worker)).toBeNull();
  });

  it('can’t reach into another business', async () => {
    const [one, two] = [await open(), await open()];
    const worker = await join(one, 'marketing');
    const { team } = (await businessOf(db, one))!;
    await removeMember(db, two, { id: team[0]!.id });
    await setJob(db, two, { id: team[0]!.id, role: 'reports' });
    expect((await businessOf(db, worker))!.role).toBe('marketing');
  });
});

describe('the admin center', () => {
  const ask = (who: string, name: string, ...args: unknown[]) => doCommand(db, who, name, args, now);
  const log = async () => (await adminRecords(db, now)).log;

  it('sends the code to the phone of someone who works here, and knows nobody else', async () => {
    expect(await staffPhone(db, 'ella@adquests.example', now)).toMatch(/^\d{10,}$/);
    expect(await staffPhone(db, 'rex@mail.example', now)).toBeNull();
  });

  it('signs staff out after 15 quiet minutes, and the page checking by itself doesn’t count', async () => {
    const token = await startStaffSession(db, 'ella', now);
    expect(await readStaffSession(db, token, minutes(now, 10), false)).toBe('ella');
    expect(await readStaffSession(db, token, minutes(now, 14), true)).toBe('ella');
    expect(await readStaffSession(db, token, minutes(now, 28), true)).toBe('ella');
    expect(await readStaffSession(db, token, minutes(now, 44), false)).toBeNull();
  });

  it('writes down who came in', async () => {
    await staffArrives(db, 'ella@adquests.example', now);
    expect((await log()).some((l) => l.who === 'ella' && l.did === 'signed in')).toBe(true);
  });

  it('checks the job here, not on the screen, and logs only what happened', async () => {
    const before = (await log()).length;
    expect((await ask('jonas', 'sendPayouts', ['p-leo'])).result).toBe('role');
    expect((await ask('ella', 'setRole', 'jonas', 'owner')).result).toBe('role');
    expect((await log()).length).toBe(before);
    expect((await ask('priya', 'sendPayouts', ['p-leo'])).result).toBe('done');
    expect((await ask('priya', 'sendPayouts', ['p-leo'])).result).toBe('rule');
    expect((await log()).length).toBe(before + 1);
  });

  it('refuses commands it doesn’t know, and ones with the wrong things in them', async () => {
    for (const [name, args] of [['perform', []], ['constructor', []], ['pausePayouts', ['leo']], ['pausePayouts', ['leo', 'yes', 'why']], ['setCap', [1.5]], ['flipSwitch', ['doors', true]], ['setRole', ['ella', 'king']], ['proposeRules', ['prices', { fee: 0 }, '2027-01-11', []]]] as const) expect(() => ask('helen', name, ...args)).toThrow(/don’t know how/);
  });

  it('never lets anyone agree to their own change', async () => {
    const { records } = await ask('ella', 'proposeRules', 'platform', { ...firstRules, countries: ['United States', 'Canada'] }, '2026-12-28', []);
    const id = records.proposals.at(-1)!.id;
    expect((await ask('ella', 'agree', id)).result).toBe('rule');
    expect((await signUpRules(db, days(now, 10))).countries).toEqual(['United States']);
    expect((await ask('helen', 'agree', id)).result).toBe('done');
    expect((await signUpRules(db, now)).countries).toEqual(['United States']);
    expect((await signUpRules(db, days(now, 10))).countries).toEqual(['United States', 'Canada']);
  });

  it('can close the door to new people', async () => {
    await ask('ella', 'flipSwitch', 'joining', false);
    expect((await signUpRules(db, now)).open).toBe(false);
    await ask('ella', 'flipSwitch', 'joining', true);
    expect((await signUpRules(db, now)).open).toBe(true);
  });

  it('has a log that even the database won’t change', async () => {
    expect(await refusal(db.query(`update activity_log set did = 'nothing'`))).toMatch(/only be added to/);
    expect(await refusal(db.query('delete from activity_log'))).toMatch(/only be added to/);
    expect(await refusal(db.query('truncate activity_log'))).toMatch(/only be added to/);
  });

  it('lets an owner bring staff in, and closes the door at once when they leave', async () => {
    const { records, result } = await ask('helen', 'addStaff', 'Maya', 'maya@adquests.example', '(555) 010-0133', 'look');
    expect(result).toBe('done');
    const maya = records.staff.find((s) => s.name === 'Maya')!;
    expect(JSON.stringify(records)).not.toContain('5550100133');
    expect(await staffPhone(db, maya.email, now)).toBe('5550100133');
    const token = await startStaffSession(db, maya.id, now);
    expect((await ask(maya.id, 'flipSwitch', 'ads', false)).result).toBe('role');
    await ask('helen', 'removeStaff', maya.id);
    expect(await readStaffSession(db, token, now, true)).toBeNull();
    expect(await staffPhone(db, maya.email, now)).toBeNull();
    expect((await ask('helen', 'removeStaff', 'helen')).result).toBe('rule');
  });

  it('shows real people with their email covered, until someone asks and it’s logged', async () => {
    const id = await user('rex.real@mail.example');
    await createProfile(db, id, { name: 'Rex', birthday: { year: 1990, month: 1, day: 1 }, country: 'United States', interests: ['cars', 'food', 'travel'].map((i) => ({ id: i, often: 1, why: 'x' })), learn: false, messages: false, agreed: true }, { open: true, countries: ['United States'], age: 18, room: null }, now);
    const records = await adminRecords(db, now);
    expect(JSON.stringify(records)).not.toContain('rex.real@');
    const rex = records.people.find((p) => p.real && p.name === 'Rex')!;
    const seen = await ask('ella', 'lookedAtEmail', rex.id);
    expect(seen.shown).toEqual({ id: rex.id, text: 'rex.real@mail.example' });
    expect(seen.records.log[0]).toMatchObject({ who: 'ella', did: 'looked at Rex’s email address' });
    // The sample case has a Rex too. Pausing that one mustn't touch the real one.
    await ask('ella', 'judgeCase', 'phone', 'pause', []);
    expect((await adminRecords(db, now)).people.find((p) => p.id === rex.id)!.paused).toBe(false);
    await ask('ella', 'pausePayouts', rex.id, true, 'Two accounts');
    const after = (await adminRecords(db, now)).people.find((p) => p.id === rex.id)!;
    expect(after).toMatchObject({ paused: true });
    expect(after.history[0]!.text).toBe('Payouts paused: Two accounts');
  });

  it('decides about real businesses, and they hear about it', async () => {
    const owner = await open();
    const b = (await businessOf(db, owner))!;
    const id = `business:${b.id}`;
    expect((await ask('ella', 'judgeBusiness', id, 'yes', '')).result).toBe('rule');
    await sendProof(db, owner, { step: 'website' });
    await sendProof(db, owner, { step: 'id' });
    expect((await ask('ella', 'judgeBusiness', id, 'more', '')).result).toBe('rule');
    await ask('ella', 'judgeBusiness', id, 'more', 'The photo is blurry');
    expect((await businessOf(db, owner))!.checks).toMatchObject({ id: false, note: 'The photo is blurry' });
    await sendProof(db, owner, { step: 'id' });
    const { records } = await ask('jonas', 'judgeBusiness', id, 'yes');
    expect(records.clients.some((c) => c.id === id)).toBe(true);
    expect((await businessOf(db, owner))!.checks.passed).toBe(now.toISOString());
    // A new address means a new check.
    await saveCompany(db, owner, { ...company, address: '2 High St' });
    expect((await businessOf(db, owner))!.checks.passed).toBeNull();
  });
});

describe('the sample people', () => {
  it('can be put back as often as you like', async () => {
    for (const as of ['person', 'strido', 'new-business', 'ella']) for (let i = 0; i < 2; i++) await db.tx((t) => setSample(t, { as, fresh: true }, now));
    const lines = await db.query<{ n: number }>('select count(distinct book)::int as n from activity_log');
    expect(lines[0]!.n).toBeGreaterThan(1);
  });

  it('don’t exist on a hosted app', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://somewhere');
    vi.stubEnv('PAYMENOW_DEMO', 'on');
    expect(await refusal(setSample(db, { as: 'helen' }, now))).toMatch(/nothing here/);
    vi.unstubAllEnvs();
  });

  it('leave a hosted admin center empty, apart from its owner', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const other = await emptyDb();
    // Forgotten on the first start, then filled in.
    expect(await staffPhone(other, 'boss@firm.example', now)).toBeNull();
    vi.stubEnv('PAYMENOW_OWNER_NAME', 'Boss');
    vi.stubEnv('PAYMENOW_OWNER_EMAIL', 'Boss@firm.example');
    vi.stubEnv('PAYMENOW_OWNER_PHONE', '+1 (555) 010-0123');
    expect(await staffPhone(other, 'boss@firm.example', now)).toBe('15550100123');
    const a = await adminRecords(other, now);
    expect([a.staff.length, a.people.length, a.payouts.length, a.log.length]).toEqual([1, 0, 0, 0]);
    // Changing the settings later can't add a second owner.
    vi.stubEnv('PAYMENOW_OWNER_EMAIL', 'sly@firm.example');
    expect(await staffPhone(other, 'sly@firm.example', now)).toBeNull();
    await other.close();
    vi.unstubAllEnvs();
    // Starting a second database takes a while when every test is running at once.
  }, 20_000);
});

it('a session belongs to one person', async () => {
  const [a, b] = [await user(), await user()];
  expect(await startSession(db, a, '', now)).not.toBe(await startSession(db, b, '', now));
});
