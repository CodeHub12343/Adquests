'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import styled from 'styled-components';
import { BottomPanel } from '@/components/BottomPanel';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Title } from '@/components/Title';
import { EmailField, Hint, PasswordField, Swap } from '@/features/account/LineFields';
import { contactProblem } from '@/features/account/contact';
import { passwordProblem, passwordTip } from '@/features/account/password';
import { join, signIn } from '@/features/account/signIn';
import { Robot } from '@/features/robot/Robot';
import { fit, motion } from '@/theme';
import { SignUpStep } from './SignUpStep';
import { clearDraft, joinedAs, useDraft } from './useDraft';

const Heading = styled(Title)`
  margin: ${fit(4, 28)} 2px 0;

  b { display: block; }
`;

const Dock = styled.div`
  position: relative;
  margin-top: auto;
  padding-top: ${fit(92, 144)};
`;

/** Stands on the edge of the panel. */
const Standing = styled(Robot)`
  position: absolute;
  right: 0;
  top: calc(${fit(92, 144)} - ${fit(118, 178)} * 0.93);
`;

const Panel = styled(BottomPanel)`
  min-height: ${fit(400, 472)};
  animation: ${motion.panelUp} 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
`;


const words = {
  new: { first: 'Let’s make', second: 'your account', ask: 'Been here before?', swap: 'Sign in', other: '/login', go: 'Create my account' },
  back: { first: 'Good to', second: 'see you again', ask: 'New here?', swap: 'Make an account', other: '/register', go: 'Sign in' },
} as const;

/** Creating an account and signing in are the same screen: an email and a password. */
export function ContactScreen({ mode }: { mode: 'new' | 'back' }) {
  const router = useRouter();
  const isNew = mode === 'new';
  const [email, setEmail] = useState(useDraft().email);
  const [password, setPassword] = useState('');
  const [checked, setChecked] = useState(false);
  const [trouble, setTrouble] = useState('');
  const [busy, setBusy] = useState(false);

  const badEmail = contactProblem({ kind: 'email', value: email });
  const badPassword = isNew ? passwordProblem(password, email) : password ? null : 'Type your password.';
  const problem = badEmail ?? badPassword;
  const wrong = trouble || (checked && problem) || '';
  const text = words[mode];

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
    const got = await (isNew ? join : signIn)(email, password);
    if (!got.ok) {
      setBusy(false);
      return setTrouble(got.message);
    }
    const { person, business } = got.data;
    if (person || (business && !isNew)) {
      clearDraft();
      // A full page load, so nothing from before signing in is left behind.
      return window.location.assign(person ? '/app/dashboard' : '/business/dashboard');
    }
    joinedAs(email.trim().toLowerCase());
    router.push('/register/about');
  };

  const content = (
    <>
      <Heading>
        {text.first} <b>{text.second}</b>
      </Heading>
      <Dock>
        <Standing mood={wrong ? 'sad' : problem ? 'idle' : 'happy'} width={178} preload style={{ width: fit(118, 178) }} />
        <Panel as="form" noValidate onSubmit={send}>
          <EmailField label="Your email" value={email} state={state(badEmail, email !== '')} aria-describedby="contact-hint" onChange={change(setEmail)} />
          <PasswordField
            label={isNew ? 'Pick a password' : 'Your password'}
            fresh={isNew}
            value={password}
            state={state(badPassword, password !== '')}
            aria-describedby="contact-hint"
            onChange={change(setPassword)}
          />
          <Hint id="contact-hint" $bad={wrong !== ''} aria-live="polite">
            {wrong || (isNew ? passwordTip : '')}
          </Hint>
          <Button type="submit">{busy ? 'One moment…' : text.go}</Button>
          {!isNew && (
            <Swap href="/forgot?from=app">
              <b>Forgot your password?</b>
            </Swap>
          )}
          <Swap href={text.other}>
            {text.ask} <b>{text.swap}</b>
          </Swap>
        </Panel>
      </Dock>
    </>
  );

  return isNew ? (
    <SignUpStep step="/register" bottom={0}>
      {content}
    </SignUpStep>
  ) : (
    <Frame back="/welcome" bottom={0}>
      {content}
    </Frame>
  );
}
