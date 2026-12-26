'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Act, Half, Soft, Tabs, Title, Wrap } from '@/features/portal/parts';
import { narrow, wide } from '@/features/site/size';
import { shortMoney } from '@/lib/money';
import { plural } from '@/lib/words';
import { color, rem } from '@/theme';
import { inCase } from './actions';
import { judgeCase } from './commands';
import { Dim, fine, look, Nothing, Pair, Status } from './parts';
import type { FraudCase } from './types';
import { useAdmin, useDo } from './useAdmin';

const Web = styled.div`
  position: relative;
  width: 100%;
  max-width: 620px;
  margin: 0 auto;
  aspect-ratio: 1;

  svg { position: absolute; inset: 0; width: 100%; }
  svg path { stroke: ${color.wrong}; stroke-width: 0.6; }
  svg path[data-out] { stroke: ${color.edge}; stroke-dasharray: 1 1.4; }
`;

const Hub = styled.div`
  position: absolute;
  left: 37%;
  top: 50%;
  width: 26%;
  transform: translateY(-50%);
  font-weight: 700;
  line-height: 1.2;
  text-align: center;

  img { margin: 0 auto; }
  /* The tab under it already says what links them. */
  ${narrow} { > span { display: none; } }
`;

const Account = styled.button<{ $many: boolean }>`
  position: absolute;
  width: ${wide(52, 5.2, 74)};
  height: ${wide(52, 5.2, 74)};
  margin: calc(${wide(52, 5.2, 74)} / -2);
  border-radius: 50%;
  background: ${color.brick};
  font-size: ${({ $many }) => rem($many ? 13 : 16)};
  font-weight: 700;
  overflow: hidden;
  padding: 0 2px;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: left 0.6s cubic-bezier(0.2, 0.9, 0.3, 1), top 0.6s cubic-bezier(0.2, 0.9, 0.3, 1), background-color 0.2s;

  &[aria-pressed='false'] { background: ${color.track}; box-shadow: inset 0 0 0 2px ${color.edge}; }
  &:hover { box-shadow: inset 0 0 0 3px ${color.white}; }
`;

const Reasons = styled.section`
  h2 { font-size: ${rem(19)}; font-weight: 700; }
  li { margin-top: 10px; line-height: 1.4; }
`;

/** People stay close to what links them, in two rings when there are many. Leaving someone out moves them to the edge. */
const place = (c: FraudCase, i: number, out: boolean) => {
  const angle = ((i / c.accounts.length) * 360 - 90) * (Math.PI / 180);
  const r = out ? 43 : c.accounts.length > 12 ? (i % 2 ? 26 : 39) : 34 + ((i * 3) % 6);
  return { x: 50 + r * Math.cos(angle), y: 50 + r * Math.sin(angle) };
};

function Fraud() {
  const { a } = useAdmin();
  const doing = useDo();
  const [id, setId] = useState(() => (a.cases.find((c) => !c.verdict) ?? a.cases[0]!).id);
  const [outs, setOuts] = useState<Record<string, string[]>>({});
  const c = a.cases.find((x) => x.id === id)!;
  const out = outs[id] ?? c.out;
  const inside = inCase(c, out);
  const closed = c.verdict === 'fine';
  const share = Math.round((c.money * inside.length) / c.accounts.length / 100) * 100;
  const nobody = 'You’ve left everyone out.';

  return (
    <Pair $middle>
      <Web role="group" aria-label="Accounts in this case">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="49" fill={color.card} />
          {c.accounts.map((n, i) => {
            const { x, y } = place(c, i, out.includes(n));
            return <path key={n} d={`M50 50 L${x.toFixed(1)} ${y.toFixed(1)}`} data-out={out.includes(n) || closed || undefined} />;
          })}
          <circle cx="50" cy="50" r="17" fill={color.card} />
        </svg>
        <Hub>
          <Art name={c.art} alt="" width={110} style={{ width: '62%', height: 'auto' }} />
          <span>{c.hub}</span>
        </Hub>
        {c.accounts.map((n, i) => {
          const { x, y } = place(c, i, out.includes(n));
          return (
            <Account
              key={`${id}/${n}`}
              type="button"
              $many={c.accounts.length > 12}
              aria-pressed={!out.includes(n) && !closed}
              title={n}
              aria-label={`${n}, ${closed || out.includes(n) ? 'left out' : 'in this case'}`}
              style={{ left: `${x.toFixed(1)}%`, top: `${y.toFixed(1)}%` }}
              onClick={() => {
                if (closed) return;
                setOuts({ ...outs, [id]: out.includes(n) ? out.filter((q) => q !== n) : [...out, n] });
                doing.hush();
              }}
            >
              {n}
            </Account>
          );
        })}
      </Web>
      <div>
        <Tabs aria-label="Cases">
          {a.cases.map((x) => (
            <button key={x.id} type="button" aria-pressed={x === c} onClick={() => { setId(x.id); doing.hush(); }}>
              {x.tab}
              {x.verdict && <span aria-label=", decided"> ✓</span>}
            </button>
          ))}
        </Tabs>
        <Title style={{ marginTop: 22 }}>
          {c.title[0]} <b>{c.title[1]}</b>
        </Title>
        <Half $gap="24px" style={{ marginTop: 26 }}>
          <Reasons>
            <h2 style={{ color: look }}>What we saw</h2>
            <ul>
              {c.saw.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Reasons>
          <Reasons>
            <h2 style={{ color: fine }}>What we didn’t count</h2>
            <ul>
              {c.ignored.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Reasons>
        </Half>
        <p style={{ marginTop: 26, fontSize: rem(19) }}>
          {closed ? (
            <b>This case is closed.</b>
          ) : (
            <>
              <b>{inside.length ? `${plural(inside.length, 'account')}, about ${shortMoney(share)}.` : nobody}</b> <Dim>Tap anyone who looks real to leave them out.</Dim>
            </>
          )}
        </p>
        <div style={{ margin: '10px 0 14px' }}>
          <Status said={doing.said} />
        </div>
        {!closed && (
          <Wrap>
            <Act $tone="primary" onClick={() => doing.run(judgeCase(id, 'pause', out), `Paused for ${inside.length}. They keep the money while we look.`, nobody)}>
              {c.verdict === 'pause' ? 'Pause these again' : 'Pause their payouts'}
            </Act>
            <Act style={{ minHeight: 54 }} onClick={() => doing.run(judgeCase(id, 'id', out), `We’ve asked ${plural(inside.length, 'person', 'people')} to show an ID.`, nobody)}>
              Ask for ID
            </Act>
            <Act style={{ minHeight: 54 }} onClick={() => doing.run(judgeCase(id, 'fine', out), 'Closed. Nothing changes for any of them.')}>
              They’re all fine
            </Act>
          </Wrap>
        )}
        <Soft style={{ marginTop: 18 }}>Nobody loses an account from this page. Everyone’s told why, and can ask a different person to look again.</Soft>
      </div>
    </Pair>
  );
}

export function FraudPage() {
  const { a } = useAdmin();
  return a.cases.length ? <Fraud /> : <Nothing first="Nothing looks" second="odd" text="When accounts look like they belong to one person, they come here first." />;
}
