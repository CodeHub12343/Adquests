'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Act, Head, Panel, Subtitle, Title, Wrap } from '@/features/portal/parts';
import { narrow, wide } from '@/features/site/size';
import { capital, inWords } from '@/lib/words';
import { color, rem } from '@/theme';
import { giveMessage, reply } from './commands';
import { Dim, fine, look, Nothing, Row, Status, TextArea, useIntoView } from './parts';
import { helperFor, staffNamed } from './staff';
import type { Message } from './types';
import { useAdmin, useDo, waited } from './useAdmin';

const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 7fr);
  gap: ${wide(24, 3.4, 56)};
  align-items: start;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

const Bubble = styled.div<{ $ours?: boolean }>`
  align-self: ${({ $ours }) => ($ours ? 'flex-end' : 'flex-start')};
  max-width: 84%;
  padding: 16px 22px;
  border-radius: ${({ $ours }) => ($ours ? '28px 28px 8px 28px' : '28px 28px 28px 8px')};
  background: ${({ $ours }) => ($ours ? color.money : color.shell)};
  color: ${color.ink};
  font-size: ${rem(18)};
  line-height: 1.42;
  overflow-wrap: anywhere;
`;

const done = (m: Message) => !!m.reply || !!m.given;

function Messages() {
  const { a, me } = useAdmin();
  const doing = useDo();
  const now = new Date();
  const { messages } = a;
  const [id, setId] = useState<string | null>(null);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [short, setShort] = useState<Record<string, boolean>>({});
  /** A real person's message leaves the list as soon as it's answered, so the last one stays on screen from here. */
  const [justSent, setJustSent] = useState<Message | null>(null);
  const m = justSent && justSent.id === id ? justSent : (messages.find((x) => x.id === id) ?? messages.find((x) => !done(x)) ?? messages[0]!);
  const left = messages.filter((x) => !done(x));
  const text = texts[m.id] ?? (short[m.id] ? m.short : m.draft);
  const helper = helperFor(a, 'people', me);
  const holder = m.given ? staffNamed(a, m.given) : undefined;
  const next = left.find((x) => x.id !== m.id);
  const first = m.from.split(' ')[0]!;

  const details = useIntoView<HTMLDivElement>(m.id);

  const send = () => {
    if (!text.trim()) return doing.say({ text: 'Write something first.', bad: true });
    setId(m.id);
    if (doing.run(reply(m.id, text), m.real ? `Sent to ${first}. It’s in Help, in their app.` : `Sent to ${first}.`) && m.real) setJustSent({ ...m, reply: text.trim() });
  };

  return (
    <Columns>
      <div>
        <Title>
          {left.length ? (left.length === 1 ? 'One person' : `${capital(inWords(left.length))} people`) : 'Everyone’s'} <b>{left.length ? (left.length === 1 ? 'is waiting' : 'are waiting') : 'been answered'}</b>
        </Title>
        <div style={{ marginTop: 22 }}>
          {messages.map((x) => (
            <Row key={x.id} type="button" aria-pressed={x.id === m.id} style={{ display: 'block', padding: '14px 0', opacity: done(x) && x.id !== m.id ? 0.75 : 1 }} onClick={() => { setId(x.id); doing.hush(); }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <strong style={{ fontSize: rem(19) }}>{x.from}</strong>
                <span style={{ color: done(x) ? fine : now.getTime() - Date.parse(x.since) > 100 * 60_000 ? look : color.textSoft }}>{done(x) ? 'Done' : waited(x.since, now)}</span>
              </span>
              <Dim style={{ display: 'block' }}>{x.title}</Dim>
            </Row>
          ))}
        </div>
      </div>
      <div ref={details}>
        <Head>
          <Subtitle>
            <b>{m.title}</b>
          </Subtitle>
          <Dim>
            {m.from}. {m.who}
          </Dim>
        </Head>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 20 }}>
          {m.text.map((t, i) => (
            <Bubble key={i}>{t}</Bubble>
          ))}
          {m.reply && <Bubble $ours>{m.reply}</Bubble>}
        </div>
        {done(m) ? (
          <Head style={{ marginTop: 28 }}>
            <Status said={doing.said.text ? doing.said : { text: holder ? `${holder.name} has this one now.` : `Sent to ${first}.` }} />
            {next && (
              <Act $tone="white" onClick={() => { setId(next.id); doing.hush(); }}>
                Next message
              </Act>
            )}
          </Head>
        ) : (
          <Panel style={{ marginTop: 30 }}>
            <label htmlFor="their-reply" style={{ display: 'flex', alignItems: 'center', gap: 14, fontWeight: 700 }}>
              <Art name="smile" alt="" width={54} />
              I’d say this. Change anything you like.
            </label>
            <TextArea id="their-reply" key={m.id} rows={5} maxLength={2000} style={{ marginTop: 12 }} value={text} onChange={(e) => setTexts({ ...texts, [m.id]: e.target.value })} />
            <p style={{ marginTop: 12 }}>{m.note}</p>
            <Wrap style={{ marginTop: 16 }}>
              <Act $tone="primary" onClick={send}>
                Send
              </Act>
              <Act
                onClick={() => {
                  setShort({ ...short, [m.id]: !short[m.id] });
                  setTexts(({ [m.id]: _dropped, ...rest }) => rest);
                }}
              >
                {short[m.id] ? 'Make it longer' : 'Make it shorter'}
              </Act>
              {helper && <Act onClick={() => { setId(m.id); doing.run(giveMessage(m.id, helper.id), `${helper.name} has this one now.`); }}>Give to {helper.name}</Act>}
            </Wrap>
            <Status said={doing.said} />
          </Panel>
        )}
      </div>
    </Columns>
  );
}

export function MessagesPage() {
  const { a } = useAdmin();
  return a.messages.length ? <Messages /> : <Nothing first="No" second="messages" text="When someone writes to us, it lands here." />;
}
