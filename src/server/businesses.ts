import { contactProblem } from '@/features/account/contact';
import { isAlerts, looksLikeSite, type BusinessAccess } from '@/features/business/access';
import { mayDo, roleIds, type Ability } from '@/features/business/team';
import { alertNames, type AlertId, type Role } from '@/features/business/types';
import type { Db } from './db';
import { isId, oneOf, Refused, text, yes, type Body } from './refused';

type Row = {
  id: string;
  role: Role;
  you: string;
  joined_at: Date | null;
  name: string;
  website: string;
  address: string;
  registration: string;
  owner_name: string;
  owner_job: string;
  owner_email: string;
  owner_phone: string;
  website_checked: boolean;
  id_checked: boolean;
  email_checked: boolean;
  passed_at: Date | null;
  refused_at: Date | null;
  note: string | null;
  settings: BusinessAccess['settings'];
};

const emailOf = async (db: Db, userId: string) => (await db.query<{ value: string }>(`select value from contacts where user_id = $1 and kind = 'email' order by confirmed_at limit 1`, [userId]))[0]?.value;
/** Only once they've opened a link we sent there. Otherwise anyone could type a teammate's email and walk in. */
const provenEmail = async (db: Db, userId: string) => (await db.query<{ value: string }>(`select value from contacts where user_id = $1 and kind = 'email' and confirmed_at is not null limit 1`, [userId]))[0]?.value;

/** "ella.dunn@…" becomes "Ella.dunn" until someone tells us their name. */
const nameFrom = (email: string) => {
  const name = email.split('@')[0]!.slice(0, 14);
  return name.charAt(0).toUpperCase() + name.slice(1);
};

async function read(db: Db, where: string, id: string): Promise<BusinessAccess | null> {
  const [b] = await db.query<Row>(
    `select b.id, m.role, m.name as you, b.joined_at, b.name, b.website, b.address, b.registration, b.owner_name, b.owner_job, b.owner_email, b.owner_phone,
       b.website_checked, b.id_checked, b.passed_at, b.refused_at, b.note, b.settings,
       exists (select 1 from business_members o join contacts c on c.user_id = o.user_id where o.business_id = b.id and o.role = 'owner' and c.kind = 'email' and c.confirmed_at is not null) as email_checked
     from business_members m join businesses b on b.id = m.business_id
     where ${where} = $1 and m.joined_at is not null order by (m.role = 'owner') desc, m.joined_at desc limit 1`,
    [id],
  );
  if (!b) return null;
  const team = await db.query<{ id: string; name: string; email: string; role: Role; joined_at: Date | null }>(`select id, name, email, role, joined_at from business_members where business_id = $1 and role <> 'owner' order by made_at, email`, [b.id]);
  return {
    id: b.id,
    role: b.role,
    you: b.you,
    joined: b.joined_at !== null,
    company: { name: b.name, website: b.website, address: b.address, registration: b.registration },
    // The phone number is for us to call them on. Their team doesn't need it.
    owner: { name: b.owner_name, job: b.owner_job, email: b.owner_email, phone: b.role === 'owner' ? b.owner_phone : '' },
    checks: { email: b.email_checked, website: b.website_checked, id: b.id_checked, passed: b.passed_at?.toISOString() ?? null, ...(b.note && { note: b.note }), ...(b.refused_at && { refused: true }) },
    team: team.map(({ id, name, email, role, joined_at }) => ({ id, name, email, role, ...(!joined_at && { invited: true }) })),
    settings: b.settings,
  };
}

/** The business this person works for: their own first, then the last one they joined. */
export const businessOf = (db: Db, userId: string) => read(db, 'm.user_id', userId);
/** The same business as its owner sees it, for decisions our staff make. */
export const businessById = (db: Db, id: string) => read(db, 'm.business_id', id);

/** Teams that have asked for this person and are waiting for a yes. Nobody is put in a team without one. */
export async function invitesFor(db: Db, userId: string): Promise<{ id: string; business: string }[]> {
  const email = await provenEmail(db, userId);
  return email ? db.query(`select m.id, b.name as business from business_members m join businesses b on b.id = m.business_id where m.email = $1 and m.joined_at is null order by m.made_at desc limit 5`, [email]) : [];
}

/** A team has asked for the email they signed up with, but they haven't shown it's theirs. We don't say which team. */
export const inviteWaits = async (db: Db, userId: string) =>
  (await db.query(`select 1 from contacts c join business_members m on m.email = c.value and m.joined_at is null where c.user_id = $1 and c.kind = 'email' and c.confirmed_at is null limit 1`, [userId])).length > 0;

export async function answerInvite(db: Db, userId: string, id: unknown, accept: boolean, now: Date) {
  const email = await provenEmail(db, userId);
  if (!isId(id) || !email) throw new Refused(404, 'That invite isn’t there any more.');
  const rows = accept
    ? await db.query('update business_members set user_id = $1, joined_at = $4 where id = $2 and email = $3 and joined_at is null returning id', [userId, id, email, now])
    : await db.query('delete from business_members where id = $1 and email = $2 and joined_at is null returning id', [id, email]);
  if (!rows.length) throw new Refused(404, 'That invite isn’t there any more.');
}

/** Starts a business for someone who signed up with an email. If they already have one, they get it back. */
export async function startBusiness(db: Db, userId: string, body: Body, now: Date) {
  // Two quick taps mustn't make two businesses.
  await db.query('select pg_advisory_xact_lock(hashtext($1))', [`business:${userId}`]);
  const [owned] = await db.query(`select 1 from business_members where user_id = $1 and role = 'owner'`, [userId]);
  if (owned) return;
  const email = await emailOf(db, userId);
  if (!email) throw new Refused(400, 'A business needs a work email.');
  const name = text(body.company, 80, 'What’s your company called?', 1);
  const [b] = await db.query<{ id: string }>('insert into businesses (made_at, name, owner_email) values ($1, $2, $3) returning id', [now, name, email]);
  await db.query(`insert into business_members (business_id, user_id, name, email, role, made_at, joined_at) values ($1, $2, $3, $4, 'owner', $5, $5)`, [b!.id, userId, nameFrom(email), email, now]);
}

/** Every change goes through here first. The person's job is read again each time, so a new job counts straight away. */
async function workplace(db: Db, userId: string, what: Ability): Promise<BusinessAccess> {
  const b = await businessOf(db, userId);
  if (!b) throw new Refused(403, 'You’re not in a business yet.');
  if (!mayDo(b.role, what)) throw new Refused(403, `Your job here doesn’t include that. Ask ${b.owner.name || 'the owner'}.`, 'role');
  return b;
}

const missing = 'Fill in every box that’s marked.';

export async function saveCompany(db: Db, userId: string, body: Body) {
  const b = await workplace(db, userId, 'company');
  const c = { name: text(body.name, 120, 'Add a company name', 1), website: text(body.website, 120), address: text(body.address, 120), registration: text(body.registration, 120) };
  if (c.website && !looksLikeSite(c.website)) throw new Refused(400, 'That website doesn’t look right');
  // A new name or address means a new check. Until then their ads carry on.
  const again = b.checks.passed !== null && (c.name !== b.company.name || c.address !== b.company.address);
  await db.query('update businesses set name = $2, website = $3, address = $4, registration = $5, passed_at = case when $6 then null else passed_at end where id = $1', [b.id, c.name, c.website, c.address, c.registration, again]);
}

/** The second sign-up form. Finishing it puts the business in front of our staff. */
export async function saveOwner(db: Db, userId: string, body: Body, now: Date) {
  const b = await workplace(db, userId, 'team');
  if (!b.company.website || !b.company.address) throw new Refused(400, missing);
  const o = { name: text(body.name, 120, missing, 1), job: text(body.job, 120, missing, 1), email: text(body.email, 120, missing, 1), phone: text(body.phone, 120, missing, 1) };
  if (contactProblem({ kind: 'email', value: o.email })) throw new Refused(400, 'That email doesn’t look right');
  if (contactProblem({ kind: 'phone', value: o.phone })) throw new Refused(400, 'That phone number doesn’t look right');
  await db.query('update businesses set owner_name = $2, owner_job = $3, owner_email = $4, owner_phone = $5, joined_at = coalesce(joined_at, $6) where id = $1', [b.id, o.name, o.job, o.email, o.phone, now]);
  await db.query(`update business_members set name = $2 where business_id = $1 and role = 'owner'`, [b.id, o.name.split(/\s+/)[0]]);
}

/** SAMPLE: both steps are taken on trust until Phase 12 brings a real website and ID check. A person at our end still decides. */
export async function sendProof(db: Db, userId: string, body: Body) {
  const b = await workplace(db, userId, 'team');
  if (b.checks.passed || b.checks.refused) return;
  const step = oneOf(body.step, ['website', 'id'] as const);
  await db.query(`update businesses set ${step === 'website' ? 'website_checked' : 'id_checked'} = true where id = $1`, [b.id]);
}

export async function saveSettings(db: Db, userId: string, body: Body) {
  const b = await workplace(db, userId, 'company');
  const next: BusinessAccess['settings'] = {};
  if (body.alerts !== undefined) {
    if (!isAlerts(body.alerts)) throw new Refused(400, 'Those choices don’t look right.');
    const all = body.alerts;
    next.alerts = Object.fromEntries((Object.keys(alertNames) as AlertId[]).map((id) => [id, { email: yes(all[id].email), text: yes(all[id].text) }])) as typeof next.alerts;
  }
  if (body.mailOften !== undefined) next.mailOften = oneOf(body.mailOften, ['never', 'week', 'month'] as const);
  await db.query('update businesses set settings = settings || $2::jsonb where id = $1', [b.id, JSON.stringify(next)]);
}

const mostPeople = 50;

export async function invite(db: Db, userId: string, body: Body, now: Date) {
  const b = await workplace(db, userId, 'team');
  const email = text(body.email, 120).toLowerCase();
  if (contactProblem({ kind: 'email', value: email })) throw new Refused(400, 'That email doesn’t look right.');
  if (b.team.length >= mostPeople) throw new Refused(400, 'That’s as many people as one team can have.');
  const [made] = await db.query(`insert into business_members (business_id, name, email, role, made_at) values ($1, $2, $3, 'reports', $4) on conflict do nothing returning id`, [b.id, nameFrom(email), email, now]);
  if (!made) throw new Refused(409, 'They’re already in your crew.');
}

export async function setJob(db: Db, userId: string, body: Body) {
  const b = await workplace(db, userId, 'team');
  const role = oneOf(body.role, roleIds.filter((r) => r !== 'owner'));
  if (!isId(body.id)) throw new Refused(404, 'They’re not in your crew.');
  await db.query(`update business_members set role = $3 where business_id = $1 and id = $2 and role <> 'owner'`, [b.id, body.id, role]);
}

export async function removeMember(db: Db, userId: string, body: Body) {
  const b = await workplace(db, userId, 'team');
  if (!isId(body.id)) throw new Refused(404, 'They’re not in your crew.');
  await db.query(`delete from business_members where business_id = $1 and id = $2 and role <> 'owner'`, [b.id, body.id]);
}
