'use client';

import styled from 'styled-components';
import type { Cents } from '@/lib/money';
import { rewardArcs, type Arc } from '@/lib/ring';
import { color } from '@/theme';

const dash = (length: number) => `${length.toFixed(1)} 360`;
const place = ({ rotate }: Arc) => `rotate(${rotate} 100 100)`;

const Svg = styled.svg`
  width: 100%;
  height: 100%;

  circle { fill: none; }
`;

const OfferArc = styled.circle<{ $on: boolean }>`
  stroke: ${({ $on }) => ($on ? color.money : color.arcIdle)};
  stroke-width: ${({ $on }) => ($on ? 11 : 6)};
  stroke-linecap: round;
  filter: ${({ $on }) => ($on ? 'none' : 'none')};
  transition: stroke 0.35s, stroke-width 0.35s;
`;

/** All the rewards an ad offers, with one lit up. */
export function OfferRing({ rewards, picked }: { rewards: readonly Cents[]; picked: number }) {
  return (
    <Svg viewBox="0 0 200 200" aria-hidden="true">
      {rewardArcs(rewards).map((arc, i) => (
        <OfferArc key={arc.rotate} $on={i === picked} cx="100" cy="100" r="88" pathLength={360} strokeDasharray={dash(arc.length)} transform={place(arc)} />
      ))}
    </Svg>
  );
}

const Slice = styled.svg`
  flex: none;

  circle { fill: none; stroke: ${color.trackIcon}; stroke-width: 22; }
  circle + circle { stroke: ${color.money}; }
`;

/** A small picture of how much of the ring one reward takes up. */
export function RewardSlice({ rewards, index }: { rewards: readonly Cents[]; index: number }) {
  const arc = rewardArcs(rewards)[index];
  return (
    <Slice width="28" height="28" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="82" />
      {arc && <circle cx="100" cy="100" r="82" pathLength={360} strokeDasharray={dash(arc.length)} transform={place(arc)} />}
    </Slice>
  );
}

const Track = styled.circle`
  stroke: ${color.trackArc};
  stroke-width: 9;
  stroke-linecap: round;
`;

const Fill = styled(Track)`
  stroke: ${color.money};
  transition: stroke-dasharray 0.8s cubic-bezier(0.3, 0.9, 0.3, 1);
`;

type EarnedProps = {
  rewards: readonly Cents[];
  done: number;
  /** How much of the first reward has filled while the ad plays, from 0 to 1. */
  watched: number;
};

/** The rewards earned so far. The first one fills as the ad plays. */
export function EarnedRing({ rewards, done, watched }: EarnedProps) {
  return (
    <Svg viewBox="0 0 200 200" role="img" aria-label={`${done} of ${rewards.length} ${rewards.length === 1 ? 'reward' : 'rewards'} earned`}>
      {rewardArcs(rewards).map((arc, i) => {
        const share = done > i ? 1 : i === 0 ? watched : 0;
        return (
          <g key={arc.rotate}>
            <Track cx="100" cy="100" r="88" pathLength={360} strokeDasharray={dash(arc.length)} transform={place(arc)} />
            <Fill
              cx="100"
              cy="100"
              r="88"
              pathLength={360}
              strokeDasharray={dash(Math.max(0.1, arc.length * share))}
              transform={place(arc)}
              style={{ opacity: share > 0.02 ? 1 : 0 }}
            />
          </g>
        );
      })}
    </Svg>
  );
}
