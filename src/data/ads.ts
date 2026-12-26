import type { ArtName } from '@/components/Art';
import type { Cents } from '@/lib/money';
import type { InterestId } from './interests';
import { moreAds } from './moreAds';
import type { Rank } from './ranks';
import type { WorldId } from './worlds';

/**
 * SAMPLE DATA. The brands, prices, questions and claims below are made up. They fill the app on a test copy.
 * Ads that businesses have paid for come from the server, in the same shape.
 */

export type MilestoneKind = 'watch' | 'question' | 'rate' | 'more';

export type Milestone = {
  id: string;
  kind: MilestoneKind;
  reward: Cents;
  /** What a business's own ad asks at this step, in order. Sample ads keep theirs on the ad. */
  asks?: Ask[];
};

/** One question from a business. `options` is only there when there are choices. */
export type Ask = { id: string; prompt: string; options?: Question['options']; /** There's no wrong answer to this one. */ opinion?: true };

export type Question = {
  prompt: string;
  options: { id: string; label: string; short: string }[];
};

export type Ad = {
  id: string;
  brand: string;
  seconds: number;
  art: ArtName;
  alt: string;
  /** Puts the ad on the Home orbit, at this size. The rest are found through Explore, search and Ask AI. */
  orbitScale?: number;
  /** The planet it sits on in Explore. */
  world: WorldId;
  scene: 'drive' | 'float';
  /** The light behind the product while its ad plays. */
  tint: string;
  milestones: Milestone[];
  /** Lines shown over the ad. `until` is a share of its length, from 0 to 1. */
  captions: { until: number; text: string }[];
  /** The interest this ad is matched on, and who is paying for it. */
  topic: InterestId;
  buyer: string;
  /** What each step pays at the first two ranks, where ads pay $0.10 to $1, then $1 to $3. */
  lowerRewards?: Record<'Explorer' | 'Bronze', Cents[]>;
  explain: { button: string; command: string; short: string; long: string };
  question?: Question;
  morePrompt?: string;
  /** Only on an ad a business has paid for. `file` is its own video or picture. */
  real?: { file?: string; video: boolean; /** Seconds the video really lasts. */ length: number; /** Who the business asked for, in words. */ wants: string; /** It goes with something they like. */ liked: boolean };
};

/** One for each of the six lengths. */
const homeAds: Ad[] = [
  {
    id: 'orsa-one',
    brand: 'Orsa One',
    seconds: 60,
    art: 'car',
    alt: 'A red Orsa One electric car',
    orbitScale: 1.45,
    world: 'cars',
    scene: 'drive',
    tint: '#8A2F5B',
    milestones: [
      { id: 'watch', kind: 'watch', reward: 100 },
      { id: 'question', kind: 'question', reward: 200 },
      { id: 'rate', kind: 'rate', reward: 300 },
      { id: 'more', kind: 'more', reward: 400 },
    ],
    captions: [
      { until: 0.233, text: 'Meet the Orsa One' },
      { until: 0.566, text: 'Up to 300 miles on one charge' },
      { until: 0.833, text: 'Charge overnight, at home' },
      { until: 1, text: 'Orsa One. Go quietly.' },
    ],
    topic: 'cars',
    buyer: 'Orsa',
    lowerRewards: { Explorer: [10, 20, 30, 40], Bronze: [30, 60, 90, 120] },
    explain: {
      button: 'Explain the car',
      command: 'Explain this car',
      short: 'It’s a small electric car made for city driving.',
      long: 'A small electric car for the city. That comes from Orsa, and they’re paying for this ad.',
    },
    question: {
      prompt: 'How far does the Orsa One go on one charge?',
      options: [200, 250, 300, 350].map((n) => ({ id: String(n), label: `${n} miles`, short: String(n) })),
    },
    morePrompt: 'What would make you test-drive an electric car?',
  },
  {
    id: 'nubo',
    brand: 'Nubo',
    seconds: 45,
    art: 'device',
    alt: 'A blue Nubo phone',
    orbitScale: 1,
    world: 'tech',
    scene: 'float',
    tint: '#235A8C',
    milestones: [
      { id: 'watch', kind: 'watch', reward: 100 },
      { id: 'question', kind: 'question', reward: 200 },
      { id: 'rate', kind: 'rate', reward: 300 },
    ],
    captions: [
      { until: 0.25, text: 'This is Nubo' },
      { until: 0.6, text: 'Two days on one charge' },
      { until: 0.85, text: 'One price. No contract.' },
      { until: 1, text: 'Nubo. Keep talking.' },
    ],
    topic: 'phones',
    buyer: 'Nubo',
    lowerRewards: { Explorer: [15, 25, 40], Bronze: [50, 85, 125] },
    explain: {
      button: 'Explain the phone',
      command: 'Explain this phone',
      short: 'It’s a phone sold at one price, with no contract.',
      long: 'A phone sold at one price, with no contract. That comes from Nubo, and they’re paying for this ad.',
    },
    question: {
      prompt: 'How long does the Nubo last on one charge?',
      options: [1, 2, 3, 4].map((n) => ({ id: String(n), label: n === 1 ? '1 day' : `${n} days`, short: n === 1 ? '1 day' : `${n} days` })),
    },
  },
  {
    id: 'hushtone',
    brand: 'Hushtone',
    seconds: 30,
    art: 'phones',
    alt: 'Hushtone headphones',
    orbitScale: 1,
    world: 'music',
    scene: 'float',
    tint: '#5A3F9E',
    milestones: [
      { id: 'watch', kind: 'watch', reward: 100 },
      { id: 'question', kind: 'question', reward: 100 },
      { id: 'rate', kind: 'rate', reward: 200 },
    ],
    captions: [
      { until: 0.3, text: 'Quiet on the train' },
      { until: 0.7, text: 'Thirty hours between charges' },
      { until: 1, text: 'Hushtone. Hear less.' },
    ],
    topic: 'technology',
    buyer: 'Hushtone',
    lowerRewards: { Explorer: [15, 15, 30], Bronze: [55, 55, 110] },
    explain: {
      button: 'Explain these',
      command: 'Explain these headphones',
      short: 'They’re headphones that block out noise.',
      long: 'Headphones that block out noise. That comes from Hushtone, and they’re paying for this ad.',
    },
    question: {
      prompt: 'How long does the battery last?',
      options: [10, 20, 30, 40].map((n) => ({ id: String(n), label: `${n} hours`, short: String(n) })),
    },
  },
  {
    id: 'strido',
    brand: 'Strido',
    seconds: 20,
    art: 'shoe',
    alt: 'A yellow Strido running shoe',
    orbitScale: 0.95,
    world: 'style',
    scene: 'float',
    tint: '#0F6B6B',
    milestones: [
      { id: 'watch', kind: 'watch', reward: 100 },
      { id: 'question', kind: 'question', reward: 150 },
    ],
    captions: [
      { until: 0.35, text: 'Light as air' },
      { until: 0.75, text: 'Made from old bottles' },
      { until: 1, text: 'Strido. Off you go.' },
    ],
    topic: 'wellness',
    buyer: 'Strido',
    lowerRewards: { Explorer: [16, 24], Bronze: [70, 110] },
    explain: {
      button: 'Explain the shoe',
      command: 'Explain this shoe',
      short: 'It’s a light running shoe made from old bottles.',
      long: 'A light running shoe made from old bottles. That comes from Strido, and they’re paying for this ad.',
    },
    question: {
      prompt: 'What’s the shoe made from?',
      options: [
        { id: 'tyres', label: 'Old tyres', short: 'tyres' },
        { id: 'bottles', label: 'Old bottles', short: 'bottles' },
        { id: 'nets', label: 'Fishing nets', short: 'nets' },
        { id: 'cork', label: 'Cork', short: 'cork' },
      ],
    },
  },
  {
    id: 'mira-skin',
    brand: 'Mira Skin',
    seconds: 10,
    art: 'bottle',
    alt: 'A bottle of Mira Skin cream',
    orbitScale: 1,
    world: 'beauty',
    scene: 'float',
    tint: '#A0325F',
    milestones: [
      { id: 'watch', kind: 'watch', reward: 40 },
      { id: 'question', kind: 'question', reward: 60 },
    ],
    captions: [
      { until: 0.6, text: 'One pump, before bed' },
      { until: 1, text: 'Mira Skin. Sleep on it.' },
    ],
    topic: 'beauty',
    buyer: 'Mira Skin',
    lowerRewards: { Explorer: [8, 12], Bronze: [55, 85] },
    explain: {
      button: 'Explain the cream',
      command: 'Explain this cream',
      short: 'It’s a face cream you use at night.',
      long: 'A face cream you use at night. That comes from Mira Skin, and they’re paying for this ad.',
    },
    question: {
      prompt: 'When do you use it?',
      options: [
        { id: 'morning', label: 'In the morning', short: 'the morning' },
        { id: 'lunch', label: 'After lunch', short: 'after lunch' },
        { id: 'gym', label: 'After the gym', short: 'after the gym' },
        { id: 'bed', label: 'Before bed', short: 'before bed' },
      ],
    },
  },
  {
    id: 'fizzle',
    brand: 'Fizzle',
    seconds: 5,
    art: 'can',
    alt: 'A can of Fizzle',
    orbitScale: 1,
    world: 'food',
    scene: 'float',
    tint: '#8A5200',
    milestones: [{ id: 'watch', kind: 'watch', reward: 50 }],
    captions: [{ until: 1, text: 'Fizzle. Loud lemon.' }],
    topic: 'food',
    buyer: 'Fizzle',
    lowerRewards: { Explorer: [10], Bronze: [100] },
    explain: {
      button: 'Explain the drink',
      command: 'Explain this drink',
      short: 'It’s a fizzy lemon drink.',
      long: 'A fizzy lemon drink. That comes from Fizzle, and they’re paying for this ad.',
    },
  },
];

export const ads: Ad[] = [...homeAds, ...moreAds];

/** The same ads at lower-rank pay. Built once, so an ad never changes while someone is in it. */
const atPayOf = (rank: 'Explorer' | 'Bronze'): Ad[] => ads.map((ad) => ({ ...ad, milestones: ad.milestones.map((m, i) => ({ ...m, reward: ad.lowerRewards?.[rank][i] ?? m.reward })) }));
const lower = { Explorer: atPayOf('Explorer'), Bronze: atPayOf('Bronze') };

/** SAMPLE: the made-up ads each rank sees. */
export const adsFor = (rank: Rank): Ad[] => (rank === 'Explorer' || rank === 'Bronze' ? lower[rank] : ads);

export const findAd = (id: string) => ads.find((ad) => ad.id === id);
