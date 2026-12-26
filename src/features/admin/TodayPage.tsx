'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Robot } from '@/features/robot/Robot';
import { Act, ActLink, Figure, Half, Head, Main, Panel, Soft, Subtitle, Title, Wrap } from '@/features/portal/parts';
import { narrow, type } from '@/features/site/size';
import { timeOfDay } from '@/lib/dates';
import { shortMoney, sum } from '@/lib/money';
import { capital, inWords, plural } from '@/lib/words';
import { color, layer, rem } from '@/theme';
import { queueArea } from './actions';
import { giveQueue } from './commands';
import { inBank, spokenFor } from './books';
import { Dim, fine, Line, look, Mark, Status, Waiting } from './parts';
import { queuesOf } from './queues';
import { helperFor, staffNamed } from './staff';
import type { MoneyReport } from './types';
import { useAdmin, useDesk, useDo, waited } from './useAdmin';

const Hero = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 24px;
  align-items: end;

  ${narrow} {
    grid-template-columns: minmax(0, 1fr) 116px;
    gap: 8px;
    > button { width: 116px !important; }
  }
`;

const Board = styled.div`
  display: grid;
  gap: 4px;

  button {
    display: grid;
    grid-template-columns: 116px minmax(0, 1fr) 2.2em;
    gap: 14px;
    align-items: center;
    min-height: 60px;
    padding: 0 18px;
    border-radius: 22px;
    text-align: left;
    transition: background-color 0.2s;
  }
  button:hover { background: ${layer.fill}; }
  button[aria-pressed='true'] { background: ${color.white}; color: ${color.ink}; }
  strong { font-size: ${rem(18)}; }
  em { font-size: ${rem(30)}; font-style: normal; font-weight: 300; text-align: right; }

  ${narrow} { button { grid-template-columns: 6.6em minmax(0, 1fr) 1.6em; padding: 0 12px; gap: 10px; } }
`;

/** One solid block for each thing that's waiting. */
const Blocks = styled.span`
  display: flex;
  flex-wrap: wrap;
  gap: 5px;

  i { width: 24px; height: 24px; border-radius: 7px; background: ${color.bar}; }
  button[aria-pressed='true'] & i { background: ${color.ink}; }
  ${narrow} { i { width: 16px; height: 16px; border-radius: 5px; } }
`;

const Day = styled.section`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px;
  margin-top: 56px;

  ${narrow} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
`;

/** This one's real, like the AI below. */
function paying(m: MoneyReport | undefined): { text: string; ok: boolean; state?: string } {
  if (!m?.company) return { text: 'None is connected. No money can come in or go out.', ok: false, state: 'Closed' };
  const faults = m.checked?.faults.length ?? 0;
  if (faults) return { text: `${plural(faults, 'thing doesn’t', 'things don’t')} match our books. Look in Books.`, ok: false, state: 'Look' };
  if (m.asked.length) return { text: `Banks are questioning ${plural(m.asked.length, 'payment', 'payments')}. Look in Books.`, ok: false, state: 'Look' };
  return { text: `${m.acted ? 'Acted out on this computer. ' : ''}${m.checked ? 'It matches our books' : 'The first daily check hasn’t run yet'}`, ok: true };
}

const partOfDay = (hour: number) => (hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening');

export function TodayPage() {
  const { a, me } = useAdmin();
  const queues = queuesOf(a);
  const doing = useDo();
  const now = new Date();
  // Whatever has the most urgent work left, until they pick something themselves.
  const [picked, setPicked] = useState<string | null>(null);
  const q = queues.find((x) => x.id === picked) ?? queues.find((x) => x.count > 0 && !a.given[x.id]) ?? queues[0]!;
  const holder = a.given[q.id] ? staffNamed(a, a.given[q.id]!) : undefined;
  const helper = helperFor(a, queueArea[q.id], me);
  const total = sum(queues.filter((x) => !a.given[x.id] || a.given[x.id] === me.id).map((x) => x.count));
  const asks = a.proposals.filter((p) => !p.agreed);
  const sample = useDesk()!.sample;
  const sent = (sample ? 612_000 : 0) + sum(a.payouts.filter((p) => p.stage === 'moving' && p.at > a.made).map((p) => p.amount));
  const late = new Date(Date.parse(a.made) - 44 * 60_000);
  const checked = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours());

  const { company, took } = a.aiUse;
  const full = a.ai.spent >= a.ai.cap;
  /** This one's real. */
  const ai: { text: string; ok: boolean; state?: string } = !company ? { text: 'No AI company is connected. People do its jobs.', ok: false } : full ? { text: 'It’s used up this month’s money. People do its jobs.', ok: false, state: 'Stopped' } : { text: company.acted ? 'Acted out on this computer for now' : took === null ? 'Nobody’s asked it anything yet' : `Answers in ${(took / 1000).toFixed(1)} seconds`, ok: true };

  /** SAMPLE: the speeds are made up, and so is the slow text service. Watching the real ones arrives with hosting. */
  const systems = [
    { name: 'Paying people', text: a.off.payouts ? 'You’ve stopped all payouts' : '99.2% arrived this week', ok: !a.off.payouts },
    { name: 'Taking money from businesses', text: a.off.deposits ? 'You’ve stopped new money' : 'Cards and banks both fine', ok: !a.off.deposits },
    { name: 'Playing ads', text: a.off.ads ? 'You’ve stopped new ads' : 'Starts in 0.8 seconds', ok: !a.off.ads },
    { name: 'The payment company', ...paying(a.money) },
    { name: 'The AI', ...ai },
    { name: 'Text messages', text: `Late since ${timeOfDay(late)}. Alerts are going by email instead.`, ok: false, state: 'Slow' },
    { name: 'The books', text: `Checked at ${timeOfDay(checked)}, to the cent`, ok: inBank(a) === spokenFor(a) },
  ].filter((s) => sample || !s.ok || ['The books', 'The AI', 'The payment company'].includes(s.name)).filter((s) => sample || s.name !== 'Text messages');

  return (
    <>
      <Hero>
        <div>
          <Title>
            {partOfDay(now.getHours())}, {me.name}.
            <br />
            <b>{total ? `${q.name} first?` : 'All clear.'}</b>
          </Title>
          <Soft $size={20} style={{ maxWidth: 560, marginTop: 16 }}>
            {total ? `${capital(inWords(total))} ${total === 1 ? 'thing needs' : 'things need'} a person today.` : 'Nothing needs a person right now.'}
          </Soft>
        </div>
        <Robot framing="head" width={230} mood={total ? 'idle' : 'happy'} says={q.name} preload label="The robot. Press it to play" />
      </Hero>

      <Main style={{ marginTop: 26 }}>
        <Board role="group" aria-label="Waiting for a person">
          {queues.map((x) => {
            const away = a.given[x.id] && a.given[x.id] !== me.id;
            return (
              <button key={x.id} type="button" aria-pressed={x === q} aria-label={`${x.name}, ${x.count} waiting${away ? `, with ${staffNamed(a, a.given[x.id]!)?.name}` : ''}`} onClick={() => { setPicked(x.id); doing.hush(); }}>
                <strong>{x.name}</strong>
                <Blocks aria-hidden="true" style={{ opacity: away ? 0.45 : 1 }}>
                  {Array.from({ length: Math.min(12, x.count) }, (_, i) => (
                    <i key={i} />
                  ))}
                </Blocks>
                <em>{x.count || <Mark ok size={26} tint={x === q ? color.ink : undefined} />}</em>
              </button>
            );
          })}
        </Board>
        <Panel $fill={color.raised} aria-live="polite">
          {q.count && q.first ? (
            <>
              <p style={{ fontSize: rem(19) }}>{q.text}</p>
              <Dim as="p" style={{ marginTop: 22 }}>
                {q.id === 'fraud' ? 'The biggest' : 'Waiting longest'}
              </Dim>
              <p style={{ marginTop: 4, fontSize: rem(25), fontWeight: 700, lineHeight: 1.22, overflowWrap: 'anywhere' }}>{q.first.name}</p>
              <p style={{ marginTop: 8, color: holder ? color.textSoft : look, fontSize: rem(19), fontWeight: 700 }}>{holder ? `${holder.id === me.id ? 'You have' : `${holder.name} has`} these now` : `Waiting ${waited(q.first.since, now)}`}</p>
              <Wrap style={{ marginTop: 22 }}>
                <ActLink href={q.href} $tone="primary">
                  {q.go}
                </ActLink>
                {holder ? (
                  <Act onClick={() => doing.run(giveQueue(q.id, q.name.toLowerCase(), null), 'They’re back with you.')}>Take them back</Act>
                ) : (
                  helper && <Act onClick={() => doing.run(giveQueue(q.id, q.name.toLowerCase(), helper.id), `${helper.name} has these now.`)}>Give to {helper.name}</Act>
                )}
              </Wrap>
            </>
          ) : (
            <p style={{ fontSize: rem(24), fontWeight: 600 }}>Nothing left in {q.name.toLowerCase()}.</p>
          )}
          <Status said={doing.said} />
        </Panel>
      </Main>

      {asks.length > 0 && (
        <Panel as="section" style={{ marginTop: 40 }}>
          <Subtitle style={{ marginBottom: 14 }}>
            Waiting for <b>a second yes</b>
          </Subtitle>
          {asks.map((p) => (
            <Waiting key={p.id} p={p} me={me} onSay={doing} />
          ))}
        </Panel>
      )}

      <Day aria-label="Today so far">
        {[
          ['3,912', 'ads watched today'],
          ['$9,406', 'earned by people today'],
          [shortMoney(sent), 'sent to people’s banks'],
          ['$12,500', 'added by businesses'],
        ].map(([n, text]) => (
          <div key={text}>
            <Figure $size={type(30, 4.4, 64)}>{n}</Figure>
            <Soft style={{ marginTop: 6 }}>{text}</Soft>
          </div>
        ))}
      </Day>

      <section style={{ marginTop: 60 }}>
        <Head>
          <Subtitle>
            Is everything <b>working?</b>
          </Subtitle>
        </Head>
        <Half $gap="0 48px" style={{ marginTop: 16 }}>
          {systems.map((s) => (
            <Line key={s.name} style={{ flexWrap: 'nowrap' }}>
              <Mark ok={s.ok} />
              <span className="words" style={{ flexBasis: 0 }}>
                <strong>{s.name}</strong>
                <Dim>{s.text}</Dim>
              </span>
              <b style={{ color: s.ok ? fine : look }}>{s.ok ? 'Fine' : (s.state ?? 'Off')}</b>
            </Line>
          ))}
        </Half>
      </section>
    </>
  );
}
