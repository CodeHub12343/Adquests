'use client';

import { useState, type CSSProperties } from 'react';
import styled from 'styled-components';
import { Robot } from '@/features/robot/Robot';
import { shortMoney, sum } from '@/lib/money';
import { color, rem } from '@/theme';
import { Heading, Lead, Two } from './parts';
import { narrow, type } from './size';

const Kept = styled.div`
  margin-top: 30px;

  div { font-size: ${type(90, 12, 180)}; font-weight: 200; line-height: 1.1; letter-spacing: -0.06em; }
  p { margin-top: 4px; color: ${color.moneySoft}; font-size: ${rem(20)}; font-weight: 600; }
  ${narrow} { margin-top: 14px; }
`;

/** Which way the steps are turned, in degrees. */
const view = { down: 16, left: 26 };

const Space = styled.div`
  container-type: inline-size;
  width: 100%;
  max-width: 640px;
  margin: 0 auto;

  /* The robot has the empty space beside the words. */
  ${narrow} { margin-top: -64px; }
`;

const Scene = styled.div`
  position: relative;
  height: 104cqw;
  perspective: 260cqw;
  perspective-origin: 50% 40%;

  > div {
    position: absolute;
    left: 7cqw;
    right: 7cqw;
    bottom: 13cqw;
    height: 80cqw;
    transform: rotateX(-${view.down}deg) rotateY(-${view.left}deg);
    transform-style: preserve-3d;
  }
  /* The tilted layers would catch taps meant for the robot behind them. */
  div { pointer-events: none; }
  button { pointer-events: auto; }
`;

const wide = 20;
const deep = 19;
const gap = 2.4;
const tall = (step: number) => 15 + step * 11;

/** A solid block: a front, a top and the side we can see. */
const Block = styled.button<{ $lit: boolean }>`
  --face: ${({ $lit }) => ($lit ? color.money : color.raised)};
  --side: ${({ $lit }) => ($lit ? color.moneyDim : color.deep)};
  --top: ${({ $lit }) => ($lit ? color.moneySoft : color.trackIcon)};
  position: absolute;
  bottom: 0;
  width: ${wide}cqw;
  transform-style: preserve-3d;

  > span {
    position: absolute;
    inset: 0;
    transition: background-color 0.3s;
  }
  > span:nth-child(1) {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 1.8cqw 2cqw;
    background: var(--face);
    color: ${({ $lit }) => ($lit ? color.ink : color.white)};
    font-size: 3.5cqw;
    font-weight: 700;
    line-height: 1.05;
    text-align: left;
    transform: translateZ(${deep / 2}cqw);
  }
  > span:nth-child(1) b { font-size: 7cqw; font-weight: 800; letter-spacing: -0.03em; }
  > span:nth-child(2) { bottom: auto; height: ${deep}cqw; background: var(--top); outline: 1px solid var(--top); transform: translateY(-${deep / 2}cqw) rotateX(90deg); }
  > span:nth-child(3) { right: auto; width: ${deep}cqw; background: var(--side); outline: 1px solid var(--side); transform: translateX(${wide - deep / 2}cqw) rotateY(90deg); }

  @media (hover: hover) {
    &:hover { --face: ${({ $lit }) => ($lit ? color.moneySoft : color.trackIcon)}; }
  }
  &:focus-visible { outline: none; }
  &:focus-visible > span:nth-child(1) { outline: 3px solid ${color.white}; outline-offset: -6px; }
  :root[data-contrast] & > span { box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Standing = styled.div`
  position: absolute;
  left: 0;
  bottom: 0;
  transform-style: preserve-3d;
  transition: transform 0.55s cubic-bezier(0.3, 1.35, 0.5, 1);

  > * { transform-origin: 50% 92%; transform: rotateY(${view.left}deg) rotateX(${view.down}deg); }
`;

const rewards = [100, 200, 300, 400];
const steps = ['Watch', 'Answer', 'Rate', 'Say more'];
const robotSize = 40;

/** Four solid steps, one for each reward. The robot stands on the one where you'd stop. */
export function StopEarly() {
  const [last, setLast] = useState(2);
  const all = last === rewards.length - 1;
  const place = (step: number): CSSProperties => ({ left: `${step * (wide + gap)}cqw`, height: `${tall(step)}cqw` });
  const kept = shortMoney(sum(rewards.slice(0, last + 1)));

  return (
    <Two>
      <div>
        <Heading>
          Stop early,
          <br />
          <b>keep the money</b>
        </Heading>
        <Lead style={{ marginTop: 24, maxWidth: 460 }}>Take a {shortMoney(sum(rewards))} ad. Tap the step where you’d stop.</Lead>
        <Kept aria-live="polite">
          <div>{kept}</div>
          <p>{all ? 'You did it all' : 'Yours to keep if you stop here'}</p>
        </Kept>
      </div>
      <Space>
        <Scene>
          <div role="group" aria-label="Where you stop">
            {rewards.map((reward, i) => (
              <Block key={reward} type="button" aria-pressed={i === last} aria-label={`${steps[i]}, pays ${shortMoney(reward)}`} onClick={() => setLast(i)} $lit={i <= last} style={place(i)}>
                <span>
                  <b>{shortMoney(reward)}</b>
                  {steps[i]}
                </span>
                <span />
                <span />
              </Block>
            ))}
            <Standing style={{ transform: `translate3d(${last * (wide + gap) + wide / 2 - robotSize / 2}cqw, ${robotSize * 0.08 - tall(last)}cqw, 0)` }}>
              <Robot width={256} mood={all ? 'thumbsUp' : 'happy'} says={kept} style={{ width: `${robotSize}cqw`, maxWidth: 'none' }} />
            </Standing>
          </div>
        </Scene>
      </Space>
    </Two>
  );
}
