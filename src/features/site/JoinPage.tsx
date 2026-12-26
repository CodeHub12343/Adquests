'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import styled from 'styled-components';
import { Button } from '@/components/Button';
import { contactProblem } from '@/features/account/contact';
import { EmailField, Hint, LineField, PasswordField, Swap } from '@/features/account/LineFields';
import { passwordProblem, passwordTip } from '@/features/account/password';
import { join, signIn, type SignedIn } from '@/features/account/signIn';
import { clearDraft, joinedAs } from '@/features/signup/useDraft';
import { api } from '@/lib/api';
import { color, fit, rem } from '@/theme';
import { Column, EntryPage } from './entry';
import { Toggle } from './parts';
import { WhereNext, type Way } from './WhereNext';

/** Fills the panel, half each. */
const Sides = styled(Toggle)`
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-bottom: ${fit(14, 22)};
  padding: 4px;

  button { padding: 0 6px; font-size: ${rem(16)}; }
`;

const Fine = styled.p`
  color: ${color.textSoft};
  font-size: ${rem(15)};
  text-align: center;

  a {
    display: inline-block;
    padding: 6px 0;
    color: ${color.white};
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 4px;
  }
`;

const who = [
  { id: 'earner', name: 'I want to earn' },
  { id: 'business', name: 'I’m a business' },
] as const;

type Props = {
  mode: 'join' | 'back';
  /** Which side of "What brings you here" is chosen first. */
  start?: (typeof who)[number]['id'];
};

/** The website's way in. People who earn carry on in the app's own sign-up, from their name and birthday. */
export function JoinPage({ mode, start = 'earner' }: Props) {
  const joining = mode === 'join';
  const [side, setSide] = useState(start);
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  /** They've pressed the button, so say what's missing. */
  const [checked, setChecked] = useState(false);
  /** What the server said. */
  const [trouble, setTrouble] = useState('');
  const [busy, setBusy] = useState(false);
  /** What this account already opens, once they're in. */
  const [has, setHas] = useState<SignedIn | null>(null);
  /** They've just started a business here, rather than coming back to one or joining a team. */
  const [started, setStarted] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const business = joining && side === 'business';
  const done = has !== null;

  // Moves someone using a keyboard or screen reader on with the page.
  useEffect(() => {
    if (done) heading.current?.focus({ preventScroll: true });
  }, [done]);

  /** Says what went wrong, or null. */
  const startBusiness = async (found: SignedIn): Promise<string | null> => {
    const made = await api('POST', '/api/advertisers/me', { company: company.trim() });
    if (!made.ok) return made.message;
    setHas({ ...found, business: true, invites: [], confirmFirst: false });
    setStarted(true);
    return null;
  };

  const badCompany = business && !company.trim() ? 'What’s your company called?' : null;
  const badEmail = contactProblem({ kind: 'email', value: email });
  const badPassword = joining ? passwordProblem(password, email) : password ? null : 'Type your password.';
  const problem = badCompany ?? badEmail ?? badPassword;
  const wrong = trouble || (checked && problem) || '';
  const state = (bad: string | null, filled: boolean) => (trouble || (checked && bad) ? 'wrong' : filled && !bad ? 'good' : undefined);
  const change = (set: (v: string) => void) => (value: string) => {
    set(value);
    setChecked(false);
    setTrouble('');
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (problem) return setChecked(true);
    if (busy) return;
    setBusy(true);
    const got = await (joining ? join : signIn)(email, password);
    if (!got.ok) setTrouble(got.message);
    else {
      const found = got.data;
      if (found.person) clearDraft();
      else joinedAs(email.trim().toLowerCase());
      setHas(found);
      // Someone who's been invited chooses first, so they don't start a second business by accident.
      if (business && !found.business && !found.invites.length && !found.confirmFirst) await startBusiness(found);
    }
    setBusy(false);
  };

  const title = done ? (joining ? (['You’re', 'in!'] as const) : (['Good to', 'see you'] as const)) : joining ? (['Let’s make', 'your account'] as const) : (['Good to', 'see you again'] as const);

  const toBusiness = { href: '/business/dashboard', label: 'Go to my campaigns' };
  const toAds = { href: '/app/dashboard', label: 'Go to my ads' };
  const signUp = { href: '/register/about', label: 'Carry on' };
  /** Where to go from here. More than one when the same email earns and runs ads. */
  const next = (now: SignedIn): { text: string; ways: Way[] } =>
    business
      ? now.business
        ? !started
          ? { text: 'You’re in a business already, so you’re signed in.', ways: [toBusiness] }
          : { text: 'Next we’ll check your business, then you can build your first campaign.', ways: [{ href: '/business/start', label: 'Carry on' }] }
        : { text: 'Next we’ll set up your business.', ways: [] }
      : now.person || (now.business && !joining)
        ? { text: joining ? 'You already have an account, so you’re signed in.' : 'Everything’s where you left it.', ways: [...(now.business ? [toBusiness] : []), ...(now.person ? [toAds] : [])] }
        : { text: joining ? 'Next: your birthday, your country and what you like. It only takes a few minutes.' : 'You haven’t finished signing up yet. It only takes a few minutes.', ways: [signUp] };

  return (
    <EntryPage heading={heading} title={title} mood={wrong ? 'sad' : done || !problem ? 'happy' : 'idle'}>
      {has ? (
        <WhereNext has={has} onChange={setHas} {...next(has)} setUp={business && !has.business ? { label: `Set up ${company.trim()}`, go: () => startBusiness(has) } : undefined} />
      ) : (
        <Column as="form" noValidate onSubmit={send}>
          {joining && (
            <Sides role="group" aria-label="What brings you here" $height={40}>
              {who.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  aria-pressed={w.id === side}
                  onClick={() => {
                    setSide(w.id);
                    setChecked(false);
                    setTrouble('');
                  }}
                >
                  {w.name}
                </button>
              ))}
            </Sides>
          )}
          {business && (
            <LineField
              label="Company name"
              name="organization"
              maxLength={80}
              autoComplete="organization"
              value={company}
              state={state(badCompany, company !== '')}
              aria-describedby="join-hint"
              onChange={change(setCompany)}
            />
          )}
          <EmailField label={business ? 'Work email' : 'Your email'} value={email} state={state(badEmail, email !== '')} aria-describedby="join-hint" onChange={change(setEmail)} />
          <PasswordField
            label={joining ? 'Pick a password' : 'Your password'}
            fresh={joining}
            value={password}
            state={state(badPassword, password !== '')}
            aria-describedby="join-hint"
            onChange={change(setPassword)}
          />
          <Hint id="join-hint" $bad={wrong !== ''} aria-live="polite">
            {wrong || (joining ? passwordTip : '')}
          </Hint>
          <Button type="submit">{busy ? 'One moment…' : joining ? 'Create my account' : 'Sign in'}</Button>
          {!joining && (
            <Swap href="/forgot">
              <b>Forgot your password?</b>
            </Swap>
          )}
          <Swap href={joining ? '/sign-in' : '/join'}>
            {joining ? 'Been here before?' : 'New here?'} <b>{joining ? 'Sign in' : 'Make an account'}</b>
          </Swap>
          {joining && (
            <Fine>
              18 and over. By joining you agree to <Link href="/rules">the rules</Link>.
            </Fine>
          )}
        </Column>
      )}
    </EntryPage>
  );
}
