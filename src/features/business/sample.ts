import { feePercent } from '@/features/pricing/bill';
import { addDays, toDay, toMonth } from '@/lib/dates';
import { nothingKept, usualAlerts } from './access';
import { anyone } from './audience';
import { blankPlan, question } from './plan';
import { type Business, type Campaign, type Entry, type Pay, type Plan, type Results, type Status, type Step } from './types';

/** A business that has just joined: nothing made, nothing spent. */
export const newBusiness = (company: string, email: string): Business => ({
  joined: false,
  company: { name: company, website: '', address: '', registration: '' },
  owner: { name: '', job: '', email, phone: '' },
  checks: { email: false, website: false, id: false, passed: null },
  ...nothingKept(feePercent),
  billTo: { name: company, tax: '', email },
  team: [],
  alerts: usualAlerts(),
  mailOften: 'week',
  learned: null,
});

const nothingHeld = { people: 0, amount: 0 };

/** SAMPLE: Strido, a made-up shoe company. Every total on every page is worked out from these records. */
export function strido(now: Date): Business {
  const ago = (days: number) => addDays(now, -days).toISOString();
  const day = (days: number) => toDay(addDays(now, days));

  const plan = (p: Partial<Plan>): Plan => ({
    ...blankPlan(now),
    file: { name: 'strido.mp4', video: true },
    captions: true,
    audience: { ...anyone, to: 54, likes: ['Running', 'Outdoors'] },
    starts: day(-20),
    ends: day(30),
    ...p,
  });
  const everyone = (people: number, pay: Pay) => (['watch', 'answer', 'rate', 'more'] as Step[]).map((step, i) => ({ step, pay: pay[i]!, people })).filter((p) => p.pay > 0);

  type Extra = Partial<Omit<Campaign, 'id' | 'plan' | 'status' | 'since'>>;
  const campaign = (id: string, status: Status, since: number, p: Partial<Plan>, extra: Extra = {}): Campaign => ({
    id,
    art: 'shoe',
    status,
    since: ago(since),
    plan: plan({ ...(extra.budget !== undefined && { budget: extra.budget }), ...p }),
    budget: 0,
    paid: [],
    held: nothingHeld,
    returned: 0,
    fee: feePercent,
    results: null,
    ...extra,
  });

  const age = (counts: number[]): Results['sets'][number]['answers'] =>
    ['18 to 24', '25 to 34', '35 to 44', '45 to 54', '55 and over'].map((text, i) => ({ text, people: counts[i]! }));
  const ages = (counts: number[], lesson: string) => ({ tab: 'Who', question: 'Everyone who watched it all, by age', answers: age(counts), lesson: `${lesson} You see groups here, never single people.` });

  const lightPay: Pay = [50, 75, 50, 75];
  const campaigns: Campaign[] = [
    campaign(
      'light-as-air',
      'running',
      23,
      {
        name: 'Light as air',
        about: 'The lightest shoe we make. It’s made from old bottles.',
        seconds: 20,
        pay: lightPay,
        questions: [
          question('fact', 'What’s the shoe made from?', ['Old bottles', 'Leather', 'Rubber'], true),
          question('stars', 'How was the ad?', [], true),
          question('open', 'What did you think of the shoe?', [], true),
        ],
      },
      {
        budget: 500_000,
        paid: [
          { step: 'watch', pay: 50, people: 1430 },
          { step: 'answer', pay: 75, people: 1204 },
          { step: 'rate', pay: 50, people: 1150 },
          { step: 'more', pay: 75, people: 880 },
        ],
        held: { people: 18, amount: 5875 },
        results: {
          started: 1640,
          firstTry: 1079,
          stars: [402, 391, 207, 92, 58],
          sets: [
            {
              tab: 'Question',
              question: 'What’s the shoe made from? First tries.',
              answers: [{ text: 'Old bottles', people: 1079, right: true }, { text: 'Leather', people: 205 }, { text: 'Rubber', people: 146 }],
              lesson: 'Three in four got it first time. A clear “made from old bottles” near the start would help the rest.',
            },
            {
              tab: 'Stars',
              question: 'How was the ad?',
              answers: [{ text: '5 stars', people: 402 }, { text: '4 stars', people: 391 }, { text: '3 stars', people: 207 }, { text: '2 stars', people: 92 }, { text: '1 star', people: 58 }],
              lesson: 'Most low scores say the same thing: the music is too loud.',
            },
            {
              tab: 'Said more',
              question: 'What came up most',
              answers: [{ text: 'It’s light', people: 611 }, { text: 'The color', people: 240 }, { text: 'The price', people: 198 }, { text: 'No half sizes', people: 127 }],
              lesson: 'They like how it feels. The price and the missing half sizes put people off.',
            },
            ages([372, 486, 315, 171, 86], 'It’s doing best with people aged 25 to 34.'),
          ],
          said: {
            start: 'People love',
            strong: 'how light it is.',
            end: 'They’re not sure what it costs.',
            quotes: ['Picked it up and thought the box was empty.', 'Nice shoe, but you never told me the price.'],
          },
        },
      },
    ),
    campaign(
      'which-box',
      'running',
      20,
      {
        name: 'Which box?',
        about: 'Two boxes for the same shoe. One plain, one green.',
        goal: 2,
        kind: 'Packaging test',
        file: { name: 'two-boxes.png', video: false },
        pay: [100, 200, 0, 0],
        questions: [question('pick', 'Which box would you pick up first?', ['The plain one', 'The green one'], true)],
      },
      {
        art: 'gem',
        budget: 150_000,
        paid: everyone(369, [100, 200, 0, 0]),
        results: {
          started: 391,
          firstTry: null,
          stars: null,
          sets: [
            {
              tab: 'Picks',
              question: 'Which box would you pick up first?',
              answers: [{ text: 'The plain one', people: 231 }, { text: 'The green one', people: 138 }],
              lesson: 'The plain one is winning. People said it looks “expensive” and “like a present”.',
            },
            ages([96, 118, 82, 45, 28], 'People under 25 are split almost evenly, and they call the green one “fun”. Everyone older prefers the plain one.'),
          ],
        },
      },
    ),
    campaign(
      'talk-to-runners',
      'scheduled',
      9,
      {
        name: 'Talk to runners',
        about: 'Half an hour with people who run every week.',
        goal: 4,
        kind: 'Voice interview',
        pay: [500, 1000, 1000, 2500],
        starts: day(19),
        ends: day(47),
        questions: [
          question('pick', 'How often do you run?', ['Every day', 'A few times a week', 'Once a week'], true),
          question('stars', 'How happy are you with your running shoes?', [], true),
          question('open', 'Tell us about the last pair you bought.', [], true),
        ],
      },
      { art: 'smile', budget: 250_000 },
    ),
    campaign(
      'winter-colors',
      'checking',
      1,
      {
        name: 'Winter colors',
        about: 'Three new colors for winter: pine, frost and ember.',
        goal: 3,
        kind: 'New idea test',
        file: { name: 'winter-colors.png', video: false },
        pay: [50, 100, 50, 100],
        starts: day(7),
        questions: [
          question('pick', 'Which color would you wear?', ['Pine', 'Frost', 'Ember'], true),
          question('stars', 'How do the colors look together?', [], true),
          question('open', 'What’s missing for you?', [], true),
        ],
      },
      { budget: 200_000 },
    ),
    campaign(
      'try-our-website',
      'ready',
      2,
      {
        name: 'Try our website',
        about: 'Find a trail shoe in your size and put it in the basket.',
        goal: 4,
        kind: 'Website test',
        file: { name: 'website-tour.mp4', video: true },
        pay: [100, 200, 200, 500],
        starts: day(0),
        questions: [
          question('pick', 'Did you find your size?', ['Yes', 'No', 'I gave up'], true),
          question('stars', 'How easy was it?', [], true),
          question('open', 'What slowed you down?', [], true),
        ],
      },
      { art: 'device', budget: 125_000 },
    ),
    campaign(
      'trail-shoe-story',
      'paused',
      3,
      {
        name: 'The trail shoe story',
        about: 'How a shoe made for wet rock gets tested in the hills.',
        seconds: 60,
        pay: [100, 150, 100, 150],
        questions: [
          question('fact', 'What was it called?', ['Strido Trail', 'Strido Rock', 'Trail Boss'], true),
          question('stars', 'How was the story?', [], true),
          question('open', 'What stayed with you?', [], true),
        ],
      },
      {
        budget: 300_000,
        paid: everyone(200, [100, 150, 100, 150]),
        results: {
          started: 231,
          firstTry: 176,
          stars: [105, 60, 25, 8, 2],
          sets: [
            {
              tab: 'Question',
              question: 'What was it called? First tries.',
              answers: [{ text: 'Strido Trail', people: 176, right: true }, { text: 'Strido Rock', people: 15 }, { text: 'Trail Boss', people: 9 }],
              lesson: 'Nearly nine in ten got the name first time. A longer ad gave it time to sink in.',
            },
            {
              tab: 'Said more',
              question: 'What came up most',
              answers: [{ text: 'It grips', people: 96 }, { text: 'The hills', people: 71 }, { text: 'The price', people: 33 }],
              lesson: 'The grip is what people take away from this one.',
            },
            ages([28, 61, 57, 34, 20], 'It holds people from 25 to 44 best.'),
          ],
        },
      },
    ),
    campaign(
      'back-to-school',
      'empty',
      100,
      {
        name: 'Back to school',
        about: 'Tough shoes for the first day back.',
        seconds: 10,
        pay: [25, 50, 25, 0],
        questions: [
          question('fact', 'What does it cost?', ['$79', '$99', '$129'], true),
          question('fact', 'Who are they for?', ['School kids', 'Runners', 'Hikers'], true),
          question('stars', 'How was the ad?', [], true),
        ],
      },
      {
        budget: 75_000,
        paid: everyone(600, [25, 50, 25, 0]),
        results: {
          started: 702,
          firstTry: 396,
          stars: [90, 160, 180, 110, 60],
          sets: [
            {
              tab: 'Question',
              question: 'Who are they for? First tries.',
              answers: [{ text: 'School kids', people: 396, right: true }, { text: 'Runners', people: 140 }, { text: 'Hikers', people: 64 }],
              lesson: 'One in three missed who it’s for. Ten seconds may be too short.',
            },
            ages([210, 150, 140, 70, 30], 'Mostly under 25 so far.'),
          ],
        },
      },
    ),
    campaign(
      'summer-run',
      'finished',
      113,
      {
        name: 'Summer run',
        about: 'A light shoe for hot days.',
        pay: [50, 100, 50, 200],
        questions: [
          question('fact', 'What’s it best for?', ['Hot days', 'Snow', 'Dancing'], true),
          question('fact', 'How heavy is it?', ['180 grams', '320 grams', '500 grams'], true),
          question('fact', 'What color was it?', ['Yellow', 'Red', 'Blue'], true),
          question('stars', 'How was the ad?', [], true),
          question('open', 'Would you run in it?', [], true),
        ],
      },
      {
        budget: 400_000,
        paid: everyone(770, [50, 100, 50, 200]),
        returned: 15_000,
        results: {
          started: 861,
          firstTry: 701,
          stars: [330, 260, 120, 40, 20],
          sets: [
            {
              tab: 'Question',
              question: 'What’s it best for? First tries.',
              answers: [{ text: 'Hot days', people: 701, right: true }, { text: 'Snow', people: 45 }, { text: 'Dancing', people: 24 }],
              lesson: 'Nine in ten knew what it’s for.',
            },
            {
              tab: 'Said more',
              question: 'What came up most',
              answers: [{ text: 'It looks comfy', people: 402 }, { text: 'It looks fast', people: 233 }, { text: 'The price', people: 135 }],
              lesson: 'Comfort beats speed. People run for fun, not to win.',
            },
            ages([160, 250, 190, 110, 60], 'It did well with every age.'),
          ],
        },
      },
    ),
    campaign(
      'cheaper-than-ever',
      'changes',
      2,
      {
        name: 'Cheaper than ever',
        about: 'The cheapest shoe in the world.',
        seconds: 5,
        pay: [25, 25, 0, 0],
        budget: 50_000,
        starts: day(10),
        questions: [question('fact', 'What was the ad for?', ['Shoes', 'Socks', 'Hats'], true)],
      },
      { fix: '“Cheapest shoe in the world” needs proof' },
    ),
    campaign('kids-range', 'draft', 5, {
      name: 'Kids range',
      about: 'Shoes with a strap that closes itself.',
      seconds: 45,
      pay: [100, 150, 100, 250],
      budget: 150_000,
      starts: day(14),
      ends: day(42),
      questions: [
        question('fact', 'What does the strap do?', ['Closes itself', 'Glows', 'Changes color']),
        question('fact', 'Who are they for?', ['Kids', 'Runners', 'Nurses']),
        question('stars', 'How many stars would you give them?'),
        question('open', 'What would stop you buying them?'),
      ],
    }),
    campaign('autumn-sale', 'cancelled', 4, { name: 'Autumn sale', about: 'A week of lower prices.', seconds: 10, pay: [25, 50, 25, 0] }, { budget: 25_000, returned: 25_000 }),
  ];

  let count = 0;
  const entry = (days: number, kind: Entry['kind'], amount: number, extra: Partial<Entry> = {}): Entry => ({ id: `sample-${count++}`, at: ago(days), kind, amount, ...extra });

  const month = (back: number) => toMonth(new Date(now.getFullYear(), now.getMonth() - back, 1));

  return {
    ...newBusiness('Strido', 'maya@strido.example'),
    joined: true,
    company: { name: 'Strido', website: 'strido.example', address: '', registration: '' },
    owner: { name: 'Maya', job: 'Owner', email: 'maya@strido.example', phone: '' },
    checks: { email: true, website: true, id: true, passed: ago(145) },
    campaigns,
    entries: [
      entry(145, 'added', 500_000, { by: 'card' }),
      entry(145, 'setup', -400_000, { campaign: 'summer-run' }),
      entry(114, 'setup', -75_000, { campaign: 'back-to-school' }),
      entry(113, 'back', 15_000, { campaign: 'summer-run' }),
      entry(52, 'added', 200_000, { by: 'card' }),
      entry(50, 'setup', -200_000, { campaign: 'trail-shoe-story' }),
      entry(26, 'added', 1_000_000, { by: 'bank' }),
      entry(26, 'more', -100_000, { campaign: 'trail-shoe-story' }),
      entry(23, 'setup', -500_000, { campaign: 'light-as-air' }),
      entry(20, 'setup', -150_000, { campaign: 'which-box' }),
      entry(14, 'setup', -125_000, { campaign: 'try-our-website' }),
      entry(12, 'added', 500_000, { by: 'card' }),
      entry(9, 'setup', -250_000, { campaign: 'talk-to-runners' }),
      entry(6, 'setup', -25_000, { campaign: 'autumn-sale' }),
      entry(4, 'back', 25_000, { campaign: 'autumn-sale' }),
      entry(4, 'refund', -25_000, { by: 'card', coming: true }),
      entry(1, 'setup', -200_000, { campaign: 'winter-colors' }),
    ],
    bills: [
      {
        number: 'PMN-0084',
        month: month(0), fee: feePercent,
        lines: [
          { campaign: 'light-as-air', name: 'Light as air', people: 1430, earned: 285_300 },
          { campaign: 'which-box', name: 'Which box?', people: 369, earned: 110_700 },
        ],
      },
      { number: 'PMN-0083', month: month(1), fee: feePercent, lines: [{ campaign: 'trail-shoe-story', name: 'The trail shoe story', people: 200, earned: 100_000 }] },
      { number: 'PMN-0082', month: month(3), fee: feePercent, lines: [{ campaign: 'back-to-school', name: 'Back to school', people: 600, earned: 60_000 }] },
      { number: 'PMN-0081', month: month(4), fee: feePercent, lines: [{ campaign: 'summer-run', name: 'Summer run', people: 770, earned: 308_000 }] },
    ],
    days: [142, 188, 204, 131, 118, 164, 176].map((people, i) => ({ day: day(i - 6), people })),
    asked: [
      { id: 'cost', campaign: 'back-to-school', text: 'What does it cost?', right: 21, better: 'Is it more or less than $100?' },
      { id: 'heavy', campaign: 'summer-run', text: 'How heavy is it?', right: 38, better: 'Is it lighter than a can of drink?' },
      { id: 'made', campaign: 'light-as-air', text: 'What’s the shoe made from?', right: 75 },
      { id: 'called', campaign: 'trail-shoe-story', text: 'What was it called?', right: 88 },
      { id: 'color', campaign: 'summer-run', text: 'What color was it?', right: 97, better: 'What did it do on hot days?' },
    ],
    card: '4417',
    bank: '0926',
    billTo: { name: 'Strido', tax: '', email: 'accounts@strido.example' },
    team: [
      { id: 'tomas', name: 'Tomás', email: 'tomas@strido.example', role: 'marketing' },
      { id: 'aisha', name: 'Aisha', email: 'aisha@strido.example', role: 'campaigns' },
      { id: 'ben', name: 'Ben', email: 'ben@strido.example', role: 'money' },
      { id: 'lin', name: 'Lin', email: 'lin@strido.example', role: 'reports' },
    ],
    learned: {
      remember: 'It’s light, and it’s made from old bottles.',
      wrong: 'A lot of people think it’s only for running.',
      like: 'The color, and that you can wash it.',
      off: 'No price in the ad, and no half sizes.',
    },
  };
}
