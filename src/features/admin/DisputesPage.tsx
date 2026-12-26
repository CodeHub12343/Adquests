'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Act, Figure, Head, Label, Main, Panel, rule, Subtitle, Tabs, Title } from '@/features/portal/parts';
import { feeOn } from '@/features/pricing/bill';
import { narrow, type, wide } from '@/features/site/size';
import { formatMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { settleDispute } from './commands';
import { Dim, Nothing, Slide, Status, TextArea } from './parts';
import { rulesOn } from './rules';
import { useAdmin, useDo } from './useAdmin';

const Sides = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  margin-top: 28px;

  > figure {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 22px;
    min-height: 240px;
    margin: 0;
    padding: ${wide(24, 2.8, 44)};
    font-size: ${rem(19)};
  }
  > figure:first-child { border-radius: 44px 10px 10px 44px; background: ${color.raised}; }
  > figure:last-child { border-radius: 10px 44px 44px 10px; background: ${color.slate}; }
  blockquote { margin: 0; font-size: ${type(24, 2.6, 36)}; font-weight: 700; line-height: 1.2; letter-spacing: -0.02em; }
  ${narrow} { grid-template-columns: minmax(0, 1fr); > figure:first-child, > figure:last-child { min-height: 180px; border-radius: 34px; } }
`;

const Moment = styled.li`
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  gap: 20px;
  padding: 16px 0;
  border-top: 1.5px solid ${rule};

  strong { display: block; font-size: ${rem(19)}; line-height: 1.3; }
  ${narrow} { grid-template-columns: 96px minmax(0, 1fr); gap: 12px; }
`;

function Disputes() {
  const { a } = useAdmin();
  const doing = useDo();
  const { fee } = rulesOn(a, new Date());
  const [id, setId] = useState(() => (a.disputes.find((d) => !d.result) ?? a.disputes[0]!).id);
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [payers, setPayers] = useState<Record<string, 'business' | 'us'>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const d = a.disputes.find((x) => x.id === id)!;
  const pay = d.result?.paid ?? amounts[id] ?? d.most;
  const by = d.result?.by ?? payers[id] ?? d.payer;
  const why = d.result?.why ?? reasons[id] ?? d.suggestion;
  const result = d.result && `${pay ? `${formatMoney(pay)} is in ${d.person}’s wallet, paid by ${by === 'us' ? 'us' : d.business}.` : 'Nothing paid.'} They’ve both had your note, and ${d.person} can still ask someone else.`;

  return (
    <>
      <Head>
        <Title>
          Two sides <b>to this</b>
        </Title>
        <Tabs aria-label="Disputes">
          {a.disputes.map((x) => (
            <button key={x.id} type="button" aria-pressed={x === d} onClick={() => { setId(x.id); doing.hush(); }}>
              {x.person}, {formatMoney(x.most)}
              {x.result && <span aria-label=", decided"> ✓</span>}
            </button>
          ))}
        </Tabs>
      </Head>
      <Sides>
        <figure>
          <blockquote>“{d.theirs}”</blockquote>
          <figcaption>
            <b>{d.person}</b>, {d.rank}
          </figcaption>
        </figure>
        <figure>
          <blockquote>“{d.ours}”</blockquote>
          <figcaption>
            <b>{d.business}</b>, the business
          </figcaption>
        </figure>
      </Sides>
      <Main style={{ marginTop: 50 }}>
        <section>
          <Subtitle>
            What we <b>saved</b>
          </Subtitle>
          <ul style={{ marginTop: 14 }}>
            {d.saved.map((x) => (
              <Moment key={x.what}>
                <Dim>{x.when}</Dim>
                <span>
                  <strong>{x.what}</strong>
                  <Dim>{x.detail}</Dim>
                </span>
              </Moment>
            ))}
          </ul>
        </section>
        <Panel as="section" style={{ alignSelf: 'start' }}>
          <Subtitle>
            {d.result ? 'What you' : 'What’s'} <b>{d.result ? 'decided' : 'fair?'}</b>
          </Subtitle>
          <Figure $size={type(72, 8, 116)} aria-live="polite" style={{ marginTop: 14, color: pay ? color.moneySoft : undefined }}>
            {formatMoney(pay)}
          </Figure>
          {d.result ? (
            <p style={{ margin: '16px 0', fontSize: rem(18), lineHeight: 1.45 }}>“{why}”</p>
          ) : (
            <>
              <Slide aria-label="How much to pay" aria-valuetext={formatMoney(pay)} min={0} max={d.most} step={50} value={pay} onChange={(v) => { setAmounts({ ...amounts, [id]: v }); doing.hush(); }} />
              <Dim as="p" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Nothing</span>
                <span>All of it, {formatMoney(d.most)}</span>
              </Dim>
              <p id="who-pays" style={{ marginTop: 22, fontWeight: 700 }}>
                Who pays for it?
              </p>
              <Tabs aria-labelledby="who-pays" style={{ marginTop: 10 }}>
                {(['business', 'us'] as const).map((x) => (
                  <button key={x} type="button" aria-pressed={x === by} onClick={() => setPayers({ ...payers, [id]: x })}>
                    {x === 'us' ? 'We do' : d.business}
                  </button>
                ))}
              </Tabs>
              <Dim as="p" style={{ marginTop: 10 }}>
                {!pay ? 'Nobody pays anything.' : by === 'us' ? `It comes out of our own money.` : `${d.business} pays ${formatMoney(pay + feeOn(pay, fee))}, with our fee, from the campaign.`}
              </Dim>
              <Label style={{ marginTop: 22 }}>
                Why? They’ll both read this.
                <TextArea rows={4} maxLength={500} value={why} onChange={(e) => { setReasons({ ...reasons, [id]: e.target.value }); doing.hush(); }} />
              </Label>
            </>
          )}
          <div style={{ margin: '12px 0' }}>
            <Status said={result ? { text: result } : doing.said} />
          </div>
          {!d.result && (
            <Act $tone="primary" onClick={() => doing.run(settleDispute(id, pay, by, why), '', 'Tell them why first.')}>
              {pay ? `Pay ${d.person} ${formatMoney(pay)}` : 'Pay nothing'}
            </Act>
          )}
        </Panel>
      </Main>
    </>
  );
}

export function DisputesPage() {
  const { a } = useAdmin();
  return a.disputes.length ? <Disputes /> : <Nothing first="No" second="arguments" text="If someone thinks they should have been paid, it comes here." />;
}
