'use client';

import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import styled from 'styled-components';
import { Scene, sceneText } from '@/components/Scene';
import { color } from '@/theme';
import { hourName, moveQuiet, quietLength, type Quiet } from './settings';

const middle = 120;
const radius = 100;

/** Midnight is at the top, and the day goes round clockwise. */
const spot = (hour: number) => {
  const turn = ((hour * 15 - 90) * Math.PI) / 180;
  return { x: middle + radius * Math.cos(turn), y: middle + radius * Math.sin(turn) };
};

const Ring = styled.div`
  position: absolute;
  inset: 0;

  svg { overflow: visible; fill: none; stroke-linecap: round; }
  circle { stroke: ${color.trackIcon}; stroke-width: 22; }
  .night { stroke: ${color.money}; stroke-width: 22; }
  .hour { stroke: ${color.edge}; stroke-width: 2; }
`;

/** Much bigger than it looks, so it's still a full-size target when the ring shrinks on small phones. */
const Handle = styled.button`
  position: absolute;
  width: 62px;
  height: 62px;
  margin: -31px 0 0 -31px;
  border-radius: 50%;
  cursor: grab;
  touch-action: none;

  &:active { cursor: grabbing; }

  span { display: block; width: 34px; height: 34px; margin: 0 auto; border-radius: 50%; background: ${color.white}; box-shadow: none; }
`;

const Words = styled.div`
  position: absolute;
  inset: 78px 40px auto;
  color: ${color.textSoft};
  font-size: ${sceneText(15)};
  text-align: center;
  pointer-events: none;

  strong { display: block; color: ${color.white}; font-size: ${sceneText(25, 18)}; line-height: 1.2; white-space: nowrap; }
  b { color: ${color.white}; }
`;

const ends = [
  { end: 'from', label: 'Quiet hours start' },
  { end: 'until', label: 'Quiet hours end' },
] as const;

type Props = { quiet: Quiet; onChange: (quiet: Quiet) => void };

/** A day drawn as a ring. Drag either end of the bright part, or use the arrow keys. */
export function QuietRing({ quiet, onChange }: Props) {
  const ring = useRef<HTMLDivElement>(null);
  const held = useRef<keyof Quiet | null>(null);
  const from = spot(quiet.from);
  const until = spot(quiet.until);

  const drag = (e: PointerEvent) => {
    if (!held.current || !ring.current) return;
    const box = ring.current.getBoundingClientRect();
    const turn = Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2);
    onChange(moveQuiet(quiet, held.current, Math.round(((turn * 180) / Math.PI + 90) / 15)));
  };

  const press = (end: keyof Quiet) => (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    onChange(moveQuiet(quiet, end, quiet[end] + by));
  };

  return (
    <Scene width={240} height={240} min={0.72}>
      <Ring ref={ring}>
        <svg width="240" height="240" viewBox="0 0 240 240" aria-hidden="true">
          <circle cx={middle} cy={middle} r={radius} />
          <path className="night" d={`M${from.x.toFixed(1)} ${from.y.toFixed(1)} A${radius} ${radius} 0 ${quietLength(quiet) > 12 ? 1 : 0} 1 ${until.x.toFixed(1)} ${until.y.toFixed(1)}`} />
          {Array.from({ length: 24 }, (_, h) => (
            <path key={h} className="hour" d={`M120 38 V${h % 6 ? 42 : 48}`} transform={`rotate(${h * 15} 120 120)`} />
          ))}
        </svg>
        {ends.map(({ end, label }) => {
          const { x, y } = end === 'from' ? from : until;
          return (
            <Handle
              key={end}
              type="button"
              role="slider"
              aria-label={label}
              aria-valuemin={0}
              aria-valuemax={23}
              aria-valuenow={quiet[end]}
              aria-valuetext={hourName(quiet[end])}
              onPointerDown={(e) => {
                held.current = end;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={drag}
              onPointerUp={() => (held.current = null)}
              onPointerCancel={() => (held.current = null)}
              onKeyDown={press(end)}
              style={{ left: x, top: y }}
            >
              <span />
            </Handle>
          );
        })}
        <Words>
          Quiet from <strong>{hourName(quiet.from)}</strong> until <b>{hourName(quiet.until)}</b>
        </Words>
      </Ring>
    </Scene>
  );
}
