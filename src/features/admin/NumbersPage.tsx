'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Act, Figure, Soft, Tabs, Title, Wrap } from '@/features/portal/parts';
import { narrow, typeToFit, wide } from '@/features/site/size';
import { toCsv } from '@/lib/csv';
import { toDay } from '@/lib/dates';
import { download } from '@/lib/download';
import { color, rem } from '@/theme';
import { weekName, written, type NumberGroup } from './numbers';
import { Dim, Row, useIntoView } from './parts';

const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 8fr);
  gap: ${wide(28, 4.2, 72)};
  align-items: start;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

const Plot = styled.div`
  position: relative;
  height: 300px;
  margin: 60px 4.5% 0;

  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  svg path { vector-effect: non-scaling-stroke; }
  > i { position: absolute; width: 18px; height: 18px; margin: -9px; border-radius: 50%; background: ${color.money}; box-shadow: 0 0 0 3px ${color.ground}; pointer-events: none; }
  > b {
    position: absolute;
    padding: 4px 14px;
    border-radius: 16px;
    background: ${color.white};
    color: ${color.ink};
    white-space: nowrap;
    transform: translate(-50%, -52px);
    pointer-events: none;
  }
`;

const Weeks = styled.div`
  position: absolute;
  inset: 0 -4.5%;
  display: flex;

  button { flex: 1; min-width: 0; border-radius: 12px; }
`;

/** Real numbers, counted from our own records. A test copy shows made-up ones. */
export function Numbers({ numbers }: { numbers: NumberGroup[] }) {
  const [tab, setTab] = useState(0);
  const [name, setName] = useState(numbers[0]!.list[2]?.name ?? '');
  const [week, setWeek] = useState(11);
  const [saved, setSaved] = useState(false);
  const { list } = numbers[tab]!;
  const details = useIntoView<HTMLDivElement>(name);
  const n = list.find((x) => x.name === name) ?? list[0]!;
  const values = n.weeks;
  const latest = values.at(-1) ?? null;
  const known = values.filter((v) => v !== null);
  const [low, high] = [Math.min(...known), Math.max(...known)];
  const heights = values.map((v) => (v === null ? null : high === low ? 160 : 260 - ((v - low) / (high - low)) * 200));
  const points = heights.flatMap((y, i) => (y === null ? [] : [{ x: i * 100, y }]));
  const line = points.map(({ x, y }) => `${x} ${y.toFixed(1)}`).join(' L');
  const height = heights[week] ?? null;
  const at = (week / 11) * 100;

  const save = () => {
    const rows = numbers.flatMap((g) => g.list.map((x) => [g.name, x.name, ...x.weeks.map((v) => written(x, v)), x.say]));
    download(`numbers-${toDay(new Date())}.csv`, 'text/csv', toCsv([['About', 'Number', ...n.weeks.map((_, i) => weekName(i)), 'What it means'], ...rows]));
    setSaved(true);
  };

  return (
    <Columns>
      <div>
        <Title>
          How are we <b>doing?</b>
        </Title>
        <Tabs aria-label="About" style={{ marginTop: 20 }}>
          {numbers.map((g, i) => (
            <button key={g.name} type="button" aria-pressed={i === tab} onClick={() => { setTab(i); setName(numbers[i]!.list[0]!.name); setWeek(11); }}>
              {g.name}
            </button>
          ))}
        </Tabs>
        <div style={{ marginTop: 18 }}>
          {list.map((x) => (
            <Row key={x.name} type="button" aria-pressed={x === n} style={{ minHeight: 68 }} onClick={() => { setName(x.name); setWeek(11); }}>
              <span>
                <strong style={{ fontSize: rem(18), fontWeight: x === n ? 800 : 500 }}>{x.name}</strong>
              </span>
              <Figure as="span" $size={rem(30)} style={{ flex: 'none' }}>
                {written(x, x.weeks.at(-1) ?? null)}
              </Figure>
            </Row>
          ))}
        </div>
      </div>
      <div ref={details}>
        <Figure $size={typeToFit(written(n, latest), 7, 72, 9.4, 140)} aria-live="polite">
          {written(n, latest)}
        </Figure>
        <p style={{ maxWidth: 640, marginTop: 10, fontSize: rem(21), lineHeight: 1.35 }}>
          <b>{n.name}.</b> {n.say}
        </p>
        {points.length < 2 ? (
          <Dim as="p" style={{ margin: '40px 0 0', fontSize: rem(18) }}>{latest === null ? 'There’s nothing to count yet.' : 'This one shows today only.'}</Dim>
        ) : (
          <>
        <Plot>
          <svg viewBox="0 0 1100 300" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 299 H1100" stroke={color.edge} strokeWidth="1.5" />
            <path d={`M${points[0]!.x} 299 L${line} L${points.at(-1)!.x} 299 Z`} fill={color.card} />
            {height !== null && <path d={`M${week * 100} ${height} V299`} stroke={color.edge} strokeWidth="1.5" strokeDasharray="4 5" />}
            <path d={`M${line}`} fill="none" stroke={color.bar} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          {height !== null && <i style={{ left: `${at}%`, top: height }} />}
          <b style={{ left: `${Math.max(9, Math.min(91, at))}%`, top: height ?? 200 }}>{written(n, values[week] ?? null)}</b>
          <Weeks role="group" aria-label="Weeks">
            {values.map((v, i) => (
              <button key={i} type="button" aria-label={`${weekName(i)}, ${written(n, v)}`} aria-pressed={i === week} onPointerEnter={() => setWeek(i)} onFocus={() => setWeek(i)} onClick={() => setWeek(i)} />
            ))}
          </Weeks>
        </Plot>
        <Dim as="p" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, margin: '12px 2% 0' }}>
          <span>11 weeks ago</span>
          <span>{week > 0 && week < 11 && weekName(week)}</span>
          <span>This week</span>
        </Dim>
          </>
        )}
        <Wrap style={{ marginTop: 34 }}>
          <Act onClick={save}>
            <span role="status">{saved ? 'Saved' : 'Save them all'}</span>
          </Act>
          <Soft>Every number and every week, as a spreadsheet.</Soft>
        </Wrap>
      </div>
    </Columns>
  );
}
