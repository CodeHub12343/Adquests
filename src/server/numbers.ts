import type { Format, NumberGroup } from '@/features/admin/numbers';
import { spentOn } from '@/features/business/money';
import type { Campaign } from '@/features/business/types';
import { sum } from '@/lib/money';
import type { Db } from './db';

const real = `(select id from users where sample is null)`;
const month = `interval '28 days'`;

/** One number for the end of each of the last twelve weeks. `e` is that moment. */
const overTime: { group: number; name: string; show: Format; say: string; sql: string }[] = [
  { group: 0, name: 'Signed up', show: 'whole', say: 'Everyone who has an account.', sql: `select count(*) from profiles where user_id in ${real} and joined_at <= e` },
  { group: 0, name: 'Took part this month', show: 'whole', say: 'People who finished at least one step in the last 28 days.', sql: `select count(distinct user_id) from ad_sessions where done > 0 and user_id in ${real} and started_at > e - ${month} and started_at <= e` },
  {
    group: 0,
    name: 'What a typical person earns',
    show: 'cents',
    say: 'Half of the people taking part earned less than this in the last 28 days. Use this number in our own ads, never the $100 one.',
    sql: `select percentile_cont(0.5) within group (order by total) / 100 from (select sum(amount) as total from rewards where not checking and user_id in ${real} and at > e - ${month} and at <= e group by user_id) t`,
  },
  { group: 0, name: 'Finish every step', show: 'percent', say: 'Of everyone who watched an ad to the end.', sql: `select 100.0 * avg((done >= jsonb_array_length(steps))::int) from ad_sessions where done > 0 and ended_at is not null and user_id in ${real} and started_at > e - ${month} and started_at <= e` },
  { group: 0, name: 'Days to the first withdrawal', show: 'whole', say: 'From joining to asking for money the first time. Lower is better.', sql: `select avg(extract(epoch from f.first - p.joined_at) / 86400) from (select user_id, min(asked_at) as first from withdrawals where not closing group by user_id) f join profiles p on p.user_id = f.user_id where p.user_id in ${real} and f.first <= e` },
  { group: 1, name: 'Ads watched and checked', show: 'whole', say: 'Watched to the end that week, by our own clock.', sql: `select count(*) from ad_sessions where done > 0 and user_id in ${real} and started_at > e - interval '7 days' and started_at <= e` },
  { group: 2, name: 'We earned this month', show: 'cents', say: 'Our fee over the last 28 days, before card fees, AI, video and staff.', sql: `select coalesce(sum(m.amount), 0) / 100.0 from journal j join journal_moves m on m.entry = j.id join money_accounts a on a.id = m.account where a.pot = 'ours' and starts_with(j.key, 'reward:') and j.at > e - ${month} and j.at <= e` },
  { group: 2, name: 'Payouts that arrive', show: 'percent', say: 'First time, without being sent back.', sql: `select 100.0 * avg((returned_at is null)::int) from withdrawals where (arrived_at is not null or returned_at is not null) and user_id in ${real} and asked_at > e - ${month} and asked_at <= e` },
  {
    group: 2,
    name: 'Hours to answer a message',
    show: 'tenths',
    say: 'Until a person replies.',
    sql: `select avg(extract(epoch from at - asked) / 3600) from (select m.at, m.staff, lag(m.at) over w as asked, lag(m.staff) over w as before from support_messages m join support_threads t on t.id = m.thread where t.user_id in ${real} window w as (partition by m.thread order by m.id)) q where staff is not null and before is null and asked is not null and at > e - ${month} and at <= e`,
  },
];

const weeks = 12;

/** The company's own numbers, counted from the records. Sample people and businesses never count. */
export async function realNumbers(db: Db, now: Date): Promise<NumberGroup[]> {
  const rows = await db.query<Record<string, number | null>>(
    `select ${overTime.map((n, i) => `(${n.sql})::float8 as n${i}`).join(', ')} from (select $1::timestamptz - make_interval(days => 7 * g) as e from generate_series(${weeks - 1}, 0, -1) g) ends order by e`,
    [now],
  );
  const campaigns = await db.query<{ business_id: string; data: Campaign }>('select c.business_id, c.data from campaigns c join businesses b on b.id = c.business_id where b.sample is null');
  const started = campaigns.filter(({ data }) => spentOn(data) > 0);
  const running = campaigns.filter(({ data }) => data.status === 'running');
  const owners = [...new Set(started.map((c) => c.business_id))];
  const again = owners.filter((id) => started.filter((c) => c.business_id === id).length > 1);
  const [pot] = await db.query<{ total: number }>(`select coalesce(sum(a.balance), 0)::float8 as total from money_accounts a join campaigns c on a.key in ('campaign:' || c.id || ':free', 'campaign:' || c.id || ':held') join businesses b on b.id = c.business_id where a.closed_at is null and b.sample is null`);
  const today = (value: number | null) => [...Array<null>(weeks - 1).fill(null), value];

  const groups: NumberGroup[] = [{ name: 'People', list: [] }, { name: 'Businesses', list: [
    { name: 'Running ads now', show: 'whole', say: 'Businesses with at least one live campaign.', weeks: today(new Set(running.map((c) => c.business_id)).size) },
    { name: 'Campaigns running', show: 'whole', say: 'What people can choose from today.', weeks: today(running.length) },
    { name: 'Money waiting in campaigns', show: 'dollars', say: 'Still to be spent on rewards and our fee. If this falls, people run out of ads to watch.', weeks: today(pot!.total / 100) },
    { name: 'Come back for another', show: 'percent', say: 'Of businesses that have spent something, how many have done it more than once.', weeks: today(owners.length ? (100 * again.length) / owners.length : null) },
    { name: 'Average campaign', show: 'dollars', say: 'What’s been spent on one campaign so far, with our fee.', weeks: today(started.length ? sum(started.map((c) => spentOn(c.data))) / started.length / 100 : null) },
  ] }, { name: 'Money', list: [] }];
  overTime.forEach(({ group, name, show, say }, i) => groups[group]!.list.push({ name, show, say, weeks: rows.map((r) => r[`n${i}`] ?? null) }));
  return groups;
}
