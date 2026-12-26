'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Button } from '@/components/Button';
import { RowButton } from '@/components/Rows';
import { Sheet } from '@/components/Sheet';
import { dayName, daysBetween } from '@/lib/dates';
import { color, rem } from '@/theme';
import { longestMessage, type Message } from './threads';
import { askPerson, markRead, useSupport, writeBack } from './useSupport';

/** The list of conversations, one of them, or a new one. */
export type Showing = 'list' | 'new' | { thread: string };

const Heading = styled.h2`
  margin: 4px 4px 0;
  overflow-wrap: anywhere;
  font-size: ${rem(26)};
  font-weight: 700;
  line-height: 1.2;
`;

const Said = styled.div`
  margin: 18px 4px 0;

  h3 { color: ${color.textDim}; font-size: ${rem(15)}; font-weight: 600; }
  &[data-ours] h3 { color: ${color.moneySoft}; }
  p { margin-top: 3px; overflow-wrap: anywhere; font-size: ${rem(18)}; line-height: 1.4; white-space: pre-line; }
`;

const Box = styled.textarea`
  display: block;
  width: 100%;
  margin-top: 18px;
  padding: 14px 18px;
  border: 0;
  border-radius: 22px;
  background: ${color.ink};
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.37);
  color: ${color.white};
  font-size: ${rem(17)};
  line-height: 1.4;
  resize: none;

  &::placeholder { color: ${color.textDim}; opacity: 1; }
`;

const when = (at: string, now: Date) => {
  const d = new Date(at);
  if (now.getTime() - d.getTime() < 60_000) return 'now';
  return daysBetween(d, now) < 2 ? dayName(d, now).toLowerCase() : dayName(d, now);
};

const who = (m: Message) => (m.from === 'you' ? 'You' : m.name ? `${m.name} from support` : 'Support');

type Props = { showing: Showing | null; onShow: (showing: Showing) => void; onClose: () => void };

export function MessagesSheet({ showing, onShow, onClose }: Props) {
  const threads = useSupport();
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const now = new Date();
  const thread = typeof showing === 'object' && showing ? threads.find((t) => t.id === showing.thread) : undefined;
  const isNew = showing === 'new';
  const typed = text.trim() !== '';
  const title = isNew ? (sent ? 'A person has it' : 'What happened?') : (thread?.title ?? 'My messages');

  const close = () => {
    setText('');
    setSent(false);
    onClose();
  };

  const act = async () => {
    if (!typed || sent) return close();
    if (sending) return;
    setSending(true);
    // Their words stay in the box until we have them.
    const arrived = await (thread ? writeBack(thread.id, text) : askPerson(text));
    setSending(false);
    if (!arrived) return;
    if (!thread) setSent(true);
    setText('');
  };

  return (
    <Sheet open={showing !== null} onClose={close} label={title}>
      <Heading>{title}</Heading>
      {showing === 'list' && (
        <div style={{ margin: '12px -6px 0' }}>
          {threads.map((t) => (
            <RowButton key={t.id} type="button" onClick={() => onShow({ thread: t.id })}>
              {t.title}
              <span style={{ color: t.unread ? color.moneySoft : undefined }}>{t.unread ? 'New reply' : when(t.messages.at(-1)!.at, now)}</span>
            </RowButton>
          ))}
        </div>
      )}
      <div aria-live="polite">
        {thread?.messages.map((m) => (
          <Said key={`${m.from}${m.at}`} data-ours={m.from === 'support' || undefined}>
            <h3>
              {who(m)}, {when(m.at, now)}
            </h3>
            <p>{m.text}</p>
          </Said>
        ))}
        {isNew && sent && (
          <Said data-ours>
            <h3>What’s next</h3>
            <p>We’ll reply right here, usually within a day.</p>
          </Said>
        )}
      </div>
      {(thread || (isNew && !sent)) && (
        <Box
          aria-label="Your message"
          rows={isNew ? 5 : 2}
          maxLength={longestMessage}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (thread?.unread) markRead(thread.id);
          }}
          placeholder={isNew ? 'Tell us in your own words' : 'Write back'}
        />
      )}
      <Button $tone="white" $height={56} $size={18} style={{ marginTop: 16 }} aria-disabled={sending} onClick={act}>
        {sending ? 'Sending' : typed && !sent ? 'Send' : 'Close'}
      </Button>
    </Sheet>
  );
}
