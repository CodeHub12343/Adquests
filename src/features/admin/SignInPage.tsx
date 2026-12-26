'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import styled from 'styled-components';
import { WhenReady } from '@/components/WhenReady';
import { readContact } from '@/features/account/contact';
import { Act, Input, Label, Soft, Title, Wrap } from '@/features/portal/parts';
import { Page } from '@/features/portal/Portal';
import { Floating, PlanetBehind } from '@/features/site/parts';
import { narrow, type, wide } from '@/features/site/size';
import { api } from '@/lib/api';
import { color, rem } from '@/theme';
import { AdminLogo } from './AdminShell';
import { askForCode, testCode } from './codes';
import { look } from './parts';

const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 40px;
  align-items: center;
  max-width: 1340px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 40px ${wide(20, 4, 60)};

  h1 { margin-top: 44px; font-size: ${type(48, 7, 100)}; outline: none; }
  ${narrow} { grid-template-columns: minmax(0, 1fr); align-items: start; }
`;

const Picture = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 620px;

  ${narrow} { display: none; }
`;

const Code = styled(Input)`
  max-width: 340px;
  height: 78px;
  padding-left: 0.8em;
  font-size: ${rem(34)};
  font-weight: 700;
  letter-spacing: 0.42em;
`;

function Door({ sample }: { sample: boolean }) {
  /** Only in a test copy, where no messages go out. */
  const [shown, setShown] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const seen = useRef(sent);

  useEffect(() => {
    if (seen.current !== sent) heading.current?.focus({ preventScroll: true });
    seen.current = sent;
  }, [sent]);

  const next = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!sent) {
      if (readContact(email)?.kind !== 'email') return setProblem('That email doesn’t look right.');
      setBusy(true);
      const asked = await askForCode(email);
      setBusy(false);
      setProblem(asked.ok ? '' : asked.message);
      if (asked.ok) setShown(asked.data.shown);
      return setSent(asked.ok);
    }
    if (code.length < 6) return setProblem('Type all six numbers.');
    setBusy(true);
    const result = await api('POST', '/api/admin/check', { email, code });
    if (result.ok) return window.location.assign('/admin');
    setBusy(false);
    setProblem(result.message);
  };

  return (
    <main>
      <AdminLogo href="/" />
      <Title ref={heading} tabIndex={-1}>
        {sent ? 'Check your' : 'Staff'}
        <br />
        <b>{sent ? 'phone' : 'only'}</b>
      </Title>
      <Soft $size={20} style={{ maxWidth: 460, marginTop: 18 }}>
        {sent ? (shown ? testCode(shown) : 'If you work here, we’ve sent six numbers to the phone we have for you.') : 'This is where the money is, so there are two locks on the door.'}
      </Soft>
      <form noValidate onSubmit={next} style={{ maxWidth: 460, marginTop: 30 }}>
        {sent ? (
          <Label key="code">
            Six-digit code
            <Code value={code} inputMode="numeric" autoComplete="one-time-code" autoFocus aria-describedby="door-problem" onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setProblem(''); }} />
          </Label>
        ) : (
          <Label key="email">
            Work email
            <Input type="email" value={email} maxLength={120} autoComplete="email" aria-describedby="door-problem" onChange={(e) => { setEmail(e.target.value); setProblem(''); }} />
          </Label>
        )}
        <p id="door-problem" role="alert" style={{ minHeight: '1.5em', margin: '12px 0', color: look, fontWeight: 600 }}>
          {problem}
        </p>
        <Wrap>
          <Act type="submit" $tone="primary">
            {busy ? 'One moment…' : sent ? 'Come in' : 'Send me a code'}
          </Act>
          {sent && (
            <Act
              onClick={() => {
                setSent(false);
                setCode('');
                setProblem('');
              }}
            >
              Use another email
            </Act>
          )}
        </Wrap>
      </form>
      <p style={{ maxWidth: 460, marginTop: 44, color: color.textDim }}>We sign you out after 15 quiet minutes, and everything you do in here is written down.</p>
      {sample && <p style={{ maxWidth: 460, marginTop: 14, color: color.textDim }}>Showing the app to someone? Use ella@adquests.example.</p>}
    </main>
  );
}

/** Two locks: a work email, then a code. */
export function SignInPage({ sample }: { sample: boolean }) {
  return (
    <Page>
      <Columns>
        <WhenReady>
          <Door sample={sample} />
        </WhenReady>
        <Picture>
          <PlanetBehind height="100%" preload />
          <Floating name="lock" width={360} size="min(360px, 70%)" preload />
        </Picture>
      </Columns>
    </Page>
  );
}
