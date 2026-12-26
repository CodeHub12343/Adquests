import { addDays } from '@/lib/dates';
import { sum, type Cents } from '@/lib/money';
import { firstRules } from './rules';
import { pots, type Admin, type BookEntry, type Move, type Pot, type Topic } from './types';

/** What each pot holds on the first morning, $1,420,000.00 in all. */
const held: Record<Pot, Cents> = { unused: 41_261_425, campaigns: 68_823_050, wallets: 23_648_575, ours: 5_841_950, sorting: 2_425_000 };

const move = (party: string, pot: Move['pot'], amount: Cents): Move => ({ party, pot, amount });

/** SAMPLE: a busy morning at the office. Every person, business and amount is made up. Times count back from now. */
export function sampleAdmin(now: Date): Admin {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000).toISOString();
  const days = (n: number, hour = 15) => {
    const d = addDays(now, -n);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, 20).toISOString();
  };
  const hours = (n: number) => ago(n * 60);

  const entry = (n: number, at: string, name: string, why: string, ...moves: Move[]): BookEntry => ({ id: `E-${n}`, at, name, why, moves });
  const entries = [
    entry(90412, ago(4), 'Leo earned $10', 'Four steps, all finished. The reward was fixed when Leo pressed play.', move('Volta Mini, campaign money', 'campaigns', -1250), move('Leo’s wallet', 'wallets', 1000), move('Us', 'ours', 250)),
    entry(90411, ago(9), 'Volta added money', 'By card. The bank’s own number for it is saved with this entry.', move('Volta’s card', 'outside', -500_000), move('Volta’s wallet', 'unused', 500_000)),
    entry(90410, ago(16), 'The same payment, told twice', 'The bank sent the same message two times. We only counted the first.', move('Volta’s card', 'outside', 0), move('Volta’s wallet', 'unused', 0)),
    entry(90396, ago(36), 'Owen took out $35', 'Sent to a card Owen has used before.', move('Owen’s wallet', 'wallets', -3500), move('Owen’s card', 'outside', 3500)),
    entry(90377, hours(3), 'Grace’s $60 came back', 'The account number was one digit short. Grace has the money again.', move('Grace’s bank', 'outside', -6000), move('Grace’s wallet', 'wallets', 6000)),
    entry(90102, days(3), 'Hushtone got $300 back', 'They made the campaign smaller. Nobody had earned this part.', move('Quiet on the train, campaign money', 'campaigns', -30_000), move('Hushtone’s wallet', 'unused', 30_000)),
  ];
  const opening = Object.fromEntries(pots.map((p) => [p, held[p] - sum(entries.flatMap((e) => e.moves.filter((m) => m.pot === p).map((m) => m.amount)))])) as Record<Pot, Cents>;

  let n = 0;
  const line = (at: string, who: string, did: string, why: string, about: Topic) => ({ id: `sample-${n++}`, at, who, did, why, about });

  return {
    made: now.toISOString(),
    staff: [
      { id: 'helen', name: 'Helen', email: 'helen@adquests.example', role: 'owner', art: 'moonGreen' },
      { id: 'priya', name: 'Priya', email: 'priya@adquests.example', role: 'money', art: 'moonViolet' },
      { id: 'ella', name: 'Ella', email: 'ella@adquests.example', role: 'manager', art: 'moonTeal' },
      { id: 'jonas', name: 'Jonas', email: 'jonas@adquests.example', role: 'safety', art: 'moonAmber' },
    ],
    log: [
      line(ago(4), 'ella', 'looked at Leo’s email address', 'Opened from People', 'People'),
      line(ago(16), 'computer', 'ignored a payment message it had already counted', 'E-90410', 'Computer'),
      line(ago(25), 'priya', 'agreed to give Chloe $12', 'Jonas asked. An ad crashed halfway through.', 'Money'),
      line(ago(44), 'computer', 'started sending alerts by email', 'Text messages were late', 'Computer'),
      line(ago(58), 'priya', 'paused payouts for Rex', 'One of nine accounts on one phone', 'People'),
      line(ago(96), 'jonas', 'stopped “One phone, one price”', '31 people said the price was wrong', 'Ads'),
      line(days(1, 16), 'helen', 'raised the suggested pay for 60-second ads from $8 to $10', 'Started today. Priya agreed.', 'Rules'),
      line(days(1, 11), 'jonas', 'turned down Easy Cash Loans', 'Loans aren’t allowed. They can appeal.', 'Ads'),
      line(days(3), 'jonas', 'sent $300 back to Hushtone', 'They made the campaign smaller', 'Money'),
      line(days(3, 10), 'helen', 'made Ella a manager', 'Ella runs the day now', 'Rules'),
    ],
    given: {},
    people: [
      { id: 'leo', name: 'Leo', email: 'leo@mail.example', rank: 'Gold', wallet: 11_250, earned: 11_250, right: 91, joined: 'October', history: [{ at: hours(2), text: 'Asked for $112.50, first time' }, { at: days(1), text: 'Reached Gold' }, { at: days(4), text: 'Earned $10 from “Volta Mini”' }] },
      { id: 'marisol', name: 'Marisol', email: 'marisol@mail.example', rank: 'Silver', wallet: 10_400, earned: 10_400, right: 84, joined: 'September', needsId: true, history: [{ at: hours(4), text: 'Sent a photo of an ID' }, { at: days(3), text: 'Earned $6 from “Cold brew, no fuss”' }] },
      { id: 'owen', name: 'Owen', email: 'owen@mail.example', rank: 'Bronze', wallet: 325, earned: 13_825, right: 80, joined: 'August', history: [{ at: ago(36), text: 'Took out $35' }, { at: days(1), text: 'Said “One phone, one price” didn’t pay $4' }, { at: days(24), text: '$100 arrived in the bank' }] },
      { id: 'hana', name: 'Hana', email: 'hana@mail.example', rank: 'Diamond', wallet: 64_000, earned: 431_000, right: 97, joined: 'January', history: [{ at: hours(1), text: 'Asked for $500' }, { at: days(4), text: 'Finished a $75 interview' }, { at: days(12), text: '$500 arrived in the bank' }] },
      { id: 'yusuf', name: 'Yusuf', email: 'yusuf@mail.example', rank: 'Explorer', wallet: 340, earned: 340, right: 66, joined: 'December', isNew: true, history: [{ at: hours(5), text: 'Joined' }, { at: hours(4), text: 'Earned $0.60 from “Cold brew, no fuss”' }] },
      { id: 'chloe', name: 'Chloe', email: 'chloe@mail.example', rank: 'Platinum', wallet: 21_275, earned: 189_050, right: 94, joined: 'March', history: [{ at: hours(1), text: 'Asked for $200' }, { at: days(5), text: 'Earned $30 for testing an app' }] },
      { id: 'rex', name: 'Rex', email: 'rex@mail.example', rank: 'Silver', wallet: 9650, earned: 9650, right: 88, joined: 'December', paused: true, history: [{ at: ago(58), text: 'Payouts paused, looks like one of nine accounts' }, { at: ago(57), text: 'We told Rex why and how to answer' }] },
    ],
    applicants: [
      {
        id: 'fizzle',
        name: 'Fizzle Drinks',
        about: 'Soft drinks, Ohio',
        wants: 'Wants to run a taste test, about $5,000 to start.',
        since: hours(6),
        checks: [
          { name: 'Email works', text: 'Checked when they joined', ok: true },
          { name: 'Registered company', text: 'Found it. The name and address match.', ok: true },
          { name: 'Owns the website', text: 'They answered the email we sent there', ok: true },
          { name: 'ID of the person in charge', text: 'Matches the name on the company', ok: true },
          { name: 'Allowed to advertise here', text: 'Soft drinks are fine', ok: true },
        ],
      },
      {
        id: 'riches',
        name: 'Quick Riches Club',
        about: 'Online trading course',
        wants: 'Wants to run video ads, about $25,000 to start.',
        since: hours(3),
        checks: [
          { name: 'Email works', text: 'Checked when they joined', ok: true },
          { name: 'Registered company', text: 'Nothing under that name', ok: false },
          { name: 'Owns the website', text: 'The site is nine days old', ok: false },
          { name: 'ID of the person in charge', text: 'Not sent yet', ok: false },
          { name: 'Allowed to advertise here', text: '“Get rich” offers aren’t', ok: false },
        ],
      },
    ],
    clients: [
      { id: 'strido', name: 'Strido', about: 'Shoes', running: 2, spent: 1_080_000 },
      { id: 'volta', name: 'Volta', about: 'Cars', running: 4, spent: 6_120_000 },
      { id: 'hushtone', name: 'Hushtone', about: 'Headphones', running: 1, spent: 835_000 },
      { id: 'orsa', name: 'Orsa', about: 'Phones', running: 0, spent: 290_000 },
    ],
    ids: [
      { id: 'marisol', name: 'Marisol', amount: 10_400, since: hours(4), document: 'Driver’s license', card: { name: 'Marisol Vega', born: 'March 4, 1994', ends: 'June 2029', ended: false }, account: { name: 'Marisol Vega', born: 'March 4, 1994' }, match: 71, say: 'Probably the same person', lean: 50 },
      { id: 'alex', name: 'Alex', amount: 10_000, since: hours(3), document: 'Passport', card: { name: 'Alexander Hale', born: 'July 19, 1988', ends: 'January 2031', ended: false }, account: { name: 'Alex Hale', born: 'July 19, 1988' }, match: 93, say: 'Almost certainly the same', lean: 48 },
      { id: 'lena', name: 'Lena', amount: 12_100, since: hours(2), document: 'Driver’s license', card: { name: 'Lena Fischer', born: 'May 2, 2001', ends: 'November 2025', ended: true }, account: { name: 'Lena Fischer', born: 'May 2, 2001' }, match: 88, say: 'Very likely the same', lean: 52 },
      { id: 'joel', name: 'Joel', amount: 10_000, since: hours(1), document: 'Passport', card: { name: 'Thomas Reed', born: 'August 30, 1979', ends: 'March 2028', ended: false }, account: { name: 'Joel Park', born: 'May 11, 1998' }, match: 22, say: 'Probably somebody else', lean: 58 },
    ],
    messages: [
      { id: 'grace', from: 'Grace', who: 'Silver, joined in May', title: 'My payment came back?', text: ['I sent $60 to my bank yesterday and it’s back in my wallet. Did I do something wrong?'], since: hours(3), draft: 'Hi Grace. Nothing’s lost. Your $60 is safe in your wallet. Your bank sent it back because the account number was one digit short. Fix the number in Wallet and send it again, and it should arrive in 1 to 3 working days.', short: 'Your $60 is safe. The account number was one digit short, so fix it in Wallet and send it again.', note: 'Checked against the books: $60 came back this morning.' },
      { id: 'idris', from: 'Idris', who: 'Explorer, joined this week', title: 'Why can’t I take out $20?', text: ['I earned $20 but the button is grey. Is this a scam?'], since: hours(2), draft: 'Hi Idris. It’s real, and the $20 is yours. The first time you take money out, you need $100. After that you can take out smaller amounts. You’ve got $80 to go.', short: 'It’s yours. The first withdrawal needs $100, then smaller ones are fine. $80 to go.', note: 'The $100 rule is shown on the first screen and before the first ad.' },
      { id: 'maya', from: 'Maya at Strido', who: 'Business, since August', title: 'Can I see who said that?', text: ['Someone left brilliant feedback about our shoe. Can you put me in touch with them?'], since: hours(1), draft: 'Hi Maya. I’m glad it’s useful. We can’t tell you who said it, because we promise people that brands never see their names. You could run a paid interview and ask people like them to take part.', short: 'We can’t share who said it, but you could run a paid interview.', note: 'Brands never see names. Don’t make an exception here.' },
      { id: 'sofia', from: 'Sofia', who: 'Gold, joined in February', title: 'Reading with a screen reader', text: ['The star rating doesn’t say how many stars I picked.'], since: ago(50), draft: 'Hi Sofia. Thanks for telling us. That’s our mistake, and I’ve passed it to the team today. Until it’s fixed, you can say “four stars” out loud and it’ll count.', short: 'That’s our mistake. Until it’s fixed, just say “four stars” out loud.', note: 'I’ve marked this as something broken in the app.' },
      { id: 'ben', from: 'Ben', who: 'Bronze, joined in July', title: 'I’ve got a new phone', text: ['Lost my old phone, and I can’t remember my password. How do I get in?'], since: ago(35), draft: 'Hi Ben. Sorry about your phone. Choose “Forgot your password?” when you sign in and we’ll email you a link to set a new one. That signs out your old phone too.', short: 'Choose “Forgot your password?” when you sign in. The link we email you signs out your old phone too.', note: 'Never ask for a password. Only Ben can set a new one.' },
      { id: 'noor', from: 'Noor', who: 'Silver, joined in June', title: 'Delete everything please', text: ['I’d like to close my account and delete my information.'], since: ago(10), draft: 'Hi Noor. You can do that in Your information, then Close my account. We’ll send you your $14.20 first, and you’ve got 30 days to change your mind.', short: 'Go to Your information, then Close my account. We’ll send your $14.20 first.', note: 'Noor has $14.20 in the wallet.' },
    ],
    ads: [
      {
        id: 'winter',
        campaign: 'winter-colors',
        name: 'Winter colors',
        business: 'Strido',
        what: 'New idea test, a picture, $2,000',
        since: hours(19),
        pay: 300,
        art: 'shoe',
        captions: ['Three new colors for winter', 'Pine, frost and ember', 'Which one would you wear?'],
        claims: [
          { name: '“Three new colors”', text: 'You can see all three in the picture', ok: true },
          { name: '“Same soft sole”', text: 'It’s the sole they already sell', ok: true },
          { name: 'It’s right for this group', text: 'Adults into running and the outdoors', ok: true },
        ],
        questions: [{ text: 'Which color would you wear?', answer: 'An opinion. Any answer gets paid.' }, { text: 'What’s missing for you?', answer: 'In their own words. A bad review pays the same.' }],
      },
      {
        id: 'glow',
        name: 'Glow in a night',
        business: 'Velvet Skin',
        what: 'Video ad, 30 seconds, $5,000',
        since: hours(11),
        pay: 300,
        art: 'bottle',
        captions: ['Wake up ten years younger', 'Doctors love it', 'Glow in a night'],
        claims: [
          { name: '“Ten years younger”', text: 'No proof, and nobody could prove it', ok: false },
          { name: '“Doctors love it”', text: 'They didn’t say which doctors', ok: false },
          { name: 'Before and after pictures', text: 'One has been retouched', ok: false },
        ],
        questions: [{ text: 'How many years younger will you look?', answer: 'Right answer: ten. This teaches people something untrue.' }],
      },
      {
        id: 'spin',
        name: 'Spin and win',
        business: 'Lucky 7s',
        what: 'Interactive ad, 10 seconds, $10,000',
        since: hours(4),
        pay: 100,
        art: 'gem',
        captions: ['Every spin could pay', 'Win big tonight', 'Free coins to start'],
        claims: [
          { name: 'It’s for a casino', text: 'We don’t take gambling ads', ok: false },
          { name: '“Free coins”', text: 'Only after you deposit $50', ok: false },
        ],
        questions: [{ text: 'How much are the free coins worth?', answer: 'Right answer: $50' }],
      },
    ],
    live: [
      { id: 'volta-mini', name: 'Volta Mini', business: 'Volta', art: 'car', watched: 4120 },
      { id: 'light-as-air', name: 'Light as air', business: 'Strido', art: 'shoe', watched: 1430 },
      { id: 'cold-brew', name: 'Cold brew, no fuss', business: 'Nubo', art: 'can', watched: 2260, complaint: '2 people said the sound was too loud' },
      { id: 'quiet', name: 'Quiet on the train', business: 'Hushtone', art: 'phones', watched: 980 },
      { id: 'which-box', name: 'Which box?', business: 'Strido', art: 'gem', watched: 369 },
      { id: 'one-phone', name: 'One phone, one price', business: 'Orsa', art: 'device', watched: 640, complaint: '31 people said the price was wrong', stopped: true },
    ],
    asked: [
      { id: 'plan', text: 'What does the plan cost after a year?', ad: 'One phone, one price', right: 18, paused: true },
      { id: 'battery', text: 'How long does the battery last?', ad: 'Quiet on the train', right: 41 },
      { id: 'made', text: 'What’s the shoe made from?', ad: 'Light as air', right: 75 },
      { id: 'range', text: 'What driving range did you hear?', ad: 'Volta Mini', right: 82 },
      { id: 'pack', text: 'How many cans in a pack?', ad: 'Cold brew, no fuss', right: 88 },
    ],
    opening,
    entries,
    nameless: { amount: 250_000, at: ago(75), note: 'shoes' },
    payouts: [
      { id: 'p-leo', person: 'Leo', amount: 11_250, to: 'Bank ending 4821', at: hours(2), stage: 'waiting', state: 'ready', note: 'First time. ID and bank both match.' },
      { id: 'p-hana', person: 'Hana', amount: 50_000, to: 'Bank ending 3307', at: hours(1), stage: 'waiting', state: 'ready', note: 'Used this account four times' },
      { id: 'p-chloe', person: 'Chloe', amount: 20_000, to: 'Card ending 8120', at: hours(1), stage: 'waiting', state: 'ready', note: 'Used this card before' },
      { id: 'p-marisol', person: 'Marisol', amount: 10_400, to: 'Bank ending 6645', at: hours(4), stage: 'waiting', state: 'id', note: 'First time. Needs an ID check.' },
      { id: 'p-alex', person: 'Alex', amount: 10_000, to: 'Bank ending 0172', at: hours(3), stage: 'waiting', state: 'id', note: 'First time. Needs an ID check.' },
      { id: 'p-lena', person: 'Lena', amount: 12_100, to: 'Bank ending 9034', at: hours(2), stage: 'waiting', state: 'id', note: 'First time. Needs an ID check.' },
      { id: 'p-joel', person: 'Joel', amount: 10_000, to: 'Card ending 6176', at: hours(1), stage: 'waiting', state: 'id', note: 'First time. Needs an ID check.' },
      { id: 'p-owen', person: 'Owen', amount: 3500, to: 'Card ending 5518', at: ago(36), stage: 'moving', state: 'ready', note: '' },
      { id: 'p-aiko', person: 'Aiko', amount: 6000, to: 'Bank ending 2290', at: days(1), stage: 'moving', state: 'ready', note: '' },
      { id: 'p-omar', person: 'Omar', amount: 14_500, to: 'Bank ending 7761', at: ago(61), stage: 'arrived', state: 'ready', note: '' },
      { id: 'p-lucia', person: 'Lucia', amount: 10_000, to: 'Bank ending 4034', at: ago(85), stage: 'arrived', state: 'ready', note: '' },
      { id: 'p-grace', person: 'Grace', amount: 6000, to: 'Bank ending 118', at: hours(3), stage: 'back', state: 'ready', note: 'The account number’s a digit short. Grace has the $60 again.' },
    ],
    cases: [
      {
        id: 'phone',
        tab: 'One phone',
        title: ['Nine accounts,', 'one phone'],
        hub: 'Same phone',
        art: 'device',
        since: ago(40),
        accounts: ['Rex', 'Max', 'Dex', 'Jex', 'Lex', 'Tex', 'Kex', 'Bex', 'Ana'],
        money: 74_200,
        saw: ['All nine opened on the same phone in two days.', 'Eight of them share one bank account.', 'Eight gave the same answers in the same order.'],
        ignored: ['How fast they answered.', 'Using a screen reader.', 'Sharing the internet at home.'],
        out: [],
      },
      {
        id: 'circle',
        tab: 'Inviting themselves',
        title: ['A circle of', 'friends'],
        hub: 'Friend bonus',
        art: 'mega',
        since: hours(2),
        accounts: ['Kit', 'Kit 2', 'Kit 3', 'Kit 4', 'Kit 5'],
        money: 1600,
        saw: ['Each one invited the next.', 'All stopped after the first ad, once the bonus landed.', 'Five email addresses that only differ by a number.'],
        ignored: ['Inviting a lot of people. That’s fine.', 'Living at the same address.'],
        out: [],
      },
      {
        id: 'copied',
        tab: 'Copied answers',
        title: ['Word for word', 'the same'],
        hub: 'Same answer',
        art: 'lens',
        since: hours(3),
        accounts: ['Ola', 'Mia', 'Jun', 'Pat'],
        money: 1100,
        saw: ['Four people wrote the same 41 words.', 'The words also appear on a public website.'],
        ignored: ['Writing in simple English.', 'Using a translator.', 'Short answers.'],
        out: [],
      },
    ],
    disputes: [
      {
        id: 'owen',
        person: 'Owen',
        rank: 'Bronze',
        business: 'Orsa',
        ad: 'One phone, one price',
        most: 400,
        since: hours(26),
        theirs: 'I wrote a proper answer and got nothing for it.',
        ours: 'It didn’t tell us anything useful.',
        suggestion: 'Owen wrote more than we asked for. Being useful wasn’t one of the rules, so the $4 stands. We should have had a person read it.',
        payer: 'us',
        saved: [
          { when: '5 days ago, 6:02 pm', what: 'The deal was fixed', detail: '“Say more, $4. At least 20 words, about the phone.”' },
          { when: '6:09 pm', what: 'Owen wrote 34 words', detail: '“The screen is nice but I’d worry about dropping it, and I couldn’t find out how long the battery lasts…”' },
          { when: '6:09 pm', what: 'The AI said no', detail: 'It was only 48% sure. Under 80% should go to a person, and this one didn’t.' },
          { when: 'Yesterday', what: 'Owen asked us to look', detail: 'Inside the 30 days people have' },
        ],
      },
      {
        id: 'kwame',
        person: 'Kwame',
        rank: 'Silver',
        business: 'Hushtone',
        ad: 'Quiet on the train',
        most: 150,
        since: hours(5),
        theirs: 'I said thirty hours. That’s what the ad said.',
        ours: 'The answer we gave you was “30 hours”.',
        suggestion: '“Thirty” and “30” are the same answer. Kwame gets the $1.50.',
        payer: 'business',
        saved: [
          { when: '3 days ago, 8:40 am', what: 'The deal was fixed', detail: '“One right answer, $1.50.”' },
          { when: '8:41 am', what: 'Kwame said it out loud', detail: '“Thirty hours.” We still have the words, not the voice.' },
          { when: '8:41 am', what: 'The AI said no', detail: 'It was looking for the number 30' },
          { when: 'Today', what: 'Kwame asked us to look', detail: 'Four other people said it the same way' },
        ],
      },
    ],
    rules: firstRules,
    proposals: [],
    off: {},
    ai: { off: {}, sure: {}, cap: 1_000_000, spent: 684_000 },
    // Both come from what really happens, even in a sample.
    answers: [],
    aiUse: { company: null, jobs: {}, took: null, sures: {} },
  };
}
