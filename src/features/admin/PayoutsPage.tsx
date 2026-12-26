'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { Act, ActLink, Figure, Head, Title, Wrap } from '@/features/portal/parts';
import { narrow, wide } from '@/features/site/size';
import { dayName, timeOfDay } from '@/lib/dates';
import { shortMoney, sum } from '@/lib/money';
import { capital, inWords, plural } from '@/lib/words';
import { color, motion, rem } from '@/theme';
import { readyToSend } from './actions';
import { askForNumber, holdPayout, sendPayouts } from './commands';
import { bad, Dim, fine, look, Status } from './parts';
import type { Payout } from './types';
import { useAdmin, useDo } from './useAdmin';

const Lanes = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) repeat(3, minmax(0, 1fr));
  gap: ${wide(16, 1.7, 26)};
  align-items: start;
  margin-top: 26px;

  ${narrow} { grid-template-columns: minmax(0, 1fr); gap: 34px; }
  h2 { flex: 1; font-size: ${rem(20)}; font-weight: 700; line-height: 1.2; }
`;

const Card = styled.article`
  margin-top: 14px;
  padding: 20px 22px;
  border-radius: 30px;
  background: ${color.sheet};
  animation: ${motion.unfold} 0.35s ease-out;

  > div:first-child { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
  strong { font-size: ${rem(20)}; }
  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;

const lanes: { stage: Payout['stage']; name: string; tint: string; none: string }[] = [
  { stage: 'waiting', name: 'Waiting for us', tint: look, none: 'Nobody’s waiting.' },
  { stage: 'moving', name: 'On the way', tint: color.sky, none: 'Nothing on the way.' },
  { stage: 'arrived', name: 'Arrived today', tint: fine, none: 'Nothing yet today.' },
  { stage: 'back', name: 'Came back', tint: bad, none: 'Nothing’s come back.' },
];

export function PayoutsPage() {
  const { a } = useAdmin();
  const doing = useDo();
  const now = new Date();
  const ready = readyToSend(a);
  const total = shortMoney(sum(ready.map((p) => p.amount)));
  const waiting = a.payouts.filter((p) => p.stage === 'waiting').length;
  const off = 'Payouts are switched off. Nothing can leave.';

  const said = (p: Payout) => {
    if (p.stage !== 'moving' && p.stage !== 'arrived') return p.note;
    const at = new Date(p.at);
    const day = dayName(at, now);
    return `${p.stage === 'moving' ? 'Left us' : 'Arrived'} ${day === 'Today' ? `at ${timeOfDay(at)}` : day.toLowerCase()}`;
  };
  const tint = (p: Payout) => (p.stage === 'back' || (p.stage === 'waiting' && p.state === 'held') ? bad : p.stage !== 'waiting' ? color.textDim : p.state === 'id' ? look : fine);

  return (
    <>
      <Head>
        <div style={{ flex: '1 1 420px' }}>
          <Title>
            {waiting === 0 ? 'Nobody' : waiting === 1 ? 'One person' : `${capital(inWords(waiting))} people`} <b>{waiting < 2 ? 'is' : 'are'} waiting to be paid</b>
          </Title>
          <div style={{ marginTop: 12 }}>
            <Status said={doing.said} />
          </div>
        </div>
        <Act $tone="primary" aria-disabled={!ready.length || !!a.off.payouts} onClick={() => (a.off.payouts ? doing.say({ text: off, bad: true }) : doing.run(sendPayouts(ready.map((p) => p.id)), `${total} is on its way to ${plural(ready.length, 'person', 'people')}.`, 'Nobody’s payout is ready to send.'))}>
          {ready.length ? `Send all ${ready.length}, ${total}` : 'Nothing ready to send'}
        </Act>
      </Head>
      {a.off.payouts && (
        <p style={{ fontWeight: 600, color: look }}>
          {off} You can start them again in <Link href="/admin/settings" style={{ textDecoration: 'underline' }}>Platform</Link>.
        </p>
      )}
      <Lanes>
        {lanes.map((l) => {
          const list = a.payouts.filter((p) => p.stage === l.stage);
          return (
            <section key={l.stage}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 14, borderBottom: `4px solid ${l.tint}` }}>
                <h2>{l.name}</h2>
                <Figure as="span" $size={rem(34)}>
                  {list.length}
                </Figure>
              </div>
              {list.map((p) => (
                <Card key={p.id}>
                  <div>
                    <strong>{p.person}</strong>
                    <Figure as="span" $size={rem(30)}>
                      {shortMoney(p.amount)}
                    </Figure>
                  </div>
                  <Dim as="p">{p.to}</Dim>
                  <p style={{ marginTop: 6, fontWeight: 600, lineHeight: 1.35, color: tint(p) }}>{said(p)}</p>
                  <Wrap style={{ marginTop: 14 }}>
                    {p.stage === 'waiting' && p.state === 'ready' && (
                      <>
                        <Act $tone="white" aria-label={`Send ${p.person} ${shortMoney(p.amount)}`} onClick={() => doing.run(sendPayouts([p.id]), `${shortMoney(p.amount)} is on its way to ${p.person}.`, a.off.payouts ? off : undefined)}>
                          Send
                        </Act>
                        <Act aria-label={`Hold ${p.person}’s payout`} onClick={() => doing.run(holdPayout(p.id, true), `${p.person}’s payout is on hold. The money stays in the wallet.`)}>
                          Hold
                        </Act>
                      </>
                    )}
                    {p.stage === 'waiting' && p.state === 'held' && (
                      <Act aria-label={`Let ${p.person}’s payout go`} onClick={() => doing.run(holdPayout(p.id, false), `${p.person}’s payout is ready to send again.`, 'That one’s stopped by the account or the ID, so put that right first.')}>
                        Let it go
                      </Act>
                    )}
                    {p.stage === 'waiting' && p.state === 'id' && (
                      <ActLink href="/admin/verifications" aria-label={`Check ${p.person}’s ID`}>
                        Check the ID
                      </ActLink>
                    )}
                    {p.stage === 'back' && !p.asked && <Act onClick={() => doing.run(askForNumber(p.id), `Message sent to ${p.person}.`)}>Ask for the right number</Act>}
                  </Wrap>
                </Card>
              ))}
              {!list.length && (
                <Dim as="p" style={{ marginTop: 18 }}>
                  {l.none}
                </Dim>
              )}
            </section>
          );
        })}
      </Lanes>
    </>
  );
}
