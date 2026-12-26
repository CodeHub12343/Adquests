'use client';

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import styled from 'styled-components';
import { ButtonLink } from '@/components/Button';
import { Scene, sceneText } from '@/components/Scene';
import { Title } from '@/components/Title';
import { useTerms } from '@/features/pricing/TermsProvider';
import { formatMoney, shortMoney, sum } from '@/lib/money';
import { rewardArcs } from '@/lib/ring';
import { color, fit, rem } from '@/theme';
import { SignUpStep } from './SignUpStep';

const Heading = styled(Title)`
  margin: ${fit(2, 18)} 0 ${fit(8, 24)};
  text-align: center;

  b { display: block; }
`;

const Pad = styled.div`
  position: absolute;
  inset: 0;
  border-radius: 50%;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &:active { cursor: grabbing; }
  &:focus-visible { outline-offset: 6px; }

  svg { overflow: visible; }
  circle { fill: none; }
`;

const Knob = styled.g`
  circle:first-child { fill: ${color.ink}; }
  circle + circle { fill: ${color.white}; }
  path { fill: ${color.switchOn}; stroke: ${color.switchOn}; stroke-width: 3; stroke-linejoin: round; }
`;

const Kept = styled.div`
  position: absolute;
  left: 40px;
  right: 40px;
  top: 84px;
  text-align: center;
  pointer-events: none;

  b { display: block; color: ${color.moneySoft}; font-size: ${rem(66)}; font-weight: 200; line-height: 1; letter-spacing: -0.05em; }
  p { margin-top: 8px; font-size: ${sceneText(17, 14)}; font-weight: 500; line-height: 1.3; text-wrap: balance; }
`;

const Tip = styled.p`
  margin: ${fit(8, 12)} 0 ${fit(12, 20)};
  color: ${color.textDim};
  font-size: ${rem(16)};
  text-align: center;
  text-wrap: balance;
`;

const Facts = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: ${fit(8, 16)} 14px;
  margin: 0 4px;
  font-size: ${rem(16)};
  line-height: 1.35;

  dt { font-size: ${rem(40)}; font-weight: 200; line-height: 1; letter-spacing: -0.05em; }
`;

const Honest = styled.p`
  margin: ${fit(10, 20)} 4px ${fit(12, 20)};
  color: ${color.textDim};
  font-size: ${rem(15)};
  line-height: 1.35;
`;

const Go = styled(ButtonLink)`
  flex: none;
  margin-top: auto;
`;

const rewards = [100, 200, 300, 400];
/** Where each reward starts on the ring, in degrees from the top. */
const arcs = rewardArcs(rewards).map(({ length, rotate }) => ({ length, from: rotate + 90 }));
const lowest = 5;
const highest = 355;


export function PayScreen() {
  const { first } = useTerms();
  const [angle, setAngle] = useState(206);
  const [used, setUsed] = useState(false);
  const holding = useRef(false);

  const done = arcs.filter((a) => angle >= a.from + a.length - 1).length;
  const kept = formatMoney(sum(rewards.slice(0, done)));
  const says = done === rewards.length ? 'You finished. All of it is yours.' : done === 0 ? 'Watch to the end for your first dollar.' : 'is yours if you stop here';

  const follow = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2;
    const y = e.clientY - box.top - box.height / 2;
    const pointed = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
    setUsed(true);
    // Stops at the top instead of jumping from full to empty.
    setAngle((now) => (now > 270 && pointed < 90 ? highest : now < 90 && pointed > 270 ? lowest : Math.max(lowest, Math.min(highest, pointed))));
  };

  const key = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const last = arcs[Math.max(0, Math.min(rewards.length, done + by)) - 1];
    setUsed(true);
    setAngle(last ? last.from + last.length : lowest);
  };

  return (
    <SignUpStep step="/register/pay">
      <Heading $size={30}>
        Stop when you like. <b>Keep what you earn.</b>
      </Heading>
      <Scene width={300} height={300} min={0.62}>
        <Pad
          role="slider"
          tabIndex={0}
          aria-label="How far through the ad you get"
          aria-valuemin={0}
          aria-valuemax={rewards.length}
          aria-valuenow={done}
          aria-valuetext={`${kept}. ${says}`}
          onPointerDown={(e) => {
            holding.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            follow(e);
          }}
          onPointerMove={(e) => holding.current && follow(e)}
          onPointerUp={() => (holding.current = false)}
          onPointerCancel={() => (holding.current = false)}
          onKeyDown={key}
        >
          <svg width="300" height="300" viewBox="0 0 300 300" aria-hidden="true">
            {arcs.map(({ from, length }, i) => {
              const filled = i < done ? length : Math.max(0, Math.min(length, angle - from));
              const ring = { cx: 150, cy: 150, r: 132, pathLength: 360, strokeWidth: 13, strokeLinecap: 'round', transform: `rotate(${from - 90} 150 150)` } as const;
              return (
                <g key={from}>
                  <circle {...ring} stroke={color.trackArc} strokeDasharray={`${length} 360`} />
                  {filled > 0.5 && <circle {...ring} stroke={i < done ? color.money : color.sky} strokeDasharray={`${filled.toFixed(1)} 360`} style={{ filter: i < done ? 'none' : 'none' }} />}
                </g>
              );
            })}
            <Knob transform={`rotate(${angle.toFixed(1)} 150 150)`}>
              <circle cx="150" cy="18" r="24" />
              <circle cx="150" cy="18" r="21" />
              <path d="M145 10.5 L156 18 L145 25.5 Z" transform={`rotate(${(-angle).toFixed(1)} 150 18)`} />
            </Knob>
          </svg>
          <Kept>
            <b>{kept}</b>
            <p aria-live="polite">{says}</p>
          </Kept>
        </Pad>
      </Scene>
      <Tip>{used ? 'An example: a $10 ad with 4 rewards' : 'Drag the white button round the ring'}</Tip>
      <Facts>
        <dt>{shortMoney(first)}</dt>
        <dd>opens your first withdrawal. After that, smaller is fine.</dd>
        <dt>$0</dt>
        <dd>is what you pay us. Not to join, and not to get your money.</dd>
      </Facts>
      <Honest>Earnings depend on your rank and which ads are running.</Honest>
      <Go href="/register/agree">Got it</Go>
    </SignUpStep>
  );
}
