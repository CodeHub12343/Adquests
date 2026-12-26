import { contactProblem } from '@/features/account/contact';

/** Who's writing decides what we ask them for. */
export const writers = [
  { id: 'earner', name: 'I earn here', tip: 'If it’s about a payment, the receipt number helps. It’s at the bottom of the receipt.', ask: 'What’s happened?' },
  { id: 'business', name: 'I want to advertise', tip: 'Tell us what you sell and who you’d like to reach.', ask: 'What are you promoting?' },
  { id: 'press', name: 'Press', tip: 'Tell us who you write for and when you need it.', ask: 'What would you like to know?' },
  { id: 'other', name: 'Something else', tip: 'Go ahead, we’re listening.', ask: 'What’s on your mind?' },
] as const;

export type WriterId = (typeof writers)[number]['id'];

/** The first thing that needs fixing, or null when the letter can go. */
export function letterProblem({ email, message }: { email: string; message: string }): { field: 'email' | 'message'; text: string } | null {
  if (contactProblem({ kind: 'email', value: email })) return { field: 'email', text: 'That email doesn’t look right. Check it?' };
  if (message.trim().length < 3) return { field: 'message', text: 'Write us a line or two first.' };
  return null;
}
