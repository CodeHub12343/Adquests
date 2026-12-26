'use client';

import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Scene } from '@/components/Scene';
import { formatMoney } from '@/lib/money';
import { plural } from '@/lib/words';
import type { Place } from './map';
import { spread, type useMap } from './useMap';
import { color } from '@/theme';

const Sky = styled.div`
  position: absolute;
  inset: 0;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &:active { cursor: grabbing; }
  > svg { position: absolute; inset: 0; overflow: visible; pointer-events: none; }
`;

const World = styled.button`
  position: absolute;
  left: 0;
  top: 0;
  width: 170px;
  height: 170px;
  margin: -85px 0 0 -85px;
  border-radius: 50%;

  img { position: absolute; left: 6px; top: 6px; pointer-events: none; }
`;

/** Marks the one in the middle. */
const Chosen = styled.span`
  position: absolute;
  inset: 3px;
  border: 3px solid ${color.white};
  border-radius: 50%;
`;

const Name = styled.span`
  position: absolute;
  inset: 54px 0 auto;
  font-size: 25px;
  font-weight: 800;
  line-height: 1.05;

  span { display: block; margin-top: 3px; font-size: 18px; font-weight: 600; }
`;

const stars = Array.from({ length: 40 }, (_, i) => ({ x: ((i * 97) % 470) - 40, y: ((i * 61) % 520) - 40, r: 0.8 + (i % 4) * 0.3 }));

type Props = { places: readonly Place[]; map: ReturnType<typeof useMap> };

/** Topics as planets. The closer to the middle, the bigger they are. */
export function WorldMap({ places, map }: Props) {
  const { at, index } = map;
  return (
    <Scene width={390} height={440} min={0.66}>
      <Sky {...map.handlers} role="group" aria-label="Topics">
        <svg width="390" height="440" viewBox="0 0 390 440" fill={color.textSoft} aria-hidden="true">
          <g transform={`translate(${(-at.x * 0.12).toFixed(1)} ${(-at.y * 0.12).toFixed(1)})`}>
            {stars.map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={s.r} />
            ))}
          </g>
        </svg>
        {places.map((w, i) => {
          const dx = w.x - at.x;
          const dy = w.y - at.y;
          const size = Math.max(0.42, 1.12 - Math.hypot(dx, dy) / 420);
          return (
            <World
              key={w.id}
              type="button"
              data-world={w.id}
              aria-pressed={i === index}
              aria-label={w.count ? `${w.name}, ${plural(w.count, 'ad')}, up to ${formatMoney(w.up)}` : `${w.name}, nothing with these filters`}
              onClick={() => map.pick(i)}
              onKeyDown={(e) => map.press(e, i)}
              style={{
                transform: `translate(${(195 + dx * spread).toFixed(1)}px, ${(216 + dy * spread).toFixed(1)}px) scale(${size.toFixed(3)})`,
                zIndex: Math.round(size * 100),
                opacity: w.count ? 1 : 0.22,
              }}
            >
              {i === index && <Chosen />}
              <Art name={w.art} alt="" width={158} loading="eager" draggable={false} />
              <Name>
                {w.name}
                <span>{plural(w.count, 'ad')}</span>
              </Name>
            </World>
          );
        })}
      </Sky>
    </Scene>
  );
}
