'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import styled, { css } from 'styled-components';
import { Art } from '@/components/Art';
import { color, motion, rem } from '@/theme';
import { letterProblem, writers, type WriterId } from './letter';
import { BigButton, Choices, field, Heading, Headline, Lead, Panel, Section, Two } from './parts';
import { SitePage } from './SitePage';
import { wide } from './size';

const Envelope = styled(Art)<{ $gone: boolean }>`
  margin-top: 34px;
  ${({ $gone }) =>
    $gone
      ? css`
          animation: ${motion.flyOff} 1s cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
        `
      : css`
          animation: ${motion.bobTilt} 6s ease-in-out infinite;
        `}
`;

const Details = styled.dl`
  margin-top: 34px;

  dt { color: ${color.textDim}; }
  dd { font-size: ${rem(24)}; font-weight: 700; overflow-wrap: anywhere; }
  dd:not(:last-child) { margin-bottom: 16px; }
`;

const Letter = styled(Panel)`
  min-height: 640px;
  padding: ${wide(26, 3.6, 54)};
  border-radius: ${wide(34, 4, 56)};
`;

const Tip = styled.p`
  min-height: 3em;
  margin: 22px 0 12px;
  color: ${color.textSoft};
`;

const Field = styled.label`
  display: block;
  margin-bottom: 22px;
  font-weight: 700;

  input, textarea { ${field} margin-top: 8px; border-radius: 32px; font-size: ${rem(19)}; }
  input { height: 64px; padding: 0 26px; }
  textarea { min-height: 200px; padding: 20px 26px; line-height: 1.45; resize: vertical; }
`;

const Problem = styled.p`
  min-height: 1.5em;
  margin: -8px 0 14px;
  color: ${color.careful};
  font-weight: 600;
`;

const Sent = styled.div`
  padding: 70px 0;
  overflow-wrap: anywhere;

  h2 { outline: none; }
`;

/** ACTED OUT: the letter goes nowhere until Part 2, when it becomes a support message. */
export function ContactPage({ start = 'earner' }: { start?: WriterId }) {
  const [who, setWho] = useState<WriterId>(start);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState<ReturnType<typeof letterProblem>>(null);
  const [sent, setSent] = useState(false);
  const emailBox = useRef<HTMLInputElement>(null);
  const messageBox = useRef<HTMLTextAreaElement>(null);
  const thanks = useRef<HTMLHeadingElement>(null);
  const writer = writers.find((w) => w.id === who)!;

  useEffect(() => {
    if (sent) thanks.current?.focus({ preventScroll: true });
  }, [sent]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    const found = letterProblem({ email, message });
    setProblem(found);
    if (found) return (found.field === 'email' ? emailBox : messageBox).current?.focus();
    setSent(true);
  };

  return (
    <SitePage
      invite={{ first: 'In a hurry?', second: 'Try the questions page', label: 'See the questions', href: '/faq' }}
    >
      <Section $top={wide(26, 4, 60)}>
        <Two $top>
          <div>
            <Headline>
              A person
              <br />
              <b>will reply</b>
            </Headline>
            <Envelope name="mail" alt="" width={420} $gone={sent} preload style={{ width: 'min(420px, 74%)', height: 'auto' }} />
            <Details>
              <dt>Email</dt>
              <dd>[SUPPORT EMAIL]</dd>
              <dt>Post</dt>
              <dd>[COMPANY ADDRESS]</dd>
            </Details>
          </div>
          <Letter $fill={color.card} $edge>
            {sent ? (
              <Sent>
                <Heading ref={thanks} tabIndex={-1}>
                  Got it, <b>thanks</b>
                </Heading>
                <Lead style={{ margin: '22px 0 34px' }}>We’ll write back to {email.trim()}.</Lead>
                <BigButton
                  $tone="glass"
                  onClick={() => {
                    setMessage('');
                    setSent(false);
                  }}
                >
                  Send another
                </BigButton>
              </Sent>
            ) : (
              <form noValidate onSubmit={send}>
                <Choices role="group" aria-label="What’s it about" $height={52} $size={17} $pad="22px" $gap={10}>
                  {writers.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      aria-pressed={w.id === who}
                      onClick={() => {
                        setWho(w.id);
                        setProblem(null);
                      }}
                    >
                      {w.name}
                    </button>
                  ))}
                </Choices>
                <Tip aria-live="polite">{writer.tip}</Tip>
                <Field>
                  Your email
                  <input
                    ref={emailBox}
                    type="email"
                    autoComplete="email"
                    maxLength={120}
                    value={email}
                    aria-invalid={problem?.field === 'email'}
                    aria-describedby="letter-problem"
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setProblem(null);
                    }}
                  />
                </Field>
                <Field>
                  {writer.ask}
                  <textarea
                    ref={messageBox}
                    maxLength={4000}
                    value={message}
                    aria-invalid={problem?.field === 'message'}
                    aria-describedby="letter-problem"
                    onChange={(e) => {
                      setMessage(e.target.value);
                      setProblem(null);
                    }}
                  />
                </Field>
                <Problem id="letter-problem" role="alert">
                  {problem?.text}
                </Problem>
                <BigButton type="submit">Send it</BigButton>
              </form>
            )}
          </Letter>
        </Two>
      </Section>
    </SitePage>
  );
}
