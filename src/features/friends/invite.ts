import { brand } from '@/lib/brand';
/** SAMPLE: the server hands out the real, unique code. */
export const inviteCode = (name: string) => `${name.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '').slice(0, 12) || 'friend'}7`;

export type Outcome = 'copied' | 'shared' | 'closed' | 'failed';

export async function copy(text: string): Promise<Outcome> {
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** Opens the phone's own share menu. Browsers without one copy the link instead. */
export async function share(link: string): Promise<Outcome> {
  const url = `https://${link}`;
  if (!navigator.share) return copy(url);
  try {
    await navigator.share({ title: brand, text: 'Watch an ad, answer a question, get paid.', url });
    return 'shared';
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? 'closed' : copy(url);
  }
}
