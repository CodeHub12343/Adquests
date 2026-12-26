'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '@/components/Button';
import { Redirect } from '@/components/Redirect';
import { WhenReady } from '@/components/WhenReady';
import { contactProblem } from '@/features/account/contact';
import { EmailField, Hint, PasswordField, Swap } from '@/features/account/LineFields';
import { passwordProblem, passwordTip } from '@/features/account/password';
import { askForPassword, changePassword, confirmEmail, keyInLink, resetPassword, testLink, type SignedIn } from '@/features/account/signIn';
import { clearDraft } from '@/features/signup/useDraft';
import { Column, EntryPage, Says } from './entry';
import { WhereNext, type Way } from './WhereNext';

const waysFor = (has: SignedIn): Way[] => {
  const ways = [...(has.business ? [{ href: '/business/dashboard', label: 'Go to my campaigns' }] : []), ...(has.person ? [{ href: '/app/dashboard', label: 'Go to my ads' }] : [])];
  return ways.length ? ways : [{ href: '/register/about', label: 'Carry on' }];
};

const stateOf = (wrong: boolean, good: boolean) => (wrong ? 'wrong' : good ? 'good' : undefined);

/** One thing sent at a time, and one problem shown at a time. */
function useSending() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const send = (work: () => Promise<string | null>) => async (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem((await work()) ?? '');
    setBusy(false);
  };
  return { busy, problem, setProblem, send };
}

export function ForgotPage() {
  const app = useSearchParams().get('from') === 'app';
  const { busy, problem, setProblem, send } = useSending();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<{ shown?: string } | null>(null);

  const ask = send(async () => {
    const wrong = contactProblem({ kind: 'email', value: email });
    if (wrong) return wrong;
    const asked = await askForPassword(email);
    if (!asked.ok) return asked.message;
    setSent(asked.data);
    return null;
  });

  const signInLink = (
    <Swap href={app ? '/login' : '/sign-in'}>
      Remembered it? <b>Sign in</b>
    </Swap>
  );

  return (
    <EntryPage title={sent ? ['Check your', 'email'] : ['Forgot your', 'password?']} mood={sent ? 'thumbsUp' : problem ? 'sad' : 'idle'}>
      {sent ? (
        <Column>
          <Says>{sent.shown ? testLink : `If ${email.trim()} has an account, a link is on its way. It works for 30 minutes.`}</Says>
          {sent.shown && <Button onClick={() => window.location.assign(sent.shown!)}>Open the link</Button>}
          {signInLink}
        </Column>
      ) : (
        <Column as="form" noValidate onSubmit={ask}>
          <Says>We’ll email you a link to set a new one.</Says>
          <EmailField
            label="Your email"
            value={email}
            state={stateOf(problem !== '', !contactProblem({ kind: 'email', value: email }))}
            aria-describedby="forgot-problem"
            onChange={(v) => {
              setEmail(v);
              setProblem('');
            }}
          />
          <Hint id="forgot-problem" $bad={problem !== ''} aria-live="polite">
            {problem}
          </Hint>
          <Button type="submit">
            {busy ? 'One moment…' : 'Send me a link'}
          </Button>
          {signInLink}
        </Column>
      )}
    </EntryPage>
  );
}

function Reset() {
  const { busy, problem, setProblem, send } = useSending();
  const [key] = useState(keyInLink);
  const [password, setPassword] = useState('');
  const [has, setHas] = useState<SignedIn | null>(null);
  const [dead, setDead] = useState(!key);

  const save = send(async () => {
    const weak = passwordProblem(password);
    if (weak) return weak;
    const got = await resetPassword(key, password);
    if (!got.ok) {
      if (got.code === 'dead') setDead(true);
      return got.message;
    }
    clearDraft();
    // It's used up now, but it still has no reason to stay in the address.
    window.history.replaceState(null, '', '/reset');
    setHas(got.data);
    return null;
  });

  if (has)
    return (
      <EntryPage title={['You’re', 'back in']} mood="happy">
        <WhereNext has={has} onChange={setHas} text="Your new password is saved, and you’re signed out everywhere else." ways={waysFor(has)} />
      </EntryPage>
    );
  if (dead)
    return (
      <EntryPage title={['That link’s', 'too old']} mood="sad">
        <Column>
          <Says>Links work once, for 30 minutes.</Says>
          <ButtonLink href="/forgot">Get a new link</ButtonLink>
        </Column>
      </EntryPage>
    );
  return (
    <EntryPage title={['Set a new', 'password']} mood={problem ? 'sad' : 'idle'}>
      <Column as="form" noValidate onSubmit={save}>
        <PasswordField
          label="New password"
          fresh
          value={password}
          state={stateOf(problem !== '', !passwordProblem(password))}
          aria-describedby="reset-problem"
          onChange={(v) => {
            setPassword(v);
            setProblem('');
          }}
        />
        <Hint id="reset-problem" $bad={problem !== ''} aria-live="polite">
          {problem || passwordTip}
        </Hint>
        <Button type="submit">
          {busy ? 'One moment…' : 'Save and sign in'}
        </Button>
      </Column>
    </EntryPage>
  );
}

/** The key in the address is only known in the browser. */
export const ResetPage = () => (
  <WhenReady>
    <Reset />
  </WhenReady>
);

function Confirm() {
  const { busy, problem, send } = useSending();
  const [key] = useState(keyInLink);
  const [has, setHas] = useState<SignedIn | null>(null);
  if (!key && !has) return <Redirect to="/sign-in" />;

  const yes = send(async () => {
    const got = await confirmEmail(key);
    if (!got.ok) return got.status === 401 ? 'Sign in first, in this browser. Then open the link again.' : got.message;
    window.history.replaceState(null, '', '/confirm');
    setHas(got.data);
    return null;
  });

  return has ? (
    <EntryPage title={['Email', 'confirmed']} mood="happy">
      <WhereNext has={has} onChange={setHas} text="Thanks, that’s all we needed." ways={waysFor(has)} />
    </EntryPage>
  ) : (
    <EntryPage title={['Is this', 'your email?']} mood={problem ? 'sad' : 'idle'}>
      <Column>
        <Says>Say yes and we’ll know it works.</Says>
        <Button onClick={() => void yes()}>{busy ? 'One moment…' : 'Yes, it’s mine'}</Button>
        <Hint role="alert" $bad>
          {problem}
        </Hint>
      </Column>
    </EntryPage>
  );
}

export const ConfirmPage = () => (
  <WhenReady>
    <Confirm />
  </WhenReady>
);

export function ChangePage() {
  const router = useRouter();
  const { busy, problem, setProblem, send } = useSending();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [done, setDone] = useState(false);

  const save = send(async () => {
    if (!current) return 'Type the password you use now.';
    const weak = passwordProblem(next);
    if (weak) return weak;
    const got = await changePassword(current, next);
    if (got.ok) return setDone(true), null;
    if (got.status === 401) window.location.assign('/sign-in');
    return got.message;
  });

  /** Which of the two a problem is about. */
  const nextBad = current !== '' && passwordProblem(next) !== null;

  const typing = (set: (v: string) => void) => (v: string) => {
    set(v);
    setProblem('');
  };

  return (
    <EntryPage title={done ? ['Password', 'changed'] : ['Change your', 'password']} mood={done ? 'thumbsUp' : problem ? 'sad' : 'idle'}>
      {done ? (
        <Column>
          <Says>You’re still signed in here, and signed out everywhere else.</Says>
          <Button onClick={() => router.back()}>Done</Button>
        </Column>
      ) : (
        <Column as="form" noValidate onSubmit={save}>
          <PasswordField label="The one you use now" value={current} state={stateOf(problem !== '' && !nextBad, false)} aria-describedby="change-problem" onChange={typing(setCurrent)} />
          <PasswordField label="New password" fresh value={next} state={stateOf(problem !== '' && nextBad, !passwordProblem(next))} aria-describedby="change-problem" onChange={typing(setNext)} />
          <Hint id="change-problem" $bad={problem !== ''} aria-live="polite">
            {problem || passwordTip}
          </Hint>
          <Button type="submit">
            {busy ? 'One moment…' : 'Change it'}
          </Button>
        </Column>
      )}
    </EntryPage>
  );
}
