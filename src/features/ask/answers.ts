import type { ArtName } from '@/components/Art';
import type { Ad } from '@/data/ads';
import { comparison } from '@/data/comparison';
import { rankAfter, type Rank } from '@/data/ranks';
import { worldById } from '@/data/worlds';
import type { Member } from '@/features/account/useMember';
import { highestPay, matched } from '@/features/ads/matching';
import { maxReward } from '@/features/ads/milestones';
import { whyThisAd } from '@/features/ads/why';
import { bigPay } from '@/features/explore/map';
import { explorePaths } from '@/features/explore/paths';
import { search, understand, type Tag } from '@/features/explore/search';
import type { Terms } from '@/features/pricing/terms';
import { accountPaths } from '@/features/profile/paths';
import { reachedPath } from '@/features/ranks/paths';
import { payRange } from '@/features/ranks/words';
import { paths } from '@/features/wallet/paths';
import type { Receipt } from '@/features/wallet/receipts';
import { formatMoney, shortMoney, sum, type Cents } from '@/lib/money';
import { inWords, capital, plural } from '@/lib/words';

export type Command = 'next' | 'find' | 'wallet' | 'pay' | 'higher' | 'compare' | 'why' | 'dislike' | 'explain' | 'more' | 'done' | 'rank' | 'friends' | 'help' | 'hello' | 'none';

/** Everything an answer may use. All of it is this person's own, real numbers. */
export type Known = {
  member: Pick<Member, 'name' | 'rank' | 'interests' | 'paused' | 'friends'>;
  /** At this person's pay. */
  ads: readonly Ad[];
  balance: Cents;
  left: Cents;
  checking: Cents;
  score: { total: number; skills: number; ready: Rank | null };
  /** Today's receipts, newest first, without anything still being checked. */
  today: readonly Receipt[];
  /** The ad being talked about, and the ones already offered. */
  about: Ad | null;
  offered: readonly string[];
  terms: Pick<Terms, 'first' | 'scores'>;
};

export type Answer = {
  say: string;
  card: { art: ArtName; title: string; text: string; to: string };
  /** The ad this answer offers, so "this" means it next time. */
  ad?: Ad;
  /** They said no to this one. */
  disliked?: Ad;
};

/** Things you can ask, in the order they're offered. */
export const suggestions: readonly { label: string; words: string }[] = [
  { label: 'Next ad', words: 'Next ad' },
  { label: 'Find car ads', words: 'Find car ads' },
  { label: 'Show my wallet', words: 'Show my wallet' },
  { label: 'Pay me now', words: 'Pay me now' },
  { label: 'Higher-paying ads', words: 'Higher-paying ads' },
  { label: 'Compare two phones', words: 'Compare two phones' },
  { label: 'Why this ad?', words: 'Why this ad?' },
  { label: 'I don’t like this', words: 'I don’t like this' },
  { label: 'Explain this product', words: 'Explain this product' },
  { label: 'I’m done', words: 'I’m done' },
];

/** The first line that fits wins, so the more particular ones come first. */
const commands: [Command, RegExp][] = [
  ['compare', /\bcompar|\bversus\b|\bvs\b|side by side|\bdifference\b/],
  ['dislike', /\b(don.?t|do not|didn.?t) (like|want)|\bhate\b|\bdislike\b|\bboring\b|\bnot for me\b/],
  ['why', /\bwhy\b/],
  ['more', /how much (more )?(can|could) i (still )?(earn|make|get)/],
  ['higher', /\bhigher|\bmore money\b|\bbigger\b|\bbetter[- ]pa|\bpay(s|ing)? more\b|\bhighest\b/],
  ['pay', /\bpay me\b|\bcash( ?out)?\b|\bwithdraw|\b(take|get) .*\bout\b|\bmy bank\b|\btransfer\b/],
  ['wallet', /\bwallet\b|\bbalance\b|\bhow much (do|have) i\b|\bmy (money|earnings)\b/],
  ['explain', /\bexplain\b|\bwhat(.s| is) (this|it)\b|\btell me (more )?about\b|\bwhat does\b/],
  ['rank', /\brank|\blevel\b|\bscore\b|\bpoints\b/],
  ['friends', /\bfriends?\b|\binvit|\brefer/],
  ['done', /\bi.?m (done|finished)\b|\bstop\b|\bbye\b|\bgood ?night\b|\bthat.s (all|it)\b/],
  ['help', /\bhelp\b|\bsupport\b|\bproblem\b|\bhuman\b|\ba person\b|\bhow does (this|it)\b/],
];

const straight = (text: string) => text.toLowerCase().replace(/[‘’]/g, '\'');

/** Decides what someone means. Only ever picks from this list, so it can't be talked into anything else. */
export function commandFor(words: string, tags: readonly Tag[]): Command {
  const text = straight(words);
  const known = commands.find(([, pattern]) => pattern.test(text));
  if (known) return known[0];
  if (tags.length) return 'find';
  if (/\bnext\b|\banother\b|\bads?\b|\bearn\b|\bsomething else\b|\bskip\b|\bquestion\b/.test(text)) return 'next';
  return /^\s*(hi|hey|hello|good (morning|afternoon|evening))\b/.test(text) ? 'hello' : 'none';
}

const length = (ad: Ad) => `${ad.seconds} seconds, up to ${formatMoney(maxReward(ad))}`;
const adCard = (ad: Ad) => ({ art: ad.art, title: ad.brand, text: length(ad), to: `/app/advertisements/${ad.id}` });

const aboutAds: Command[] = ['next', 'find', 'higher', 'more', 'compare', 'explain', 'why', 'dislike'];

const nothingOpen: Answer = {
  say: 'There are no ads for you right now. The more I know about you, the more will fit.',
  card: { art: 'smile', title: 'Tell me more', text: 'Where you live and what you speak', to: accountPaths.about },
};

const onBreak: Answer = {
  say: 'You’re on a break, so I’m not showing you ads.',
  card: { art: 'smile', title: 'End my break', text: 'Everything is as you left it', to: accountPaths.close },
};

function find(known: Known, words: string, tags: readonly Tag[]): Answer {
  const found = highestPay(search(known.ads, tags));
  const world = tags.filter((t) => t.kind === 'world');
  const noun = world.length === 1 ? `${worldById(world[0]!.world).noun} ` : '';
  const best = found[0];
  if (!best) return { say: `No ${noun}ads like that right now.`, card: { art: 'lens', title: 'Change the search', text: 'Try a topic, a length or an amount', to: explorePaths.search(words) } };
  if (tags.length === 1 && tags[0]!.kind === 'brand') return { say: `Here’s ${best.brand}. ${best.explain.short}`, card: adCard(best), ad: best };
  const say = found.length === 1 ? `One ${noun}ad is open for you. Here it is.` : `${capital(inWords(found.length))} ${noun}ads are open for you. This one pays the most.`;
  return { say, card: adCard(best), ad: best };
}

/** `meant` is what the AI made of words our own list doesn't know. It only ever picks from that same list. */
export function answer(said: string, known: Known, meant?: { command: Command; search: string }): Answer {
  const { member, ads, balance, left, checking, score, today } = known;
  const words = meant?.search || said;
  const tags = understand(words, ads);
  // Looking for something we can't search for is the same as not understanding.
  const command = meant ? (meant.command === 'find' && !tags.length ? 'none' : meant.command) : commandFor(words, tags);
  const order = matched(ads, member);
  const named = ads.find((ad) => tags.some((t) => t.kind === 'brand' && t.ad === ad.id));
  const about = named ?? known.about ?? order[0]!;

  if (member.paused && aboutAds.includes(command)) return onBreak;

  if (!ads.length && [...aboutAds, 'hello', 'none'].includes(command)) return nothingOpen;

  switch (command) {
    case 'next': {
      const ad = order.find((a) => !known.offered.includes(a.id)) ?? order.find((a) => a.id !== known.about?.id) ?? order[0]!;
      return { say: `Try this one. ${whyThisAd(ad, member).short}`, card: adCard(ad), ad };
    }
    case 'find':
      return find(known, words, tags);
    case 'wallet':
      return {
        say: `You have ${formatMoney(balance)}. ${left ? `You’re ${formatMoney(left)} away from your first withdrawal.` : balance ? 'It’s yours to take out.' : 'Your next ad changes that.'}`,
        card: { art: 'gem', title: 'Open my wallet', text: checking ? `${formatMoney(checking)} more is being checked` : 'Every cent has a receipt', to: paths.wallet },
      };
    case 'pay':
      if (left) return { say: `What you’ve earned is already in your wallet. The bank opens at ${shortMoney(known.terms.first)}.`, card: { art: 'bank', title: 'See how close I am', text: `${formatMoney(balance)} of ${shortMoney(known.terms.first)}`, to: paths.wallet } };
      if (!balance) return { say: 'Your wallet is empty right now. Finish an ad and it lands straight away.', card: { art: 'gem', title: 'Open my wallet', text: '$0.00 to take out', to: paths.wallet } };
      return { say: 'What you’ve earned is already in your wallet, and it’s ready for your bank.', card: { art: 'bank', title: 'Take money out', text: `Up to ${formatMoney(balance)}`, to: paths.amount } };
    case 'higher': {
      const next = rankAfter(member.rank, known.terms.scores);
      const best = highestPay(ads)[0]!;
      if (!next) return { say: 'You’re at the top rank, so you already see the highest-paying ads.', card: adCard(best), ad: best };
      if (score.ready) return { say: `You’ve earned it. ${next.name} ads pay ${payRange(next)}.`, card: { art: next.art, title: `Open ${next.name}`, text: 'You have what it takes', to: reachedPath(next.name) } };
      const gap = next.score - score.total;
      const points = plural(gap, 'point');
      return gap > 0
        ? { say: `${next.name} ads pay ${payRange(next)}. You’re ${points} away.`, card: { art: next.art, title: `Get ${gap === 1 ? 'that' : 'those'} ${points}`, text: 'See what raises your score', to: '/app/rankings/score' } }
        : { say: `${next.name} ads pay ${payRange(next)}. You have the points. You need to prove a skill.`, card: { art: next.art, title: 'Add a skill', text: 'See what raises your score', to: '/app/rankings/score' } };
    }
    case 'compare': {
      const { left: a, right: b } = comparison;
      return { say: `${a.name} or ${b.name}? I’ve put the facts side by side.`, card: { art: 'device', title: 'Compare them', text: 'Facts each brand has approved', to: explorePaths.compare } };
    }
    case 'why': {
      const likes = member.interests.filter((i) => i.often > 0);
      return {
        say: `${about.brand}? ${whyThisAd(about, member).short}`,
        card: { art: worldById(about.world).art, title: 'Change what I like', text: likes.length ? plural(likes.length, 'interest') : 'Nothing picked yet', to: accountPaths.interests },
        ad: about,
      };
    }
    case 'dislike':
      return { say: `Fair enough. You’ll see less like ${about.brand}.`, card: { art: 'moonViolet', title: 'See what changed', text: 'You can undo it any time', to: accountPaths.interests }, disliked: about };
    case 'explain':
      return { say: about.explain.long, card: { ...adCard(about), title: `See ${about.brand}’s ad` }, ad: about };
    case 'more': {
      const best = highestPay(ads)[0]!;
      return { say: `${capital(plural(ads.length, 'ad'))} are open for you, and the best one pays up to ${formatMoney(maxReward(best))}.`, card: adCard(best), ad: best };
    }
    case 'rank': {
      const next = rankAfter(member.rank, known.terms.scores);
      return { say: `You’re ${member.rank}, with ${plural(score.total, 'point')}.${next ? ` ${next.name} opens at ${next.score}.` : ''}`, card: { art: next?.art ?? 'rankDiamond', title: 'See all six ranks', text: 'And what each one pays', to: '/app/rankings' } };
    }
    case 'friends':
      return { say: 'Bring a friend. You both get a thank-you when they finish their first ad.', card: { art: 'moonGreen', title: 'Bring a friend', text: member.friends.length ? `${plural(member.friends.length, 'friend')} so far` : 'Get your link', to: accountPaths.friends } };
    case 'done': {
      const earned = sum(today.map((r) => r.amount));
      const latest = today[0];
      if (!latest) return { say: `No rewards today, and that’s fine. See you soon${member.name ? `, ${member.name}` : ''}.`, card: { art: 'gem', title: 'Open my wallet', text: `${formatMoney(balance)} is safe`, to: paths.wallet } };
      return {
        say: `You earned ${formatMoney(earned)} today. Nice work, see you soon.`,
        card: { art: latest.art, title: today.length === 1 ? 'Today’s receipt' : 'Today’s receipts', text: today.length === 1 ? `${latest.name}, ${formatMoney(latest.amount)}` : `${today.length} so far`, to: paths.activity },
      };
    }
    case 'help':
      return { say: 'I know the common questions. A person can take the rest.', card: { art: 'wave', title: 'Get help', text: 'Answers, or a real person', to: accountPaths.help } };
    case 'hello':
      return { say: `Hello, ${member.name}. Want an ad, or a look at your money?`, card: member.paused ? onBreak.card : adCard(order[0]!), ad: order[0] };
    case 'none':
      return {
        say: 'I can’t help with that one. I can find ads, explain your money or change what you see.',
        card: member.paused ? onBreak.card : { art: 'lens', title: 'Look around', text: `${plural(ads.length, 'ad')} are open for you`, to: explorePaths.explore },
      };
  }
}

/** An example search that will find something at this rank. */
export const exampleSearch = (rank: Rank) => `Phone ads over ${shortMoney(bigPay(rank) > 300 ? 300 : bigPay(rank))}`;
