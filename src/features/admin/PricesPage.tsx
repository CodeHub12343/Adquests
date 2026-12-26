'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { BigSwitch, Figure, Half, Label, Main, Panel, Soft, Subtitle, Title } from '@/features/portal/parts';
import { rewardByLength } from '@/features/pricing/bill';
import { narrow, type } from '@/features/site/size';
import { formatMoney, shortMoney, type Cents } from '@/lib/money';
import { color, rem } from '@/theme';
import { Dim, fine, Line, look, SecondYes, Select, Slide, Stepper, useDraft } from './parts';
import { discountSteps, lengthOutOfOrder } from './rules';
import type { DiscountFor } from './types';

const examples: Cents[] = [50, 100, 250, 300, 500, 1000, 2500, 5000, 10_000];

const Bars = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
  align-items: end;
  height: 300px;

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 14px 0 12px;
    border-radius: 24px 24px 14px 14px;
    background: ${color.slate};
    line-height: 1.1;
    transition: height 0.3s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  button[aria-pressed='true'] { background: ${color.money}; color: ${color.ink}; }
  b { font-size: ${rem(18)}; }
  span { font-size: ${rem(15)}; font-weight: 600; }
  span i { display: block; font-size: ${rem(26)}; font-style: normal; font-weight: 300; }
  :root[data-contrast] & button { box-shadow: inset 0 0 0 1.5px #fff; }
  ${narrow} { gap: 5px; b { font-size: ${rem(15)}; } }
`;

const Steps = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 130px;
  margin-top: 16px;

  span { flex: 1; padding-top: 6px; border-radius: 12px; background: ${color.slate}; font-weight: 700; text-align: center; }
`;

const out = [
  { key: 'first', name: 'First withdrawal', text: 'The least someone can take out the first time', by: 2500, min: 2500, max: 20_000 },
  { key: 'later', name: 'After that', text: 'The least they can take out from then on', by: 500, min: 500, max: 5000 },
  { key: 'bonus', name: 'Friend bonus', text: 'For each of the two friends', by: 100, min: 0, max: 2000 },
] as const;

export function PricesPage() {
  const d = useDraft('prices');
  const { fee, lengths, discount } = d.draft;
  const [ex, setEx] = useState(4);
  const [i, setI] = useState(5);
  const [who, setWho] = useState<DiscountFor | ''>(discount ?? '');
  const [tried, setTried] = useState(false);
  const earns = examples[ex]!;
  const ours = Math.round((earns * fee) / 100);
  const late = lengthOutOfOrder(lengths);
  const seconds = rewardByLength[i]!.seconds;
  const locked = !!d.waiting;

  return (
    <>
      <Main $middle>
        <div>
          <Title>
            What we <b>charge</b>
          </Title>
          <Soft style={{ maxWidth: 520, marginTop: 12 }}>We add this on top of what people earn. It never comes out of anyone’s reward.</Soft>
          <Figure $size={type(104, 14, 204)} aria-live="polite" style={{ marginTop: 18 }}>
            {fee}%
          </Figure>
          <Slide aria-label="Our fee" aria-valuetext={`${fee}%`} min={10} max={40} value={fee} disabled={locked} onChange={(v) => d.change({ fee: v })} />
        </div>
        <Panel $fill={color.raised}>
          <label htmlFor="example" style={{ fontWeight: 700 }}>
            If somebody earns
          </label>
          <Figure $size={type(50, 5.2, 76)} style={{ color: color.moneySoft }}>
            {formatMoney(earns)}
          </Figure>
          <Slide id="example" aria-valuetext={formatMoney(earns)} min={0} max={examples.length - 1} value={ex} onChange={setEx} />
          <Half $gap="20px" style={{ marginTop: 20 }}>
            <div>
              <Dim>We get</Dim>
              <Figure $size={rem(44)}>{formatMoney(ours)}</Figure>
            </div>
            <div>
              <Dim>The business pays</Dim>
              <Figure $size={rem(44)}>{formatMoney(earns + ours)}</Figure>
            </div>
          </Half>
          <p style={{ marginTop: 18 }}>{ours < 30 ? 'Card fees could eat all of that. Tiny rewards only work when a business adds money in larger amounts.' : `Card fees, video, AI and staff still come out of our ${formatMoney(ours)}.`}</p>
        </Panel>
      </Main>

      <section style={{ marginTop: 64 }}>
        <Subtitle>
          Pay we suggest <b>for each length</b>
        </Subtitle>
        <Soft style={{ marginTop: 8 }}>Longer ads pay more. A business can still pick its own number.</Soft>
        <Main style={{ marginTop: 26, alignItems: 'end' }}>
          <Bars role="group" aria-label="Length">
            {lengths.map((v, k) => (
              <button key={k} type="button" aria-pressed={k === i} aria-label={`${rewardByLength[k]!.seconds} seconds, ${formatMoney(v)}`} style={{ height: `${32 + (v / 1500) * 66}%` }} onClick={() => setI(k)}>
                <b>{shortMoney(v)}</b>
                <span>
                  <i>{rewardByLength[k]!.seconds}</i>sec
                </span>
              </button>
            ))}
          </Bars>
          <div>
            <label htmlFor="length-pay" style={{ fontSize: rem(20), fontWeight: 700 }}>
              {seconds}-second ads
            </label>
            <Figure $size={type(60, 6.6, 94)} aria-live="polite">
              {formatMoney(lengths[i]!)}
            </Figure>
            <Slide id="length-pay" aria-valuetext={formatMoney(lengths[i]!)} min={25} max={1500} step={25} value={lengths[i]!} disabled={locked} onChange={(v) => d.change({ lengths: lengths.map((x, k) => (k === i ? v : x)) })} />
            <p style={{ minHeight: '1.5em', marginTop: 6, fontWeight: 600, color: late > 0 ? look : fine }}>{late > 0 ? `${rewardByLength[late]!.seconds} seconds should pay more than ${rewardByLength[late - 1]!.seconds}.` : 'Each length pays more than the one before.'}</p>
          </div>
        </Main>
      </section>

      <Half style={{ alignItems: 'start', marginTop: 64 }}>
        <section>
          <Subtitle style={{ marginBottom: 14 }}>
            Taking <b>money out</b>
          </Subtitle>
          {out.map((o) => {
            const v = d.draft[o.key];
            return (
              <Line key={o.key}>
                <span className="words">
                  <strong>{o.name}</strong>
                  <Dim>{o.text}</Dim>
                </span>
                <Stepper name={o.name} value={shortMoney(v)} onLess={() => d.change({ [o.key]: Math.max(o.min, v - o.by) })} onMore={() => d.change({ [o.key]: Math.min(o.max, v + o.by) })} />
              </Line>
            );
          })}
        </section>
        <Panel as="section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <Subtitle>
              The 25% to 10% <b>discount</b>
            </Subtitle>
            <BigSwitch on={discount !== null} label="Discount" onChange={(on) => { if (!who) return setTried(true); d.change({ discount: on ? who : null }); }} />
          </div>
          <Label style={{ marginTop: 18 }}>
            Who gets it?
            <Select
              value={who}
              disabled={locked}
              onChange={(e) => {
                const next = e.target.value as DiscountFor | '';
                setWho(next);
                setTried(false);
                if (discount !== null) d.change({ discount: next || null });
              }}
            >
              <option value="">Not decided yet</option>
              <option value="spend">Businesses that spend more</option>
              <option value="run">Businesses that run more campaigns</option>
              <option value="rank">Businesses whose people rank higher</option>
            </Select>
          </Label>
          <p role="status" style={{ marginTop: 14, fontWeight: 600, color: discount ? fine : tried ? look : color.textSoft }}>
            {discount ? `Six steps, from ${fee}% down to 10%.` : who ? 'Ready to switch on.' : 'It stays off until someone decides who it’s for.'}
          </p>
          {discount && (
            <Steps>
              {discountSteps(fee).map((v, k) => (
                <span key={k} style={{ height: `${(v / 40) * 100 + 24}%`, maxHeight: '100%' }}>
                  {v}%
                </span>
              ))}
            </Steps>
          )}
        </Panel>
      </Half>
      <SecondYes part="prices" draft={d}>
        New prices only touch campaigns that haven’t started. Nobody’s reward changes after they press play.
      </SecondYes>
    </>
  );
}
