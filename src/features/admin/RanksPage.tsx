'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { ranks } from '@/data/ranks';
import { Figure, Main, Panel, rule, Soft, Subtitle, Title } from '@/features/portal/parts';
import { narrow, type } from '@/features/site/size';
import { shortMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { Dim, SecondYes, Slide, useDraft } from './parts';

/** SAMPLE: how many people have each badge. */
const having = [21_400, 13_900, 8100, 3600, 1040, 160];
const rough = (n: number) => (Math.round(n / 10) * 10).toLocaleString('en-US');

const Badges = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  margin-top: 20px;

  button { display: flex; flex-direction: column; align-items: center; line-height: 1.3; }
  img { transform: scale(0.74); transition: transform 0.3s cubic-bezier(0.2, 0.9, 0.3, 1); }
  button[aria-pressed='true'] img { transform: scale(1.12); }
  /* A dot on the line they climb along. Each badge draws the line to the next. */
  i { position: relative; width: 100%; height: 18px; margin: 24px 0 8px; }
  i::before { content: ''; position: absolute; left: 50%; top: 6px; width: 100%; height: 6px; background: ${color.track}; }
  button:last-child i::before { display: none; }
  i::after { content: ''; position: absolute; z-index: 1; left: calc(50% - 9px); width: 18px; height: 18px; border-radius: 50%; background: ${color.white}; }
  button[aria-pressed='true'] i::after { background: ${color.money}; }
  b { font-size: ${rem(17)}; }
  ${narrow} {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
    i { display: none; }
  }
`;

const Weight = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 70px;
  gap: 0 16px;
  align-items: center;
  padding: 12px 0;
  border-top: 1.5px solid ${rule};

  label { display: flex; align-items: center; gap: 12px; font-size: ${rem(18)}; font-weight: 700; line-height: 1.25; }
  i { flex: none; width: 14px; height: 14px; border-radius: 5px; }
  > b { font-size: ${rem(22)}; text-align: right; }
  input { grid-column: 1 / -1; }
`;

/** The same five colours as the books, checked together in this order. */
const tints = ['#5BA4D8', '#C98A00', '#9C82E0', '#E0603C', '#2FA884'];
const madeOf = ['Finishing what they start', 'Getting questions right', 'Answering with some thought', 'Being a real, honest account', 'Extra skills, if they add any'];

export function RanksPage() {
  const d = useDraft('ranks');
  const [i, setI] = useState(3);
  const { scores, weights } = d.draft;
  const rank = ranks[i]!;
  const was = d.live.scores[i]!;
  const moved = scores[i]! - was;
  const each = having[i]! / Math.max(4, (d.live.scores[i + 1] ?? 101) - was);
  const effect = !i
    ? 'Everybody starts here, so this stays at 0.'
    : !moved
      ? `About ${having[i]!.toLocaleString('en-US')} people have this badge now.`
      : moved > 0
        ? `About ${rough(moved * each)} people would drop to ${ranks[i - 1]!.name}. They’d be told before it starts.`
        : `About ${rough(-moved * each)} people would move up to ${rank.name}.`;

  const setScore = (v: number) => {
    if (!i) return;
    const low = scores[i - 1]! + 1;
    const high = (scores[i + 1] ?? 101) - 1;
    d.change({ scores: scores.map((x, k) => (k === i ? Math.max(low, Math.min(high, v)) : x)) });
  };

  return (
    <>
      <Title>
        How people <b>move up</b>
      </Title>
      <Soft style={{ maxWidth: 620, marginTop: 12 }}>Everyone has a score out of 100. Reach a badge’s number and it’s yours.</Soft>
      <Badges role="group" aria-label="Badges">
        {ranks.map((r, k) => (
          <button key={r.name} type="button" aria-pressed={k === i} onClick={() => setI(k)}>
            <Art name={r.art} alt="" width={100} style={{ height: 110, objectFit: 'contain' }} />
            <i aria-hidden="true" />
            <b>{r.name}</b>
            <span>{scores[k]}</span>
          </button>
        ))}
      </Badges>
      <Main style={{ marginTop: 50 }}>
        <Panel as="section" $fill={color.raised} style={{ alignSelf: 'start' }}>
          <Subtitle>
            <b>{rank.name}</b>
          </Subtitle>
          <p style={{ marginTop: 8, fontSize: rem(19) }}>
            Ads worth {shortMoney(rank.from)} to {shortMoney(rank.to)}
          </p>
          <Dim as="p">{rank.what}</Dim>
          <p style={{ marginTop: 20, fontWeight: 700 }}>Starts at a score of</p>
          <Figure $size={type(72, 8, 116)} aria-live="polite">
            {scores[i]}
          </Figure>
          <Slide aria-label={`Score needed for ${rank.name}`} min={0} max={100} value={scores[i]!} disabled={!i || !!d.waiting} onChange={setScore} />
          <p style={{ minHeight: '3em', marginTop: 10, fontSize: rem(19) }}>{effect}</p>
        </Panel>
        <section>
          <Subtitle>
            What the score is <b>made of</b>
          </Subtitle>
          <div aria-hidden="true" style={{ display: 'flex', gap: 3, height: 40, margin: '18px 0 14px' }}>
            {weights.map((w, k) => w > 0 && <div key={k} style={{ flex: `${w} 1 0`, borderRadius: 10, background: tints[k], transition: 'flex-grow 0.3s' }} />)}
          </div>
          {weights.map((w, k) => (
            <Weight key={madeOf[k]}>
              <label htmlFor={`part-${k}`}>
                <i style={{ background: tints[k] }} />
                {madeOf[k]}
              </label>
              <b>{w}%</b>
              <Slide id={`part-${k}`} min={0} max={60} step={5} value={w} disabled={!!d.waiting} aria-valuetext={`${w}%`} onChange={(v) => d.change({ weights: weights.map((x, j) => (j === k ? v : x)) })} />
            </Weight>
          ))}
        </section>
      </Main>
      <SecondYes part="ranks" draft={d}>
        Good reviews never raise a score, and bad ones never lower it. Nobody drops a rank in the middle of an ad.
      </SecondYes>
    </>
  );
}
