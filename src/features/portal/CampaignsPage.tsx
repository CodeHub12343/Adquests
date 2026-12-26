'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { sendProblem, unsent } from '@/features/business/actions';
import { leftIn, runningLow, watched } from '@/features/business/money';
import type { Campaign, Status } from '@/features/business/types';
import { copyCampaign, useBusiness, useMay } from '@/features/business/useBusiness';
import { careful, kindWords, noteOn, statusOf } from '@/features/business/words';
import { narrow } from '@/features/site/size';
import { shortMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { builderPage, campaignPage, newCampaign } from './links';
import { moveFor, type Outcome } from './moves';
import { Act, ActLink, Empty, Head, Input, rule, Said, Tabs, Title } from './parts';

const Row = styled.li`
  display: grid;
  grid-template-columns: 76px minmax(0, 2.3fr) minmax(0, 1.9fr) minmax(0, 0.9fr) 150px;
  gap: 22px;
  align-items: center;
  min-height: 104px;
  border-top: 1.5px solid ${rule};

  > a, > button { width: 100%; padding: 0 12px; }
  ${narrow} {
    grid-template-columns: 60px minmax(0, 1fr);
    gap: 8px 14px;
    padding: 18px 0;

    > .money, > a, > button { grid-column: 1 / -1; }
    > .people { display: none; }
  }
`;

const Name = styled.div`
  min-width: 0;
  color: ${color.textSoft};
  font-size: ${rem(16)};

  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: ${color.white};
    font-size: ${rem(22)};
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.015em;
    overflow-wrap: anywhere;
  }
  a:hover { text-decoration: underline; text-underline-offset: 5px; }
`;

const Left = styled.div`
  > div { display: flex; justify-content: space-between; gap: 10px; color: ${color.textSoft}; font-size: ${rem(16)}; }
  b { color: ${color.white}; }
`;

const Track = styled.span`
  display: block;
  height: 12px;
  margin-top: 7px;
  overflow: hidden;
  border-radius: 6px;
  background: ${color.card};

  i { display: block; height: 100%; border-radius: 6px; transition: width 0.5s cubic-bezier(0.2, 0.9, 0.3, 1), background-color 0.2s; }
`;

const People = styled.div`
  color: ${color.textSoft};
  font-size: ${rem(15)};

  b { display: block; color: ${color.white}; font-size: ${rem(26)}; font-weight: 300; line-height: 1.1; }
`;

const groups: { name: string; has: Status[] | null }[] = [
  { name: 'All', has: null },
  { name: 'Live', has: ['running'] },
  { name: 'Waiting', has: ['scheduled', 'checking', 'ready', 'draft', 'changes'] },
  { name: 'Stopped', has: ['paused', 'empty'] },
  { name: 'Done', has: ['finished', 'cancelled'] },
];

/** The same order as the tabs, so what's live is always at the top. */
const order: Status[] = ['running', 'scheduled', 'checking', 'ready', 'paused', 'empty', 'finished', 'changes', 'draft', 'cancelled'];

function MoneyBar({ c }: { c: Campaign }) {
  const left = leftIn(c);
  const done = c.status === 'finished';
  const low = runningLow(c) || c.status === 'paused' || c.status === 'empty';
  return (
    <Left className="money">
      <div>
        <b>{done ? 'All done' : `${shortMoney(left)} left`}</b>
        <span>of {shortMoney(c.budget)}</span>
      </div>
      <Track aria-hidden="true">
        <i style={{ width: `${done ? 100 : (left / c.budget) * 100}%`, background: low ? careful : c.status === 'running' ? color.money : color.edge }} />
      </Track>
    </Left>
  );
}

export function CampaignsPage() {
  const may = useMay();
  const b = useBusiness();
  const router = useRouter();
  const [tab, setTab] = useState(0);
  const [typed, setTyped] = useState('');
  const [said, setSaid] = useState<Outcome | null>(null);
  const now = new Date();

  const all = b.campaigns.filter((c) => !c.blank).sort((a, z) => order.indexOf(a.status) - order.indexOf(z.status));
  const inGroup = (c: Campaign, i: number) => groups[i]!.has?.includes(c.status) ?? true;
  const wanted = typed.trim().toLowerCase();
  const rows = all.filter((c) => inGroup(c, tab) && (!wanted || `${c.plan.name} ${kindWords(c.plan)} ${statusOf(c).text}`.toLowerCase().includes(wanted)));

  const action = (c: Campaign) => {
    const problem = unsent(c) ? sendProblem(b, c, now) : null;
    if (c.status === 'changes') return <ActLink href={builderPage(c.id)}>Fix it</ActLink>;
    if (problem) return <ActLink href={builderPage(c.id, problem.step)}>Finish it</ActLink>;
    if (c.status === 'finished')
      return (
        <Act
          onClick={() => {
            const id = copyCampaign(c.id);
            if (id) router.push(builderPage(id));
          }}
        >
          Run again
        </Act>
      );
    const move = moveFor(c);
    return move ? <Act onClick={() => setSaid(move.run())}>{move.label}</Act> : <span className="people" />;
  };

  return (
    <>
      <Head>
        <Title>
          Your <b>campaigns</b>
        </Title>
        {all.length > 0 && <Input value={typed} type="search" maxLength={60} aria-label="Find a campaign" placeholder="Find a campaign" onChange={(e) => setTyped(e.target.value)} style={{ flex: '0 1 300px' }} />}
      </Head>
      {all.length ? (
        <>
          <Tabs aria-label="Show" style={{ marginTop: 26 }}>
            {groups.map((g, i) => (
              <button
                key={g.name}
                type="button"
                aria-pressed={i === tab}
                onClick={() => {
                  setTab(i);
                  setSaid(null);
                }}
              >
                {g.name} <span style={{ fontWeight: 500 }}>{all.filter((c) => inGroup(c, i)).length}</span>
              </button>
            ))}
          </Tabs>
          <ul style={{ marginTop: 26 }}>
            {rows.map((c) => {
              const { text, color: tint } = statusOf(c);
              return (
                <Row key={c.id}>
                  <Art name={c.art} alt="" width={76} style={{ width: '100%', height: 64, objectFit: 'contain' }} />
                  <Name>
                    <Link href={unsent(c) ? builderPage(c.id) : campaignPage(c.id)}>{c.plan.name || 'No name yet'}</Link>
                    <div>
                      <b style={{ color: tint }}>{text}</b>. {noteOn(c, now)}
                    </div>
                  </Name>
                  {c.budget > 0 && c.status !== 'cancelled' ? (
                    <>
                      <MoneyBar c={c} />
                      <People className="people">
                        <b>{watched(c).toLocaleString('en-US')}</b>
                        people
                      </People>
                    </>
                  ) : (
                    <>
                      <span className="people" />
                      <span className="people" />
                    </>
                  )}
                  {action(c)}
                </Row>
              );
            })}
          </ul>
          {!rows.length && (
            <p style={{ padding: '40px 0', borderTop: `1.5px solid ${rule}`, fontSize: rem(24), fontWeight: 300, overflowWrap: 'anywhere' }}>
              {wanted ? `Nothing here called “${typed.trim()}”.` : 'Nothing here right now.'}
            </p>
          )}
          <Said $bad={said?.bad ?? false} style={{ marginTop: 20 }}>
            {said?.text}
          </Said>
        </>
      ) : (
        <Empty text="You haven’t made a campaign yet." href={may('make') ? newCampaign : undefined} label="Make your first one" />
      )}
    </>
  );
}
