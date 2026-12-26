'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Act, Figure, Head, Soft, Tabs, Title, Wrap } from '@/features/portal/parts';
import { narrow, type, wide } from '@/features/site/size';
import { shortMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { judgeId } from './commands';
import { Dim, Mark, Nothing, Pair, Status } from './parts';
import type { Verdict } from './types';
import { useAdmin, useDo } from './useAdmin';
import { rule } from '@/features/portal/parts';

/** The two photos lean towards each other, and straighten up when you look closer. */
const Photos = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: ${wide(10, 1.8, 26)};
  perspective: 1800px;

  > div { position: relative; min-height: ${wide(210, 22, 330)}; border-radius: 34px; overflow: hidden; transition: transform 0.5s cubic-bezier(0.2, 0.9, 0.3, 1); }
  > div:first-child { transform: rotateY(9deg); }
  > div:last-child { transform: rotateY(-11deg); }
  &:hover > div { transform: none; }
  ${narrow} { > div:first-child, > div:last-child { border-radius: 24px; transform: none; } }
  @media (prefers-reduced-motion: reduce) { > div:first-child, > div:last-child { transform: none; } }
  :root[data-calm] & > div { transform: none; }
`;

const Card = styled.div`
  padding: 6% 6%;
  background: ${color.shell};
  color: ${color.ink};
  font-size: ${rem(15)};

  dl { display: grid; gap: 8px; }
  dt { line-height: 1.2; }
  dd { font-size: ${type(16, 1.5, 21)}; font-weight: 700; line-height: 1.15; overflow-wrap: anywhere; }
  > div { display: grid; grid-template-columns: 36% minmax(0, 1fr); gap: 7%; margin-top: 8%; align-items: start; }
  svg { width: 100%; border-radius: 16px; }
`;

const Compare = styled.div`
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) minmax(0, 1fr) 34px;
  gap: 16px;
  align-items: center;
  min-height: 64px;
  border-top: 1.5px solid ${rule};
  font-size: ${rem(18)};

  ${narrow} {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 34px;
    gap: 2px 12px;
    padding: 10px 0;
    > *:first-child { grid-column: 1 / -1; }
  }
`;

const Shape = ({ x, y, r, fill, label, back }: { x: number; y: number; r: number; fill: string; label: string; back?: string }) => (
  <svg viewBox="0 0 100 120" role="img" aria-label={label} preserveAspectRatio="xMidYMax meet" style={{ background: back }}>
    <circle cx={x} cy={y} r={r} fill={fill} />
    <path d={`M${x - 42} 120 C${x - 38} 88 ${x - 18} 76 ${x} 76 C${x + 18} 76 ${x + 38} 88 ${x + 42} 120 Z`} fill={fill} />
  </svg>
);

const backs = [color.coral, color.sky, color.lilac, color.money];

function IdChecks() {
  const { a } = useAdmin();
  const doing = useDo();
  const [id, setId] = useState(() => (a.ids.find((x) => !x.verdict) ?? a.ids[0]!).id);
  const c = a.ids.find((x) => x.id === id)!;
  const left = a.ids.filter((x) => !x.verdict).length;
  const { card, account } = c;

  const decide = (verdict: Verdict) => () => {
    const text = { yes: `${c.name} is approved, and the money’s ready to send.`, more: `We’ve asked ${c.name} for a new photo, and sent some tips.`, no: `${c.name} is refused. We’ve said why and how to appeal.` }[verdict];
    if (!doing.run(judgeId(c.id, verdict), text, `${c.name}’s ID is already decided.`)) return;
    const next = a.ids.find((x) => !x.verdict && x.id !== c.id);
    if (next) setId(next.id);
  };

  const rows = [
    { name: 'Name', one: `ID says ${card.name}`, two: `Account says ${account.name}`, ok: card.name === account.name },
    { name: 'Birthday', one: `ID says ${card.born}`, two: `Account says ${account.born}`, ok: card.born === account.born },
    { name: 'Runs out', one: card.ends, two: card.ended ? 'It’s out of date' : 'Still good', ok: !card.ended },
  ];

  return (
    <>
      <Head>
        <Title>
          {left ? 'Is this' : 'All'} <b>{left ? 'the same person?' : 'checked'}</b>
        </Title>
        <Tabs aria-label="Waiting">
          {a.ids.map((x) => (
            <button key={x.id} type="button" aria-pressed={x === c} onClick={() => { setId(x.id); doing.hush(); }}>
              {x.name}
              {x.verdict && <span aria-label=", decided"> ✓</span>}
            </button>
          ))}
        </Tabs>
      </Head>
      <Pair $middle style={{ marginTop: 34 }}>
        <Photos>
          <Card>
            <b>{c.document}</b>
            <div>
              <Shape x={50} y={48} r={21} fill={color.ink} label="Photo on the ID" back={backs[a.ids.indexOf(c) % backs.length]} />
              <dl>
                <div>
                  <dt>Name</dt>
                  <dd>{card.name}</dd>
                </div>
                <div>
                  <dt>Born</dt>
                  <dd>{card.born}</dd>
                </div>
                <div>
                  <dt>Runs out</dt>
                  <dd>{card.ends}</dd>
                </div>
              </dl>
            </div>
          </Card>
          <div style={{ display: 'flex', flexDirection: 'column', background: color.raised }}>
            <b style={{ padding: '14px 8px 6px', fontSize: rem(15), textAlign: 'center' }}>Taken today</b>
            <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'flex-end' }}>
              <Shape x={c.lean} y={46} r={23} fill={color.shell} label="Photo taken today" />
            </div>
          </div>
        </Photos>
        <div aria-live="polite">
          <Dim as="p">First withdrawal, {shortMoney(c.amount)}</Dim>
          <Figure $size={type(68, 8, 116)} style={{ marginTop: 6 }}>
            {c.match}%
          </Figure>
          <p style={{ marginTop: 6, fontSize: rem(21), fontWeight: 600 }}>{c.say}</p>
          <Soft style={{ maxWidth: 460, marginTop: 8 }}>That’s only the computer’s guess. It can be wrong about lighting, age and skin color, so look for yourself.</Soft>
        </div>
      </Pair>
      <div style={{ marginTop: 40 }}>
        {rows.map((r) => (
          <Compare key={r.name}>
            <Dim>{r.name}</Dim>
            <b>{r.one}</b>
            <span>{r.two}</span>
            <Mark ok={r.ok} label={r.ok ? 'Matches' : 'Look closer'} />
          </Compare>
        ))}
      </div>
      <Head style={{ marginTop: 26 }}>
        <div style={{ flex: '1 1 320px' }}>
          <Status said={doing.said} />
        </div>
        <Wrap>
          <Act $tone="primary" onClick={decide('yes')}>
            Same person
          </Act>
          <Act style={{ minHeight: 54 }} onClick={decide('more')}>
            Ask for a new photo
          </Act>
          <Act style={{ minHeight: 54 }} onClick={decide('no')}>
            Not the same person
          </Act>
        </Wrap>
      </Head>
    </>
  );
}

export function IdChecksPage() {
  const { a } = useAdmin();
  return a.ids.length ? <IdChecks /> : <Nothing first="No IDs" second="to look at" text="The ones the computer isn’t sure about come here." />;
}
