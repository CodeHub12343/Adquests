import { isInterestId } from '@/data/interests';
import type { Profile } from '@/features/account/profile';
import { openPerson, picked } from '@/features/account/useMember';
import { api } from '@/lib/api';
import { isObject } from '@/lib/isObject';
import { savedState } from '@/lib/savedState';
import { emptyDraft, type Draft } from './rules';

/** A half-finished sign-up. It holds a birthday, so it's forgotten when the tab closes. */
const draft = savedState<Draft>({
  key: 'paymenow.sign-up.v2',
  area: 'session',
  initial: emptyDraft,
  parse: (saved) =>
    isObject(saved) && typeof saved.name === 'string' && typeof saved.country === 'string' && Array.isArray(saved.interests)
      ? ({ ...emptyDraft, ...saved, interests: saved.interests.filter(isInterestId) } as Draft)
      : null,
});

export const useDraft = draft.use;

export const editDraft = (change: Partial<Draft>) => draft.update((d) => ({ ...d, ...change }));

/** Coming back with the same email keeps the answers. A different one may be someone else, so they start clean. */
export const joinedAs = (email: string) => draft.update((d) => ({ ...(d.email === email ? d : emptyDraft), email, joined: true }));

export const clearDraft = () => draft.update(() => emptyDraft);

/** Makes the account, or says why not. The draft is cleared by the next screen, so this one doesn't fall apart while it's leaving. */
export async function finishSignUp(): Promise<string | null> {
  const { name, birthday, country, region, interests, learn, messages } = draft.get();
  const made = await api<Profile>('POST', '/api/users/me', { name: name.trim(), birthday, country, region, interests: picked(interests), learn, messages, agreed: true });
  // Signed out since they started. They type their password again, and everything else is still here.
  if (!made.ok && made.status === 401) editDraft({ joined: false });
  if (!made.ok) return made.message;
  openPerson(made.data);
  return null;
}
