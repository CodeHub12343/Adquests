import type { ArtName } from '@/components/Art';
import type { Admin, JobId, SwitchId } from './types';

type Job = { id: JobId; name: string; does: string; without: string; /** How sure it has to be before it decides alone, out of 100. */ sure?: number; /** Why it isn't doing anything yet. */ later?: string; art: ArtName };

/** The nine jobs the AI does. None of them can move money. */
export const jobs: readonly Job[] = [
  { id: 'matching', name: 'Matching', does: 'Reads each ad once and works out who’d like it. It never sees who anyone is.', without: 'Ads are matched only by the topics businesses pick.', art: 'target' },
  { id: 'writing', name: 'Writing questions', does: 'Drafts questions from what the business tells us.', without: 'Businesses start from three simple questions.', art: 'mail' },
  { id: 'marking', name: 'Marking answers', does: 'Decides whether a written or spoken answer really answers the question. Bad reviews count the same as good ones.', without: 'Every written answer waits for a person.', sure: 80, art: 'stamp' },
  { id: 'talking', name: 'Talking', does: 'Works out what people mean in Ask AI, typed or spoken.', without: 'It only knows a fixed list of phrases, and the microphone’s hidden.', art: 'phones' },
  { id: 'interests', name: 'Interest DNA', does: 'Guesses a topic when someone gives an ad four or five stars, if they’ve let us learn. People can see and delete every one.', without: 'It only uses what people picked themselves.', art: 'gem' },
  { id: 'fraud', name: 'Spotting fraud', does: 'Points out accounts that look like one person. It can’t pause anyone, and it never counts how fast or how well someone writes.', without: 'Your team has to look for it.', art: 'shield' },
  { id: 'summing', name: 'Summing up', does: 'Turns thousands of answers into a short read for a business.', without: 'Businesses only see the numbers.', art: 'scales' },
  { id: 'checking', name: 'Checking ads', does: 'Looks for claims without proof, before a person decides.', without: 'People read every ad from the start.', art: 'lens' },
  { id: 'helping', name: 'Helping', does: 'Drafts replies to messages. A person presses send.', without: 'Your team writes every reply.', art: 'bell' },
];

export const sureFor = (set: Admin['ai']['sure'], id: JobId) => set[id] ?? jobs.find((j) => j.id === id)?.sure ?? 0;
export const sureOf = (a: Admin, id: JobId) => sureFor(a.ai.sure, id);

export const switches: readonly { id: SwitchId; name: string; on: string; off: string }[] = [
  { id: 'joining', name: 'New sign-ups', on: 'People can join', off: 'Nobody new can join. Everyone else carries on.' },
  { id: 'ads', name: 'Showing ads', on: 'Ads are running', off: 'No new ads start. Anyone halfway through can finish and gets paid.' },
  { id: 'payouts', name: 'Payouts', on: 'Money’s going out', off: 'Nothing leaves. Every balance stays safe and people are told why.' },
  { id: 'deposits', name: 'Taking money from businesses', on: 'Businesses can add money', off: 'Businesses can’t add money. Their campaigns run on what they have.' },
];
