import type { ArtName } from '@/components/Art';
import type { Ad } from '@/data/ads';
import { friends } from '@/data/friends';
import { rankAfter, ranks, type Rank } from '@/data/ranks';
import { worldById } from '@/data/worlds';
import type { Member } from '@/features/account/useMember';
import { matched } from '@/features/ads/matching';
import { maxReward } from '@/features/ads/milestones';
import type { Terms } from '@/features/pricing/terms';
import { accountPaths } from '@/features/profile/paths';
import { reachedPath } from '@/features/ranks/paths';
import { pointsPerSkill, type Scored } from '@/features/ranks/score';
import type { Device } from '@/features/security/useSecurity';
import type { Decided, Hold } from '@/features/account/standing';
import type { Thread } from '@/features/support/threads';
import { accountName, type Wallet } from '@/features/wallet/ledger';
import { paths } from '@/features/wallet/paths';
import { receiptsOf } from '@/features/wallet/receipts';
import { daysBetween, dayAndTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { capital, inWords } from '@/lib/words';
import type { Settings, Topic } from './settings';

export type News = { id: string; topic: Topic | 'support'; title: string; text: string; art: ArtName; to: string };

type Known = {
  member: Pick<Member, 'rank' | 'reached' | 'interests' | 'paused'>;
  ads: readonly Ad[];
  wallet: Wallet;
  score: { total: number; skills: number; parts: readonly { id: keyof Scored['points']; points: number; most: number }[]; ready: Rank | null };
  devices: readonly Device[];
  threads: readonly Thread[];
  decided: readonly Decided[];
  hold?: Hold | null;
  hear: Settings['hear'];
  now: Date;
  terms: Pick<Terms, 'scores'>;
};

/** How close someone has to be before it's worth telling them. */
const nearly = 10;
const recentDays = 14;

/** Built from what has really happened to this person. The server keeps this list in Part 2. */
export function newsFor({ member, ads, wallet, score, devices, threads, decided, hold, hear, now, terms }: Known): News[] {
  const ago = (at: string) => daysBetween(new Date(at), now);
  const list: News[] = [];

  if (hold) list.push({ id: `hold-${hold.about}`, topic: 'security', title: hold.kind === 'paused' ? 'Your payouts are paused' : 'Please show us your ID', text: hold.why, art: 'shield', to: paths.wallet });

  for (const d of devices) {
    if (d.unknown) list.push({ id: `sign-in-${d.id}`, topic: 'security', title: `New ${d.kind} signed in`, text: `${d.place ?? d.name}, ${dayAndTime(new Date(d.at), now).replace(/^Today, /, '')}. Was that you?`, art: 'lock', to: `${accountPaths.security}?check=${d.id}` });
  }

  for (const w of wallet.withdrawals.filter((w) => ago(w.returnedAt ?? w.arrivedAt ?? w.askedAt) < recentDays).toReversed()) {
    const state = w.returnedAt ? 'returned' : w.arrivedAt ? 'arrived' : 'moving';
    const money = formatMoney(w.amount);
    list.push({
      id: `withdrawal-${w.id}-${state}`,
      topic: 'withdrawals',
      title: { returned: `${money} came back`, arrived: `${money} arrived`, moving: `${money} is on its way` }[state],
      text: state === 'returned' ? 'Nothing is lost. It’s in your wallet.' : accountName(w.to),
      art: 'bank',
      to: paths.track(w.id),
    });
  }

  for (const d of decided) {
    const money = formatMoney(d.amount);
    list.push({
      id: `decided-${d.id}`,
      topic: 'rewards',
      title: d.paid ? `The ${money} is yours` : `We couldn’t pay the ${money}`,
      text: d.paid ? `A person read what you wrote about ${d.ad}` : `${d.ad}: ${d.why ?? 'It didn’t answer the question'}`,
      art: d.paid ? 'stamp' : 'smile',
      to: `${paths.activity}?receipt=${encodeURIComponent(d.id.slice(0, d.id.lastIndexOf(':')))}`,
    });
  }

  for (const r of receiptsOf(wallet.entries.filter((e) => !e.checking && 'ad' in e.from)).filter((r) => daysBetween(r.at, now) === 0).slice(0, 3)) {
    const got = r.lines.filter((l) => l.amount !== null).length;
    const share = got < r.lines.length ? `${got} of ${r.lines.length} rewards` : got === 1 ? 'its one reward' : `all ${got} rewards`;
    list.push({ id: `reward-${r.id}`, topic: 'rewards', title: `You earned ${formatMoney(r.amount)}`, text: `${r.name}, ${share}`, art: r.art, to: `${paths.activity}?receipt=${encodeURIComponent(r.id)}` });
  }

  const best = matched(ads, member)[0];
  if (best && !member.paused && member.interests.some((i) => i.id === best.topic && i.often > 0)) {
    const { noun } = worldById(best.world);
    list.push({ id: `ad-${best.id}`, topic: 'ads', title: `A ${noun} ad for you`, text: `${best.brand}, up to ${formatMoney(maxReward(best))}`, art: best.art, to: `/app/advertisements/${best.id}` });
  }

  const next = rankAfter(member.rank, terms.scores);
  if (next && score.ready) {
    list.push({ id: `open-${next.name}`, topic: 'rewards', title: `${next.name} is open`, text: 'You have what it takes. Go and get it.', art: next.art, to: reachedPath(next.name) });
  } else if (next && next.score - score.total > 0 && next.score - score.total <= nearly) {
    const gap = next.score - score.total;
    const skills = score.parts.find((p) => p.id === 'skills');
    const needed = Math.ceil(gap / pointsPerSkill);
    const canProve = skills !== undefined && skills.points + gap <= skills.most;
    list.push({
      id: `near-${next.name}`,
      topic: 'rewards',
      title: `${gap} ${gap === 1 ? 'point' : 'points'} from ${next.name}`,
      text: canProve ? `Adding ${inWords(needed)} ${needed === 1 ? 'skill' : 'skills'} would do it` : 'Finishing ads gets you there',
      art: next.art,
      to: '/app/rankings/score',
    });
  }

  const reached = member.reached[member.rank];
  const level = ranks.find((r) => r.name === member.rank)!;
  if (member.rank !== 'Explorer' && reached && ago(reached) < 7) {
    list.push({ id: `reached-${member.rank}`, topic: 'rewards', title: `You reached ${member.rank}`, text: 'Better-paid ads are open', art: level.art, to: '/app/rankings' });
  }

  const thanks = wallet.entries.find((e) => 'friend' in e.from && ago(e.at) < recentDays);
  const friend = thanks && 'friend' in thanks.from && friends.find((f) => f.id === (thanks.from as { friend: string }).friend);
  if (friend) list.push({ id: `friend-${friend.id}`, topic: 'rewards', title: `${friend.name} finished a first ad`, text: `You both got ${formatMoney(thanks.amount)}`, art: friend.art, to: accountPaths.friends });

  for (const t of threads) {
    if (t.messages.at(-1)?.from === 'support') list.push({ id: `support-${t.id}-${t.messages.length}`, topic: 'support', title: 'We answered you', text: `About ${t.title.replace(/^Your /, 'your ')}`, art: 'smile', to: `${accountPaths.help}?open=${t.id}` });
  }

  // A topic with every channel turned off is a topic they don't want to hear about.
  return list.filter((n) => n.topic === 'support' || hear[n.topic].length > 0);
}

/** "Three new things", split where the design changes weight. */
export const headline = (fresh: number): [string, string] => (fresh ? [`${capital(inWords(fresh))} new`, fresh === 1 ? 'thing' : 'things'] : ['Nothing', 'new']);
