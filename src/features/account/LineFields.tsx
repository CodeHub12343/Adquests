'use client';

import Link from 'next/link';
import { useState, type InputHTMLAttributes } from 'react';
import styled from 'styled-components';
import { color, fit, rem } from '@/theme';

/** The form pieces for signing up and signing in, shared by the app and the website. */

const Label = styled.label`
  display: block;
  color: ${color.textSoft};
  font-size: ${rem(15)};
  font-weight: 500;

  input {
    display: block;
    width: 100%;
    height: 52px;
    margin-top: 2px;
    padding: 0;
    border: 0;
    border-bottom: 2px solid var(--line);
    border-radius: 0;
    outline: none;
    background: none;
    color: ${color.white};
    font-size: ${rem(23)};
    font-weight: 300;
    letter-spacing: -0.01em;
  }
  input::placeholder { color: ${color.textMuted}; opacity: 0.75; }
  input:focus { box-shadow: 0 1px 0 var(--line); }
`;

const Row = styled.div`
  position: relative;

  & + & { margin-top: ${fit(16, 28)}; }
  > button {
    position: absolute;
    right: 0;
    bottom: 4px;
    min-width: 60px;
    height: 46px;
    color: ${color.textSoft};
    font-size: ${rem(15)};
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 4px;
  }
`;

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string;
  value: string;
  /** Colours the line: something's wrong here, or it's filled in properly. */
  state?: 'wrong' | 'good';
  onChange: (value: string) => void;
};

const lines = { wrong: color.wrong, good: color.money };

/** One typed answer on a line. */
export function LineField({ label, state, onChange, style, children, ...input }: Props) {
  const line = { '--line': state ? lines[state] : color.edge } as React.CSSProperties;
  return (
    <Row style={line}>
      <Label>
        {label}
        <input aria-invalid={state === 'wrong'} style={style} {...input} onChange={(e) => onChange(e.target.value)} />
      </Label>
      {children}
    </Row>
  );
}

export const EmailField = (props: Props) => (
  <LineField type="email" name="email" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" maxLength={120} {...props} />
);

/** `fresh` is one they're picking now, so the browser offers to make and save it. The button isn't inside the label, or its name would join the field's. */
export function PasswordField({ fresh, ...props }: Props & { fresh?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <LineField
      type={shown ? 'text' : 'password'}
      name="password"
      autoComplete={fresh ? 'new-password' : 'current-password'}
      autoCapitalize="none"
      spellCheck={false}
      style={{ paddingRight: 70 }}
      {...props}
    >
      <button type="button" aria-label={`Show: ${props.label}`} aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? 'Hide' : 'Show'}
      </button>
    </LineField>
  );
}

/** A tip under the lines, or what's wrong. */
export const Hint = styled.p<{ $bad: boolean }>`
  min-height: 20px;
  margin: 8px 0 ${fit(12, 20)};
  color: ${({ $bad }) => ($bad ? color.wrongText : color.textDim)};
  font-size: ${rem(15)};
  line-height: 1.2;
`;

/** The quiet links under the button. */
export const Swap = styled(Link)`
  align-self: center;
  display: flex;
  gap: 0.3em;
  align-items: center;
  min-height: 48px;
  margin-top: ${fit(2, 8)};
  padding: 0 14px;
  color: ${color.textSoft};
  font-size: ${rem(16)};

  & + & { margin-top: -8px; }
  b {
    color: ${color.white};
    text-decoration: underline;
    text-underline-offset: 4px;
  }
`;
