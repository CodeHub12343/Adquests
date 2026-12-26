import type { Ad, Milestone, MilestoneKind } from '@/data/ads';
import type { InterestId } from '@/data/interests';
import { levelOf, type Rank } from '@/data/ranks';
import { worldById } from '@/data/worlds';
import { interestsFor, shared, suits, worldFor, type Viewer } from '@/features/ads/targeting';
import { groupWords } from '@/features/business/audience';
import { rewardOf, setAside, watched } from '@/features/business/money';
import type { Audience, Campaign, Caption, Language, Place, Question, Step as PlanStep } from '@/features/business/types';
import { feeOn } from '@/features/pricing/bill';
import { ageOn } from '@/features/signup/rules';
import { startOfDay, toDay } from '@/lib/dates';
import { sum, type Cents } from '@/lib/money';
import { fitsOf, scoreFor } from './ai/fitting';
import type { Db } from './db';
import { isDemo } from './demo';
import { rulesToday } from './records';

export type Step = { id: string; kind: MilestoneKind; reward: Cents };

/** A campaign's ad as someone was shown it. It's kept with their session, right answers and all, and never sent to them whole. */
export type Offer = {
  campaign: string;
  brand: string;
  buyer: string;
  about: string;
  art: Ad['art'];
  seconds: number;
  /** The uploaded file. SAMPLE campaigns have none and play a stand-in. */
  media?: string;
  video: boolean;
  /** How long there really is to watch. */
  length: number;
  captions: Caption[];
  audience: Audience;
  /** Only the ones that will be asked. */
  questions: Question[];
};

export type OnOffer = { business: string; campaign: Campaign; offer: Offer; steps: Step[] };

const kindsAt: Record<MilestoneKind, readonly Question['kind'][]> = { watch: [], question: ['fact', 'pick'], rate: ['stars'], more: ['open'] };
export const planStep: Record<MilestoneKind, PlanStep> = { watch: 'watch', question: 'answer', rate: 'rate', more: 'more' };
export const asksAt = (offer: Pick<Offer, 'questions'>, kind: MilestoneKind) => offer.questions.filter((q) => kindsAt[kind].includes(q.kind));

const order: MilestoneKind[] = ['watch', 'question', 'rate', 'more'];
const asked = ({ plan, quiet }: Campaign) => plan.questions.filter((q) => !quiet?.includes(q.id));

/** What each step pays. When our staff have paused every question in a step, its pay goes to watching instead, so nobody loses it. */
function stepsOf(c: Campaign): Step[] {
  const questions = asked(c);
  const all = order.map((kind, i): Step => ({ id: kind, kind, reward: c.plan.pay[i]! })).filter((s) => s.reward > 0);
  const can = (s: Step) => s.kind === 'watch' || asksAt({ questions }, s.kind).length > 0;
  const extra = sum(all.filter((s) => !can(s)).map((s) => s.reward));
  return all.filter(can).map((s) => (s.kind === 'watch' ? { ...s, reward: s.reward + extra } : s));
}

function offerOf(c: Campaign, buyer: string): Offer {
  const { plan } = c;
  const paid = new Set(stepsOf(c).flatMap((s) => kindsAt[s.kind]));
  return {
    campaign: c.id,
    brand: plan.name,
    buyer,
    about: plan.about,
    art: c.art,
    seconds: plan.seconds,
    ...(plan.file?.id && { media: plan.file.id }),
    video: plan.file?.video ?? true,
    length: plan.file?.seconds ?? plan.seconds,
    captions: plan.said?.length ? plan.said : [{ at: 0, text: plan.about }],
    audience: plan.audience,
    questions: asked(c).filter((q) => paid.has(q.kind)),
  };
}

/** The same person always sees the answers in the same order, and it isn't the order they were typed in. */
function mixed(answers: readonly string[], seed: string): string[] {
  const place = (text: string) => {
    let h = 2166136261;
    for (const letter of seed + text) h = Math.imul(h ^ letter.charCodeAt(0), 16777619);
    return (h ^ (h >>> 13)) >>> 0;
  };
  return [...answers].sort((a, b) => place(a) - place(b));
}

const tints = { style: '#0F6B6B', travel: '#146A8F', games: '#6B35A0', tech: '#A3430F', food: '#1F6F3C', home: '#2A5C9E' } as const;

/** SAMPLE campaigns have a picture of their own. For a real one we only know what kind of thing it is. */
export const artOf = ({ media, art, audience: { likes } }: Offer): Ad['art'] => (!media ? art : likes[0] ? worldById(worldFor[likes[0]]).product : 'gem');

/** What the person's app gets: everything on show, and nothing about which answer is right. */
export function adFrom(o: Offer, steps: readonly Step[], userId: string, interests: Viewer['interests']): Ad {
  const [like] = o.audience.likes;
  const world = like ? worldFor[like] : 'home';
  const topics = [...new Set(o.audience.likes.flatMap((l) => interestsFor[l]))];
  const topic: InterestId = shared(o.audience.likes, { interests })[0] ?? topics[0] ?? 'business';
  return {
    id: o.campaign,
    brand: o.brand,
    seconds: o.seconds,
    art: artOf(o),
    alt: `The ad for ${o.brand}`,
    world,
    scene: 'float',
    tint: tints[world as keyof typeof tints] ?? tints.home,
    milestones: steps.map((s): Milestone => ({ ...s, asks: asksAt(o, s.kind).map((q) => ({ id: q.id, prompt: q.text, ...(q.kind === 'pick' && { opinion: true as const }), ...(q.answers.length > 0 && { options: mixed(q.answers, userId + q.id).map((text) => ({ id: text, label: text, short: `“${text}”` })) }) })) })),
    captions: [...(o.captions[0]!.at > 0 ? [{ until: o.captions[0]!.at / o.length, text: '' }] : []), ...o.captions.map(({ text }, i) => ({ until: Math.min(1, (o.captions[i + 1]?.at ?? o.length) / o.length), text }))],
    topic,
    buyer: o.buyer,
    explain: { button: 'What is it?', command: 'Explain this', short: o.about, long: `${o.about} That comes from ${o.buyer}, and they’re paying for this ad.` },
    real: { ...(o.media && { file: `/api/media/${o.media}` }), video: o.video, length: o.length, wants: groupWords(o.audience), liked: shared(o.audience.likes, { interests }).length > 0 },
  };
}

export async function viewerOf(db: Db, userId: string, now: Date): Promise<(Viewer & { paused: boolean }) | null> {
  const [p] = await db.query<{ birthday: string; region: Place | null; languages: Language[]; paused: boolean }>('select birthday::text as birthday, region, languages, paused from profiles where user_id = $1', [userId]);
  if (!p) return null;
  const [year, month, day] = p.birthday.split('-').map(Number) as [number, number, number];
  const interests = await db.query<{ id: InterestId; often: number }>('select topic as id, often from interests where user_id = $1 order by place', [userId]);
  return { age: ageOn({ year, month, day }, now), region: p.region, languages: p.languages, interests, paused: p.paused };
}

const mostShown = 40;

/**
 * Campaigns this person can start right now. Each one is running, wants people like them, pays what their rank can earn,
 * and has the money for every step. Nobody sees their own business's ads, and each person is only asked once.
 */
export async function onOffer(db: Db, userId: string, rank: Rank, v: Viewer, now: Date, only: string | null = null): Promise<OnOffer[]> {
  const rows = await db.query<{ business_id: string; data: Campaign; name: string; free: number }>(
    `select c.business_id, c.data, b.name, coalesce(f.balance, 0)::float8 as free
     from campaigns c join businesses b on b.id = c.business_id left join money_accounts f on f.key = 'campaign:' || c.id || ':free' and f.closed_at is null
     where c.status = 'running' and ($2::text is null or c.id = $2) and not b.stopped and b.refused_at is null
       and not exists (select 1 from business_members m where m.business_id = b.id and m.user_id = $1)
       and not exists (select 1 from ad_dislikes d where d.user_id = $1 and d.ad = c.id)
       and not exists (select 1 from ad_sessions s where s.user_id = $1 and s.ad = c.id and s.ended_at is not null and s.done > 0 and s.started_at > b.made_at)
     order by c.changed_at desc limit 500`,
    [userId, only],
  );
  const today = toDay(now);
  const most = levelOf(rank).to;
  const fit = rows.filter(({ data: c, free }) => {
    const { plan } = c;
    return !c.halted && plan.starts <= today && plan.ends >= today && (plan.file?.id || isDemo()) && rewardOf(plan.pay) <= most && free >= setAside(plan.pay, c.fee) && (!plan.most || watched(c) + c.held.people < plan.most) && suits(plan.audience, v);
  });
  const limited = fit.filter((r) => r.data.plan.daily).map((r) => r.data.id);
  const spent = limited.length ? await db.query<{ ad: string; amount: number }>('select ad, sum(amount)::float8 as amount from rewards where ad = any($1::text[]) and at >= $2 and not checking group by ad', [limited, startOfDay(now)]) : [];
  return fit
    .filter(({ data: c }) => {
      if (!c.plan.daily) return true;
      const earned = spent.find((s) => s.ad === c.id)?.amount ?? 0;
      const used = earned + feeOn(earned, c.fee) + c.held.amount;
      // A limit too small for one person still lets one through, or the ad would never run.
      return used === 0 || used + setAside(c.plan.pay, c.fee) <= c.plan.daily;
    })
    .slice(0, mostShown)
    .map(({ business_id, data, name }) => ({ business: business_id, campaign: data, offer: offerOf(data, name), steps: stepsOf(data) }));
}

/** Every business's ad this person can open, with any they're halfway through at the price they were promised. */
export async function offersFor(db: Db, userId: string, rank: Rank, now: Date): Promise<Ad[]> {
  const v = await viewerOf(db, userId, now);
  if (!v || v.paused) return [];
  const open = await db.query<{ offer: Offer; steps: Step[] }>('select offer, steps from ad_sessions where user_id = $1 and ended_at is null and offer is not null', [userId]);
  const fresh = (await onOffer(db, userId, rank, v, now)).filter((o) => !open.some((s) => s.offer.campaign === o.offer.campaign));
  const { ai } = await rulesToday(db, now);
  const fits = ai.off.matching ? new Map() : await fitsOf(db, fresh.map((o) => o.offer.campaign));
  // Until the AI has read an ad, only what the business picked counts. Everyone here may see every one of these: this is just the order.
  const score = (o: OnOffer) => {
    const fit = fits.get(o.offer.campaign);
    return fit ? scoreFor(fit, v.interests) : shared(o.offer.audience.likes, v).length ? 60 : 20;
  };
  const best = fresh.map((o) => ({ o, at: score(o) })).sort((a, b) => b.at - a.at);
  return [...open, ...best.map((b) => b.o)].map((o) => adFrom(o.offer, o.steps, userId, v.interests));
}
