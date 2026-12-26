'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { BottomPanel } from '@/components/BottomPanel';
import { Button } from '@/components/Button';
import { Switch } from '@/components/Switch';
import { Title } from '@/components/Title';
import { color, fit, layer, motion, rem } from '@/theme';
import { useSignUpRules } from './SignUpRules';
import { SignUpStep } from './SignUpStep';
import { editDraft, finishSignUp, useDraft } from './useDraft';

const Head = styled.div`
  position: relative;
  margin: ${fit(4, 32)} 2px 0;

  h1 { position: relative; }
`;

const Shield = styled(Art)`
  position: absolute;
  right: -38px;
  top: -18px;
  animation: ${motion.sway} 7s ease-in-out infinite;
`;

const Promises = styled.ul`
  position: relative;
  margin: ${fit(12, 88)} 0 ${fit(12, 24)} 2px;
  font-size: ${rem(20)};
  font-weight: 600;
  line-height: 1.2;

  li {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: ${fit(40, 48)};
  }
  img { flex: none; margin-left: -5px; }
`;

const Panel = styled(BottomPanel)`
  min-height: ${fit(0, 372)};
  padding-top: ${fit(8, 14)};
`;

const Choice = styled.span`
  display: block;
  font-size: ${rem(15)};
  color: ${color.textSoft};

  b { display: block; margin-bottom: 2px; color: ${color.white}; font-size: ${rem(17)}; font-weight: 700; }
`;

const Agree = styled.div<{ $bad: boolean }>`
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin: ${fit(8, 14)} 0 ${fit(14, 42)};
  color: ${({ $bad }) => ($bad ? color.wrongText : color.textSoft)};
  font-size: ${rem(16)};
  line-height: 1.5;

  a { padding: 5px 0; color: ${color.white}; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
`;

const Box = styled.button<{ $bad: boolean }>`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 16px;
  background: ${layer.well};
  box-shadow: inset 0 0 0 2px ${({ $bad }) => ($bad ? color.wrong : color.edge)};

  svg { opacity: 0; }
  &[aria-checked='true'] { background: ${color.money}; box-shadow: none; }
  &[aria-checked='true'] svg { opacity: 1; }
`;


const Trouble = styled.p`
  &:not(:empty) { margin: 0 0 12px; }
  color: ${color.wrongText};
  font-size: ${rem(16)};
  line-height: 1.35;
`;

export function AgreeScreen() {
  const router = useRouter();
  const { learn, messages } = useDraft();
  const [agreed, setAgreed] = useState(false);
  const [asked, setAsked] = useState(false);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const bad = asked && !agreed;
  const { age } = useSignUpRules();

  const create = async () => {
    if (!agreed) return setAsked(true);
    if (busy) return;
    setBusy(true);
    const wrong = await finishSignUp();
    setBusy(false);
    if (wrong) return setProblem(wrong);
    router.push('/register/guide');
  };

  return (
    <SignUpStep step="/register/agree" bottom={0}>
      <Head>
        <Shield name="shield" alt="" width={190} preload style={{ width: fit(120, 190), height: 'auto' }} />
        <Title>
          Our side
          <br />
          <b>of the deal</b>
        </Title>
      </Head>
      <Promises>
        {['Bad reviews still pay in full.', 'Rewards lock when an ad starts.', 'Brands see totals, not names.'].map((promise) => (
          <li key={promise}>
            <Art name="gem" alt="" width={34} loading="eager" />
            {promise}
          </li>
        ))}
      </Promises>
      <Panel>
        <Switch on={learn} height={74} onChange={(on) => editDraft({ learn: on })}>
          <Choice>
            <b>Learn from what I watch</b>
            For better matches. Off is fine.
          </Choice>
        </Switch>
        <Switch on={messages} height={74} onChange={(on) => editDraft({ messages: on })}>
          <Choice>
            <b>Message me about new ads</b>
            You can turn this off later.
          </Choice>
        </Switch>
        <Agree $bad={bad}>
          <Box type="button" role="checkbox" aria-checked={agreed} aria-invalid={bad} aria-labelledby="agree-words" $bad={bad} onClick={() => setAgreed(!agreed)}>
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke={color.ink} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5.5 13.5 L10.8 18.8 L20.5 7.5" />
            </svg>
          </Box>
          <p id="agree-words">
            I’m {age} or over and I agree to the <Link href="/rules#terms">terms</Link>, <Link href="/rules#privacy">privacy policy</Link> and <Link href="/rules#rewards">rewards policy</Link>.
          </p>
        </Agree>
        <Trouble role="alert">{problem}</Trouble>
        <Button $tone={agreed ? 'primary' : 'waiting'} onClick={create}>
          {busy ? 'One moment…' : 'Create my account'}
        </Button>
      </Panel>
    </SignUpStep>
  );
}
