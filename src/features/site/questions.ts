import { costEach } from '@/features/pricing/bill';
import type { Terms } from '@/features/pricing/terms';
import { shortMoney } from '@/lib/money';

export type Asked = { q: string; a: string };

export const earnerQuestions = ({ first }: Pick<Terms, 'first'>): readonly Asked[] => [
  { q: 'Is this real money?', a: 'Yes. Brands pay for the ads, and part of that goes to you in dollars. No points, no gift cards.' },
  { q: 'How much can I make?', a: 'It depends on which ads are open to you, and that changes from day to day. Most ads pay small amounts. Think of it as extra, not a wage.' },
  { q: 'When can I take money out?', a: `Your first withdrawal opens at ${shortMoney(first)}, after a quick ID check. After that you can take out smaller amounts.` },
  { q: 'Where does the money go?', a: 'To your own bank account or debit card. We’ll show you how long it should take before you send it.' },
  { q: 'What if I get a wrong answer?', a: 'You can usually have another go, and the ad tells you if you can’t. Money you’ve already earned is yours.' },
  { q: 'Do I have to say nice things?', a: 'No. A bad review pays exactly the same as a good one.' },
  { q: 'Who sees my answers?', a: 'Brands see totals for a group of people. They don’t see your name, phone number or bank.' },
  { q: 'Does it cost anything?', a: 'No. Joining is free and you’ll never pay to unlock money you’ve earned.' },
  { q: 'Who can join?', a: 'Anyone 18 or over, in a country where we’re open. You’ll see if yours is on the list when you sign up.' },
  { q: 'How do I leave?', a: 'Close your account from your profile, any time. We’ll sort out what we owe you first.' },
];

export const businessQuestions = ({ fee }: Pick<Terms, 'fee'>): readonly Asked[] => [
  { q: 'What am I paying for?', a: 'People who really watched your ad and did what you asked: answered your questions, rated it, or told you more.' },
  { q: 'How much does it cost?', a: `You choose what each person earns and we add ${fee}% on top. If someone earns $5, you pay ${shortMoney(costEach(500, fee))}.` },
  { q: 'How do you know they watched?', a: 'We check it on our side, not on their phone. Then your questions show whether they took it in.' },
  { q: 'Can I add money later?', a: 'Any time, even while a campaign is running. We’ll warn you when it’s getting low.' },
  { q: 'What if the money runs out?', a: 'Your ads stop. Anyone halfway through still gets paid, because we set their money aside before they start.' },
  { q: 'Can I change the reward?', a: 'Yes, for people who haven’t started yet. Nobody’s pay changes once they’ve begun.' },
  { q: 'How long can my ad be?', a: '5, 10, 20, 30, 45 or 60 seconds. Longer ads cost more.' },
  { q: 'Who writes the questions?', a: 'You can, or our AI can write a first draft from your ad. Nothing goes out until you’ve approved it.' },
  { q: 'Can I ask for good reviews?', a: 'No. You’re paying for honest ones, and everybody earns the same whatever they say.' },
  { q: 'Can my team use it too?', a: 'Yes. Give each person only the access they need, from full control to just reading reports.' },
];
