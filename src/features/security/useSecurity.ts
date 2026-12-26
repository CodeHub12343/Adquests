import { useMemo } from 'react';
import { change, saveSecurity, useProfile } from '@/features/account/useMember';
import type { SecurityChoices } from '@/features/account/profile';

export type { Device } from '@/features/account/profile';

export function useSecurity() {
  const { security, others } = useProfile();
  return useMemo(() => ({ ...security, others }), [security, others]);
}

export const setSecurity = (now: SecurityChoices, part: Partial<SecurityChoices>) => saveSecurity({ faceCheck: now.faceCheck, tellMe: now.tellMe, ...part });

const path = '/api/users/me/devices';
export const signOutOf = (id: string) => void change(path, { id, answer: 'out' }, {});
export const signOutElsewhere = () => void change(path, { answer: 'all' }, { others: [] });
/** Theirs: remember it. Not theirs: sign it out and make sure money needs their face. */
export const answerFor = (id: string, mine: boolean) => void change(path, { id, answer: mine ? 'mine' : 'stranger' }, {});
