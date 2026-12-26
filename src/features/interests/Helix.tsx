'use client';

import styled, { css, keyframes } from 'styled-components';
import { color } from '@/theme';

/** One rung of the DNA. Lit rungs take their interest's colour. */
export type Rung = {
  /** null leaves a faint bar, and undefined leaves only the two small beads. */
  bar: string | null | undefined;
  thickness: number;
  bead: number;
  lit: boolean;
};

type Axis = 'X' | 'Y';

const turn = (axis: Axis) => keyframes`to { transform: rotate${axis}(360deg); }`;

/** Turns each bead back to face the viewer, and dims it on the far side. */
const face = (axis: Axis, light: number[]) => keyframes`
  0%, 100% { filter: brightness(0.85); }
  0% { transform: rotate${axis}(0); }
  25% { transform: rotate${axis}(-90deg); filter: brightness(${light[0]}); }
  50% { transform: rotate${axis}(-180deg); filter: brightness(0.85); }
  75% { transform: rotate${axis}(-270deg); filter: brightness(${light[1]}); }
  100% { transform: rotate${axis}(-360deg); }
`;

const moves = {
  X: { turn: turn('X'), first: face('X', [0.45, 1.15]), second: face('X', [1.15, 0.45]) },
  Y: { turn: turn('Y'), first: face('Y', [1.15, 0.45]), second: face('Y', [0.45, 1.15]) },
};

const Space = styled.div`
  position: absolute;
  inset: 0;
  perspective: 900px;
`;

const Spinner = styled.div<{ $axis: Axis; $seconds: number }>`
  position: absolute;
  width: 0;
  height: 0;
  transform-style: preserve-3d;
  animation: ${({ $axis, $seconds }) => css`${moves[$axis].turn} ${$seconds}s linear infinite`};
`;

const Bar = styled.div`
  position: absolute;
  border-radius: 6px;
  transition: background-color 0.4s, height 0.3s;
`;

const End = styled.div`
  position: absolute;
  transform-style: preserve-3d;
`;

const Facing = styled.div<{ $axis: Axis; $seconds: number; $second?: boolean }>`
  animation: ${({ $axis, $seconds, $second }) => css`${moves[$axis][$second ? 'second' : 'first']} ${$seconds}s linear infinite`};
`;

const Bead = styled.div`
  position: absolute;
  border-radius: 50%;
`;

const faint = 'rgba(255, 255, 255, 0.15)';

type Props = {
  rungs: readonly Rung[];
  /** X turns a strand that lies flat. Y turns one that stands up. */
  axis: Axis;
  start: number;
  gap: number;
  /** Half the distance between the two strands. */
  reach: number;
  seconds: number;
  /** Degrees each rung is twisted from the last. */
  twist: number;
};

export function Helix({ rungs, axis, start, gap, reach, seconds, twist }: Props) {
  const flat = axis === 'X';

  return (
    <Space aria-hidden="true">
      {rungs.map(({ bar, thickness, bead, lit }, i) => {
        const along = start + i * gap;
        const delay = { animationDelay: `${(-((i * twist) / 360) * seconds - 1.2).toFixed(3)}s` };
        const box = { left: -bead / 2, top: -bead / 2, width: bead, height: bead };
        return (
          <Spinner key={i} data-pose $axis={axis} $seconds={seconds} style={{ ...(flat ? { left: along, top: '50%' } : { left: '50%', top: along }), ...delay }}>
            {bar !== undefined && (
              <Bar
                style={{
                  ...(flat ? { left: -thickness / 2, top: 2 - reach, width: thickness, height: reach * 2 - 4 } : { left: 2 - reach, top: -thickness / 2, width: reach * 2 - 4, height: thickness }),
                  backgroundColor: bar ?? faint,
                }}
              />
            )}
            <End style={flat ? { top: -reach } : { left: -reach }}>
              <Facing data-pose $axis={axis} $seconds={seconds} style={delay}>
                <Bead style={{ ...box, background: bar || color.edge }} />
              </Facing>
            </End>
            <End style={flat ? { top: reach } : { left: reach }}>
              <Facing data-pose $axis={axis} $seconds={seconds} $second style={delay}>
                <Bead style={{ ...box, background: bar && lit ? bar : color.arcIdle }} />
              </Facing>
            </End>
          </Spinner>
        );
      })}
    </Space>
  );
}
