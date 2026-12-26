'use client';

import { useRouter } from 'next/navigation';
import { useRef, type FormEvent } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button } from '@/components/Button';
import { color, fit, rem } from '@/theme';
import type { Birthday } from '@/lib/dates';
import { ageOn, daysIn } from './rules';
import { useSignUpRules } from './SignUpRules';
import { SignUpStep } from './SignUpStep';
import { editDraft, useDraft } from './useDraft';
import { Wheel } from './Wheel';

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const Form = styled.form`
  display: flex;
  flex: 1;
  flex-direction: column;
`;

const NameField = styled.label<{ $length: number; $filled: boolean }>`
  margin: ${fit(6, 22)} 2px 0;
  color: ${color.textSoft};
  font-size: ${rem(19)};
  font-weight: 500;

  input {
    display: block;
    width: 100%;
    height: ${fit(66, 84)};
    padding: 0;
    border: 0;
    border-bottom: 2px solid ${({ $filled }) => ($filled ? color.money : color.edge)};
    border-radius: 0;
    outline: none;
    background: none;
    color: ${color.white};
    font-size: ${({ $length }) => rem($length > 14 ? 30 : $length > 9 ? 46 : 62)};
    font-style: italic;
    font-weight: 800;
    letter-spacing: -0.04em;
  }
  input::placeholder { color: ${color.textMuted}; font-size: ${rem(40)}; opacity: 0.75; }
  input:focus { box-shadow: 0 1px 0 ${({ $filled }) => ($filled ? color.money : color.edge)}; }
`;

const Born = styled.h1`
  margin: ${fit(12, 32)} 2px ${fit(0, 12)};
  color: ${color.textSoft};
  font-size: ${rem(19)};
  font-weight: 500;
`;

const Wheels = styled.div`
  position: relative;
  flex: none;
  height: ${fit(176, 278)};
  margin: 0 -8px;

  /* The band that marks the chosen date. */
  &::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: calc(50% - 31px);
    height: 62px;
    border-radius: 31px;
    background: rgba(255, 255, 255, 0.12);
    box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.43);
  }
`;

const Set = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: 70px 1fr 104px;
`;

const Says = styled.div`
  display: flex;
  flex: 1;
  align-items: center;
  gap: 14px;
  min-height: ${fit(84, 118)};
  margin: ${fit(4, 24)} 2px ${fit(8, 42)};
  font-size: ${rem(20)};
  font-weight: 500;
  line-height: 1.32;

  p { min-width: 0; overflow-wrap: anywhere; }
`;


/** Where the wheels rest before anyone touches them. It never counts as an answer. */
const resting = { day: 14, month: 5, age: 38 };

export function AboutScreen() {
  const router = useRouter();
  const draft = useDraft();
  const { age: youngest } = useSignUpRules();
  const form = useRef<HTMLFormElement>(null);
  const today = new Date();
  const newest = today.getFullYear() - 10;

  const born: Birthday = draft.birthday ?? { year: today.getFullYear() - resting.age, month: resting.month, day: resting.day };
  const days = daysIn(born.year, born.month);
  const name = draft.name.trim();
  const age = draft.birthday && ageOn(draft.birthday, today);
  const tooYoung = age !== null && age < youngest;
  const ready = name !== '' && age !== null && !tooYoung;

  const setBirthday = (change: Partial<Birthday>) => {
    const next = { ...born, ...change };
    editDraft({ birthday: { ...next, day: Math.min(next.day, daysIn(next.year, next.month)) } });
  };

  const line = !name
    ? 'What should I call you?'
    : age === null
      ? `Nice to meet you, ${name}. Now spin the wheels to your birthday.`
      : tooYoung
        ? `Sorry ${name}, you need to be ${youngest} to earn here.`
        : `Nice to meet you, ${name}. ${age} is old enough to earn.`;

  const carryOn = (e: FormEvent) => {
    e.preventDefault();
    if (ready) return router.push('/register/country');
    form.current?.querySelector<HTMLElement>(name ? '[role=slider]' : 'input')?.focus();
  };

  return (
    <SignUpStep step="/register/about">
      <Form ref={form} onSubmit={carryOn} noValidate>
        <NameField $length={draft.name.length} $filled={name !== ''}>
          Hi, my name is
          <input autoComplete="given-name" maxLength={24} placeholder="your first name" value={draft.name} onChange={(e) => editDraft({ name: e.target.value })} />
        </NameField>
        <Born>and I was born on</Born>
        <Wheels>
          <Set>
            <Wheel label="Day" count={days} value={Math.min(born.day, days) - 1} text={(i) => String(i + 1)} onChange={(i) => setBirthday({ day: i + 1 })} />
            <Wheel label="Month" count={12} value={born.month - 1} text={(i) => months[i] ?? ''} onChange={(i) => setBirthday({ month: i + 1 })} />
            <Wheel label="Year" count={90} value={newest - born.year} text={(i) => String(newest - i)} onChange={(i) => setBirthday({ year: newest - i })} />
          </Set>
        </Wheels>
        <Says aria-live="polite">
          <Art name={ready ? 'smile' : 'head'} alt="" width={104} style={{ width: fit(84, 104), height: 'auto', flex: 'none' }} />
          <p>{line}</p>
        </Says>
        <Button type="submit" $tone={ready ? 'primary' : 'waiting'}>
          {tooYoung ? `Come back at ${youngest}` : 'Carry on'}
        </Button>
      </Form>
    </SignUpStep>
  );
}
