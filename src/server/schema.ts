/**
 * The database, one step at a time. Steps that have run are never edited, only added to.
 * People's private details sit apart from the `users` row, so records that must be kept can outlive them.
 */
export const steps: readonly { id: number; sql: string }[] = [
  {
    id: 1,
    sql: `
create table users (
  id uuid primary key default gen_random_uuid(),
  made_at timestamptz not null default now(),
  closed_at timestamptz,
  payouts_paused boolean not null default false,
  sample text unique
);

create table contacts (
  kind text not null check (kind in ('phone', 'email')),
  value text not null,
  user_id uuid not null references users on delete cascade,
  confirmed_at timestamptz not null,
  primary key (kind, value)
);
create index contacts_user on contacts (user_id);

create table profiles (
  user_id uuid primary key references users on delete cascade,
  name text not null,
  birthday date not null,
  country text not null,
  learn boolean not null default false,
  planet text not null default 'green',
  waiting_for jsonb not null default '[]',
  paused boolean not null default false,
  settings jsonb not null,
  security jsonb not null,
  agreed_at timestamptz not null,
  joined_at timestamptz not null
);

create table interests (
  user_id uuid not null references users on delete cascade,
  place smallint not null,
  topic text not null,
  often smallint not null check (often between 0 and 2),
  why text not null,
  primary key (user_id, topic)
);

create table account_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references users on delete cascade,
  at timestamptz not null,
  said text not null
);
create index account_events_user on account_events (user_id, at desc);

-- The code itself is never kept, only a keyed hash of it.
create table sign_in_codes (
  id uuid primary key,
  door text not null check (door in ('people', 'staff')),
  kind text not null,
  value text not null,
  hash text not null,
  ip text not null,
  made_at timestamptz not null,
  ends_at timestamptz not null,
  tries smallint not null default 0,
  used_at timestamptz
);
create index sign_in_codes_contact on sign_in_codes (door, kind, value, made_at desc);
create index sign_in_codes_ip on sign_in_codes (ip, made_at desc);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  user_id uuid not null references users on delete cascade,
  made_at timestamptz not null,
  seen_at timestamptz not null,
  ends_at timestamptz not null,
  device text not null,
  kind text not null check (kind in ('phone', 'laptop')),
  place text,
  known boolean not null
);
create index sessions_user on sessions (user_id);

create table businesses (
  id uuid primary key default gen_random_uuid(),
  made_at timestamptz not null default now(),
  joined_at timestamptz,
  name text not null,
  website text not null default '',
  address text not null default '',
  registration text not null default '',
  owner_name text not null default '',
  owner_job text not null default '',
  owner_email text not null,
  owner_phone text not null default '',
  website_checked boolean not null default false,
  id_checked boolean not null default false,
  passed_at timestamptz,
  refused_at timestamptz,
  note text,
  stopped boolean not null default false,
  settings jsonb not null default '{}',
  sample text unique
);

create table business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  user_id uuid references users on delete cascade,
  name text not null,
  email text not null,
  role text not null check (role in ('owner', 'marketing', 'campaigns', 'money', 'reports')),
  made_at timestamptz not null default now(),
  joined_at timestamptz,
  unique (business_id, email)
);
create unique index one_owner on business_members (business_id) where role = 'owner';
create index business_members_user on business_members (user_id);
create index business_members_email on business_members (email);

create table staff (
  id text primary key,
  name text not null,
  email text not null,
  phone text not null,
  role text not null check (role in ('owner', 'manager', 'money', 'people', 'safety', 'look')),
  art text not null,
  made_at timestamptz not null default now(),
  left_at timestamptz
);
create unique index staff_email on staff (email) where left_at is null;

create table staff_sessions (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  staff_id text not null references staff on delete cascade,
  made_at timestamptz not null,
  seen_at timestamptz not null,
  ends_at timestamptz not null
);

-- Lines can be added and read. The database itself refuses anything else.
create table activity_log (
  id text primary key,
  line bigint generated always as identity,
  book integer not null,
  at timestamptz not null,
  who text not null,
  did text not null,
  why text not null,
  about text not null
);
create index activity_log_at on activity_log (book, at desc);
create function keep_the_log() returns trigger language plpgsql as $$ begin raise exception 'The activity log can only be added to'; end $$;
create trigger activity_log_kept before update or delete on activity_log for each row execute function keep_the_log();
create trigger activity_log_whole before truncate on activity_log for each statement execute function keep_the_log();

-- What the admin center works with until payouts, ads and books get tables of their own.
create table admin_records (
  id integer primary key default 1 check (id = 1),
  book integer not null default 1,
  data jsonb not null,
  changed_at timestamptz not null default now()
);

create table waiting_countries (
  country text not null,
  kind text not null,
  value text not null,
  at timestamptz not null,
  primary key (country, kind, value)
);
`,
  },
  {
    id: 2,
    sql: `
-- The books. Every cent sits in one account, and moves by adding an entry whose moves add up to zero.
create table money_accounts (
  id bigint generated always as identity primary key,
  pot text not null check (pot in ('unused', 'campaigns', 'wallets', 'ours', 'sorting', 'outside')),
  -- What the account is for, like person:<id>:wallet. Nothing points at people or businesses, so the books outlive them.
  key text not null,
  name text not null,
  balance bigint not null default 0,
  closed_at timestamptz,
  constraint never_below_zero check (pot = 'outside' or balance >= 0)
);
create unique index money_accounts_key on money_accounts (key) where closed_at is null;

create table journal (
  id bigint generated always as identity primary key,
  -- Says what happened, like reward:<session>:<step>. The same thing can never be written twice.
  key text not null unique,
  at timestamptz not null,
  name text not null,
  why text not null
);
create index journal_at on journal (at desc, id desc);

create table journal_moves (
  entry bigint not null references journal,
  account bigint not null references money_accounts,
  amount bigint not null check (amount <> 0),
  primary key (entry, account)
);
create index journal_moves_account on journal_moves (account);

create function keep_the_books() returns trigger language plpgsql as $$ begin raise exception 'The books can only be added to'; end $$;
create trigger journal_kept before update or delete on journal for each row execute function keep_the_books();
create trigger journal_whole before truncate on journal for each statement execute function keep_the_books();
create trigger journal_moves_kept before update or delete on journal_moves for each row execute function keep_the_books();
create trigger journal_moves_whole before truncate on journal_moves for each statement execute function keep_the_books();

-- Checked when everything that belongs together has been written, just before it's saved.
create function moves_add_up() returns trigger language plpgsql as $$
declare
  entry_id bigint := coalesce(to_jsonb(new) ->> 'entry', to_jsonb(new) ->> 'id')::bigint;
  total numeric;
  parts integer;
begin
  select coalesce(sum(amount), 0), count(*) into total, parts from journal_moves where entry = entry_id;
  if total <> 0 or parts < 2 then raise exception 'Entry % doesn''t add up', entry_id; end if;
  return null;
end $$;
create constraint trigger journal_adds_up after insert on journal deferrable initially deferred for each row execute function moves_add_up();
create constraint trigger journal_moves_add_up after insert on journal_moves deferrable initially deferred for each row execute function moves_add_up();

-- A balance only changes because a move was added. Nobody can set one.
create function add_to_balance() returns trigger language plpgsql as $$
begin
  update money_accounts set balance = balance + new.amount where id = new.account and closed_at is null;
  if not found then raise exception 'Account % is closed', new.account; end if;
  return null;
end $$;
create trigger journal_moves_count after insert on journal_moves for each row execute function add_to_balance();

create function guard_account() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.balance <> 0 or new.closed_at is not null then raise exception 'A new account starts empty and open'; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then raise exception 'Accounts are closed, never removed'; end if;
  if new.balance <> old.balance and pg_trigger_depth() < 2 then raise exception 'A balance only changes through the books'; end if;
  if new.id <> old.id or new.pot <> old.pot or new.key <> old.key or old.closed_at is not null then raise exception 'That can''t change'; end if;
  if new.closed_at is not null and new.balance <> 0 then raise exception 'There''s still money in that account'; end if;
  return new;
end $$;
create trigger money_accounts_guard before insert or update or delete on money_accounts for each row execute function guard_account();
create trigger money_accounts_whole before truncate on money_accounts for each statement execute function keep_the_books();

create table standings (
  user_id uuid primary key references users,
  rank text not null default 'Explorer' check (rank in ('Explorer', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond')),
  reached jsonb not null default '{}',
  points jsonb not null,
  skills jsonb not null default '[]',
  id_checked boolean not null default false,
  friends jsonb not null default '[]'
);

-- What someone was promised when they started. Later changes to the ad, the fee or their rank don't touch it.
create table ad_sessions (
  id uuid primary key,
  user_id uuid not null references users,
  ad text not null,
  steps jsonb not null,
  fee smallint not null check (fee between 0 and 100),
  done smallint not null default 0,
  first_try boolean,
  stars smallint check (stars between 1 and 5),
  words text,
  started_at timestamptz not null,
  seen_at timestamptz not null,
  ended_at timestamptz
);
create unique index ad_sessions_open on ad_sessions (user_id, ad) where ended_at is null;
create index ad_sessions_user on ad_sessions (user_id, started_at desc);
create index ad_sessions_stale on ad_sessions (seen_at) where ended_at is null;

create table rewards (
  id text primary key,
  line bigint generated always as identity,
  user_id uuid not null references users,
  amount bigint not null check (amount > 0),
  at timestamptz not null,
  ad text,
  step text,
  friend text,
  checking boolean not null default false,
  check ((ad is not null and step is not null) <> (friend is not null))
);
create index rewards_user on rewards (user_id, line);

-- Where money can be sent. Only the last four digits are ever kept.
create table payees (
  id uuid primary key,
  line bigint generated always as identity,
  user_id uuid not null references users,
  kind text not null check (kind in ('bank', 'card')),
  last4 text not null check (last4 ~ '^[0-9]{4}$')
);
create index payees_user on payees (user_id, line);

create table withdrawals (
  id uuid primary key,
  line bigint generated always as identity,
  user_id uuid not null references users,
  amount bigint not null check (amount > 0),
  payee uuid not null references payees,
  asked_at timestamptz not null,
  checked_at timestamptz,
  sent_at timestamptz,
  arrived_at timestamptz,
  returned_at timestamptz,
  closing boolean not null default false,
  -- Stopped by one of our staff.
  held boolean not null default false,
  -- The last time it couldn't go, so it's never written down as sent before then.
  blocked_at timestamptz,
  -- We've asked them for the right account number.
  chased boolean not null default false,
  check (arrived_at is null or returned_at is null)
);
create index withdrawals_user on withdrawals (user_id, line);
create index withdrawals_moving on withdrawals (asked_at) where arrived_at is null and returned_at is null;

create table campaigns (
  id text primary key,
  line bigint generated always as identity,
  business_id uuid not null references businesses,
  status text not null,
  -- Sent to be checked, or running with a change that's waiting to be.
  to_check boolean not null default false,
  data jsonb not null,
  changed_at timestamptz not null
);
create index campaigns_business on campaigns (business_id, line desc);
create index campaigns_to_check on campaigns (business_id) where to_check;

create table business_entries (
  id text primary key,
  line bigint generated always as identity,
  business_id uuid not null references businesses,
  at timestamptz not null,
  kind text not null check (kind in ('added', 'topped-up', 'setup', 'more', 'back', 'refund')),
  amount bigint not null check (amount <> 0),
  paid_by text check (paid_by in ('card', 'bank')),
  campaign text,
  coming boolean not null default false
);
create index business_entries_business on business_entries (business_id, line);

-- Bills, billing details and the rest of what a business keeps here.
create table business_records (
  business_id uuid primary key references businesses,
  data jsonb not null
);
`,
  },
  {
    id: 3,
    sql: `
-- Two staff can agree to put something right. It shows up in the person's or the business's own records too.
alter table rewards add column fix text;
alter table rewards drop constraint rewards_amount_check, drop constraint rewards_check;
alter table rewards add constraint rewards_amount check (amount > 0 or (fix is not null and amount <> 0));
alter table rewards add constraint rewards_source check (num_nonnulls(ad, friend, fix) = 1 and (ad is null) = (step is null));
alter table business_entries drop constraint business_entries_kind_check;
alter table business_entries add constraint business_entries_kind check (kind in ('added', 'topped-up', 'setup', 'more', 'back', 'refund', 'fixed'));
`,
  },
  {
    id: 4,
    sql: `
-- Ads that businesses upload. The files live in a folder of their own, and each is named after its row.
create table media (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses (id) on delete cascade,
  name text not null,
  video boolean not null,
  size bigint not null check (size > 0),
  got bigint not null default 0,
  type text,
  seconds real,
  made_at timestamptz not null,
  ready_at timestamptz
);
create index media_business on media (business_id, made_at);

-- A business's ad as it was when someone started it, so nothing can change under them. Sample ads don't have one.
alter table ad_sessions add column offer jsonb;
alter table ad_sessions add column business_id uuid;
alter table ad_sessions add column watched real not null default 0;
alter table ad_sessions add column beat_at timestamptz;
alter table ad_sessions add column asked integer not null default 0;
alter table ad_sessions add column tried boolean not null default false;
create index ad_sessions_ad on ad_sessions (ad, user_id);
create index ad_sessions_business on ad_sessions (business_id) where ended_at is null;

create index rewards_ad on rewards (ad, at);
-- The name, picture and steps of a business's ad, so a receipt can still show them once the campaign has gone.
alter table rewards add column about jsonb;

create table ad_dislikes (
  user_id uuid not null references users (id) on delete cascade,
  ad text not null,
  at timestamptz not null,
  primary key (user_id, ad)
);

alter table profiles add column region text;
alter table profiles add column languages jsonb not null default '["English"]'::jsonb;
`,
  },
  {
    id: 5,
    sql: `
-- Every time we ask the AI company something. The most it could cost is written down before we ask, and the real cost after.
create table ai_calls (
  id uuid primary key,
  job text not null,
  who text not null,
  at timestamptz not null,
  -- Millionths of a dollar.
  cost bigint not null check (cost >= 0),
  state text not null default 'asking' check (state in ('asking', 'done', 'failed')),
  model text not null,
  sure smallint,
  took integer
);
create index ai_calls_at on ai_calls (at);
create index ai_calls_who on ai_calls (who, job, at);

-- What the AI worked out in the background, kept so it's only paid for once. It's made again when what it's about changes.
create table ai_notes (
  key text primary key,
  basis text,
  data jsonb,
  made_at timestamptz,
  wanted text not null,
  tried_at timestamptz not null
);

-- Written answers the AI wasn't sure about. The money stays set aside until one of our staff decides.
alter table ad_sessions add column doubts jsonb not null default '[]'::jsonb;
create table held_answers (
  id text primary key,
  line bigint generated always as identity,
  user_id uuid not null references users (id) on delete cascade,
  ad text not null,
  business_id uuid,
  name text not null,
  answers jsonb not null,
  reward bigint not null check (reward > 0),
  promised bigint not null check (promised >= reward),
  at timestamptz not null,
  verdict text check (verdict in ('yes', 'no')),
  decided_by text,
  decided_at timestamptz,
  why text
);
create index held_answers_waiting on held_answers (at) where verdict is null;

-- Each topic is only ever guessed once, so one that's been deleted doesn't come back.
create table interest_guesses (
  user_id uuid not null references users (id) on delete cascade,
  topic text not null,
  at timestamptz not null,
  primary key (user_id, topic)
);

-- Messages to our staff, and things people asked us to look at.
create table support_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  title text not null,
  -- A receipt, a withdrawal or "score".
  about text,
  unread boolean not null default false,
  given text,
  made_at timestamptz not null
);
create index support_threads_user on support_threads (user_id, made_at desc);
create unique index support_threads_about on support_threads (user_id, about) where about is not null;
create table support_messages (
  id bigint generated always as identity primary key,
  thread uuid not null references support_threads (id) on delete cascade,
  -- The name of the member of staff who wrote it, or nothing when it's from the person.
  staff text,
  text text not null,
  at timestamptz not null
);
create index support_messages_thread on support_messages (thread, id);
`,
  },
  {
    id: 6,
    sql: `
-- Every time a business pays money in. Nothing's ready to spend until the payment company says it's there.
create table payments (
  -- The same as the entry it makes on the business's wallet page.
  id text primary key,
  line bigint generated always as identity,
  business_id uuid not null references businesses,
  company text not null,
  kind text not null check (kind in ('added', 'topped-up')),
  paid_by text not null check (paid_by in ('card', 'bank')),
  amount bigint not null check (amount > 0),
  state text not null default 'new' check (state in ('new', 'open', 'coming', 'paid', 'failed')),
  -- What the payment company calls it, before and after it's paid.
  theirs text unique,
  charge text unique,
  url text,
  fee bigint not null default 0,
  sent_back bigint not null default 0,
  why text,
  made_at timestamptz not null,
  paid_at timestamptz,
  look_at timestamptz not null,
  constraint not_too_much_back check (sent_back between 0 and amount)
);
create index payments_business on payments (business_id, line);
create index payments_moving on payments (look_at) where state in ('new', 'open', 'coming');

create table refunds (
  id text primary key,
  payment text not null references payments,
  amount bigint not null check (amount > 0),
  state text not null default 'new' check (state in ('new', 'coming', 'done', 'failed')),
  theirs text unique,
  turn integer not null default 0,
  why text,
  made_at timestamptz not null,
  look_at timestamptz not null
);
create index refunds_payment on refunds (payment);
create index refunds_moving on refunds (look_at) where state in ('new', 'coming');

-- Payments a bank has taken back while it decides who's right.
create table questioned (
  id text primary key,
  payment text not null references payments,
  amount bigint not null check (amount > 0),
  -- How much of it was still there to take. They owe us the rest.
  taken bigint not null,
  state text not null check (state in ('open', 'won', 'lost')),
  at timestamptz not null,
  ended_at timestamptz
);

-- What the payment company calls a business, and the card it may charge when money runs low.
create table business_payers (
  business_id uuid not null references businesses,
  company text not null,
  customer text not null,
  card text,
  primary key (business_id, company)
);

-- A person's own account at the payment company. It keeps their ID and bank numbers, and we never see them.
create table pay_accounts (
  user_id uuid not null references users,
  company text not null,
  account text not null unique,
  ready boolean not null default false,
  looked_at timestamptz,
  primary key (user_id, company)
);

alter table payees add column company text not null default 'practice';
alter table payees add column place text;
-- The same for everyone who uses the same bank account, and useless for anything else.
alter table payees add column print text;
alter table payees add column gone_at timestamptz;
create unique index payees_place on payees (user_id, place) where place is not null;
create index payees_print on payees (print) where print is not null;

alter table withdrawals add column sending_at timestamptz;
alter table withdrawals add column turn integer not null default 0;
alter table withdrawals add column look_at timestamptz;
-- One of our staff said it can go.
alter table withdrawals add column ok_at timestamptz;
alter table withdrawals add column moved text unique;
alter table withdrawals add column theirs text unique;
alter table withdrawals add column trouble text;
alter table withdrawals add column why text;
alter table withdrawals add column undo_at timestamptz;
alter table withdrawals add column undone text;

alter table business_entries add column failed boolean not null default false;
alter table business_entries drop constraint business_entries_kind;
alter table business_entries add constraint business_entries_kind check (kind in ('added', 'topped-up', 'setup', 'more', 'back', 'refund', 'fixed', 'questioned', 'settled'));

create table money_checks (
  id bigint generated always as identity primary key,
  at timestamptz not null,
  company text not null,
  since timestamptz not null,
  seen integer not null,
  faults jsonb not null
);

-- SAMPLE: the practice payment company's own records. A real company keeps these on its side.
create table practice_pay (
  id text primary key,
  line bigint generated always as identity,
  kind text not null check (kind in ('in', 'back', 'out', 'undo', 'question')),
  ref text not null,
  amount bigint not null check (amount > 0),
  paid_by text not null,
  state text not null,
  fee bigint not null default 0,
  last4 text,
  why text,
  at timestamptz not null,
  ends_at timestamptz,
  back_to text
);
create index practice_pay_ref on practice_pay (ref);

-- What was already here before there was a practice company.
insert into payments (id, business_id, company, kind, paid_by, amount, state, theirs, charge, made_at, paid_at, look_at)
  select id, business_id, 'practice', kind, coalesce(paid_by, 'card'), amount, case when coming then 'coming' else 'paid' end, 'in:' || id, case when coming then null else 'in:' || id end, at, case when coming then null else at end, at
  from business_entries where kind in ('added', 'topped-up') order by line;
insert into practice_pay (id, kind, ref, amount, paid_by, state, at, ends_at)
  select 'in:' || id, 'in', id, amount, coalesce(paid_by, 'card'), case when coming then 'coming' else 'paid' end, at, at + interval '8 seconds' from business_entries where kind in ('added', 'topped-up');
insert into practice_pay (id, kind, ref, amount, paid_by, state, last4, at, ends_at)
  select 'out:' || w.id, 'out', w.id::text, w.amount, p.kind, case when w.arrived_at is not null then 'paid' when w.returned_at is not null then 'failed' else 'coming' end, p.last4, w.sent_at, w.sent_at + interval '4 days'
  from withdrawals w join payees p on p.id = w.payee where w.sent_at is not null;
insert into refunds (id, payment, amount, state, theirs, made_at, look_at)
  select e.id, p.id, -e.amount, case when e.coming then 'coming' else 'done' end, 'back:' || e.id, e.at, e.at from business_entries e
  cross join lateral (select id from payments where business_id = e.business_id and state = 'paid' order by amount >= -e.amount desc, line desc limit 1) p where e.kind = 'refund';
insert into practice_pay (id, kind, ref, amount, paid_by, state, at, ends_at)
  select r.theirs, 'back', r.id, r.amount, p.paid_by, r.state, r.made_at, r.made_at + interval '7 days' from refunds r join payments p on p.id = r.payment;
update payments p set sent_back = least(p.amount, r.total) from (select payment, sum(amount) as total from refunds group by payment) r where r.payment = p.id;
update withdrawals set theirs = 'out:' || id, moved = 'move:' || id where sent_at is not null;
`,
  },
  {
    id: 7,
    sql: `
-- Which accounts have signed in from which browser. The mark is a keyed hash of a random cookie, so it says nothing by itself.
create table device_marks (
  mark text not null,
  user_id uuid not null references users on delete cascade,
  first_at timestamptz not null,
  last_at timestamptz not null,
  primary key (mark, user_id)
);
create index device_marks_user on device_marks (user_id);

-- Accounts that look like one person. A computer can only add to this. What happens next is up to our staff.
create table fraud_cases (
  id uuid primary key,
  kind text not null check (kind in ('browser', 'bank', 'copied', 'clock', 'own')),
  key text not null,
  people uuid[] not null,
  found_at timestamptz not null,
  changed_at timestamptz not null,
  verdict text check (verdict in ('pause', 'id', 'fine')),
  -- People a person decided are real.
  out uuid[] not null default '{}',
  -- Whose payouts this case paused, so closing it starts exactly those again.
  paused uuid[] not null default '{}',
  decided_at timestamptz,
  unique (kind, key)
);

alter table users add column paused_at timestamptz;
alter table users add column paused_why text;
alter table users add column paused_by text references staff;
-- We've asked them to show an ID before anything else goes out.
alter table users add column id_wanted_at timestamptz;
-- Their name and details are gone. Only the payment records are left.
alter table users add column forgotten_at timestamptz;
create index users_closed on users (closed_at) where closed_at is not null and forgotten_at is null;
create index ad_sessions_started on ad_sessions (started_at);
`,
  },
  {
    id: 8,
    sql: `
-- An email counts as confirmed once someone has opened a link we sent there. Anyone can type an address that isn't theirs.
alter table contacts alter column confirmed_at drop not null;

-- Only a slow, salted hash is kept, so nobody here can read a password.
create table passwords (
  user_id uuid primary key references users on delete cascade,
  hash text not null,
  changed_at timestamptz not null
);

-- Links we email: to set a new password, or to show an email is theirs. Each works once.
create table email_links (
  hash text primary key,
  user_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('password', 'confirm')),
  made_at timestamptz not null,
  ends_at timestamptz not null,
  used_at timestamptz
);
create index email_links_user on email_links (user_id);

-- Counts tries, so nobody can guess forever. Emails and addresses are kept only as keyed hashes.
create table sign_in_tries (
  id bigint generated always as identity primary key,
  what text not null check (what in ('password', 'join', 'link')),
  who text not null,
  ip text not null,
  at timestamptz not null
);
create index sign_in_tries_who on sign_in_tries (what, who, at);
create index sign_in_tries_ip on sign_in_tries (what, ip, at);

-- Codes are only for staff now.
delete from sign_in_codes where door = 'people';
`,
  },
  {
    id: 9,
    sql: `
-- The name is AdQuests now, and it isn't a setting any more. These addresses are only ever samples.
update staff set email = replace(email, '@paymenow.example', '@adquests.example') where email like '%@paymenow.example';
update admin_records set data = data #- '{rules,name}';
`,
  },
];
