import { api } from '@/lib/api';

export type SignedIn = {
  person: boolean;
  business: boolean;
  invites: { id: string; business: string }[];
  /** A team has asked for this email, and they need to show it's theirs before we say more. */
  confirmFirst: boolean;
};

/** `shown` is only in a test copy, where no emails go out. */
type Asked = { shown?: string };

const auth = <T = unknown>(what: string, body: object = {}) => api<T>('POST', `/api/auth/${what}`, body);

export const join = (email: string, password: string) => auth<SignedIn>('join', { email, password });
export const signIn = (email: string, password: string) => auth<SignedIn>('sign-in', { email, password });
export const askForPassword = (email: string) => auth<Asked>('forgot', { email });
export const resetPassword = (key: string, password: string) => auth<SignedIn>('reset', { key, password });
export const changePassword = (current: string, password: string) => auth('password', { current, password });
export const askToConfirm = () => auth<Asked>('confirm-link');
export const confirmEmail = (key: string) => auth<SignedIn>('confirm', { key });

/** The secret part of a link we emailed. It's after the #, where servers and other websites never see it. */
export const keyInLink = () => window.location.hash.slice(1);

export const testLink = 'This is a test copy, so nothing is sent. The email would have this link in it.';
