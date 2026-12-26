import { shortMoney } from '@/lib/money';
import { inWords, capital, plural } from '@/lib/words';
import type { Admin, QueueId } from './types';
import { longestFirst } from './useAdmin';

export type Queue = { id: QueueId; name: string; count: number; href: string; go: string; text: string; first?: { name: string; since: string } };

const count = (n: number) => capital(inWords(n));
const are = (n: number, one: string, many: string) => `${count(n)} ${n === 1 ? one : many}`;

/** Everything waiting for a person, most urgent kind first. */
export function queuesOf(a: Admin): Queue[] {
  const ads = longestFirst(a.ads.filter((x) => !x.verdict));
  const messages = longestFirst(a.messages.filter((m) => !m.reply && !m.given));
  const answers = longestFirst(a.answers);
  const applicants = longestFirst(a.applicants.filter((b) => !b.verdict));
  const payouts = longestFirst(a.payouts.filter((p) => p.stage === 'waiting' && p.state !== 'held').map((p) => ({ ...p, since: p.at })));
  const ids = longestFirst(a.ids.filter((x) => !x.verdict));
  const disputes = longestFirst(a.disputes.filter((d) => !d.result));
  const cases = longestFirst(a.cases.filter((c) => !c.verdict));
  const needId = payouts.filter((p) => p.state === 'id').length;
  const ready = payouts.find((p) => p.state === 'ready') ?? payouts[0];
  const biggest = [...cases].sort((x, y) => y.accounts.length - x.accounts.length)[0];

  return [
    { id: 'payouts', name: 'Payouts', count: payouts.length, href: '/admin/withdrawals', go: 'Open payouts', text: `${are(payouts.length, 'person is waiting for their money', 'people are waiting for their money')}.${needId ? ` ${are(needId, 'needs an ID check', 'need an ID check')} first.` : ''}`, first: ready && { name: `${ready.person}, ${shortMoney(ready.amount)}. ${ready.to}`, since: ready.since } },
    { id: 'ads', name: 'Ads', count: ads.length, href: '/admin/campaign-approvals', go: 'Check ads', text: 'We promised businesses an answer within a day.', first: ads[0] && { name: `“${ads[0].name}” from ${ads[0].business}`, since: ads[0].since } },
    { id: 'answers', name: 'Answers', count: answers.length, href: '/admin/answers', go: 'Read answers', text: 'Written answers the AI wasn’t sure about. The money’s set aside until you decide.', first: answers[0] && { name: `${answers[0].person} on “${answers[0].ad}”, ${shortMoney(answers[0].reward)}`, since: answers[0].since } },
    { id: 'messages', name: 'Messages', count: messages.length, href: '/admin/support', go: 'Read messages', text: 'There’s a drafted reply for each. You press send.', first: messages[0] && { name: `${messages[0].from}: “${messages[0].title}”`, since: messages[0].since } },
    { id: 'ids', name: 'ID checks', count: ids.length, href: '/admin/verifications', go: 'Look at IDs', text: `The computer wasn’t sure about ${ids.length === 1 ? 'this one' : `these ${inWords(ids.length)}`}, so it’s down to you.`, first: ids[0] && { name: `${ids[0].name}, first withdrawal`, since: ids[0].since } },
    { id: 'disputes', name: 'Disputes', count: disputes.length, href: '/admin/disputes', go: 'Hear both sides', text: `${are(disputes.length, 'person thinks', 'people think')} they should have been paid.`, first: disputes[0] && { name: `${disputes[0].person} and “${disputes[0].ad}”, over ${shortMoney(disputes[0].most)}`, since: disputes[0].since } },
    { id: 'businesses', name: 'Businesses', count: applicants.length, href: '/admin/advertisers', go: 'Check them', text: `${are(applicants.length, 'new company wants', 'new companies want')} to run ads.`, first: applicants[0] && { name: applicants[0].name, since: applicants[0].since } },
    { id: 'fraud', name: 'Fraud', count: cases.length, href: '/admin/risk', go: 'Take a look', text: biggest ? `${are(cases.length, 'case', 'cases')}. The biggest is ${plural(biggest.accounts.length, 'account')} that look like one person.` : '', first: biggest && { name: biggest.title.join(' '), since: biggest.since } },
  ];
}

