'use client';

import { useState } from 'react';
import styled, { css } from 'styled-components';
import { Art } from '@/components/Art';
import { Icon } from '@/components/Icon';
import type { Ad } from '@/data/ads';
import { useComfort } from '@/features/comfort/useComfort';
import { color, fit, motion, rem } from '@/theme';
import { Film } from './Film';
import type { SessionEvent } from './session';

/** Flat dusk colours for the driving ad. */
export const night = { sky: '#24536F', city: '#173C52', road: '#0D2737' };

export const Tilt = styled.div<{ $big?: boolean }>`
  flex: none;
  height: ${fit(172, 206)};
  margin: ${fit(6, 12)} 0 ${fit(12, 24)};
  perspective: 700px;

  /* Over the whole screen, for tall videos and small phones. */
  ${({ $big }) =>
    $big &&
    css`
      position: fixed;
      inset: 0;
      z-index: 60;
      height: auto;
      margin: 0;
      background: ${color.deep};
      perspective: none;
    `}
`;

export const Glass = styled.div<{ $background: string; $big?: boolean }>`
  position: relative;
  height: 100%;
  overflow: hidden;
  border-radius: 24px;
  transform: rotateX(7deg);
  background: ${({ $background }) => $background};
  box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.34);
  ${({ $big }) =>
    $big &&
    css`
      border-radius: 0;
      transform: none;
      box-shadow: none;
    `}
`;

const moving = css<{ $playing: boolean }>`
  animation-play-state: ${({ $playing }) => ($playing ? 'running' : 'paused')};
`;

const Skyline = styled.svg<{ $playing: boolean }>`
  position: absolute;
  left: 0;
  bottom: 52.5%;
  animation: ${motion.skyline} 14s linear infinite;
  ${moving}
`;

export const Road = styled.div`
  position: absolute;
  left: -60px;
  right: -60px;
  top: 47.5%;
  bottom: -20px;
  overflow: hidden;
  background: ${night.road};
  perspective: 120px;
`;

export const Lines = styled.div<{ $playing: boolean }>`
  position: absolute;
  inset: -80px 0;
  background: repeating-linear-gradient(transparent 0 74px, ${color.coral} 74px 76px, transparent 76px 80px);
  animation: ${motion.lanes} 1s linear infinite;
  ${moving}
`;

/** A flat disc behind the product. */
const Disc = styled.div`
  position: absolute;
  left: 50%;
  bottom: -12%;
  height: 92%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.13);
  transform: translateX(-50%);
`;

const Product = styled.div<{ $playing: boolean; $floats: boolean }>`
  position: absolute;
  left: 0;
  right: 0;
  bottom: ${({ $floats }) => ($floats ? '7%' : '11.4%')};
  display: flex;
  justify-content: center;
  height: ${({ $floats }) => ($floats ? '66%' : '60.4%')};
  animation: ${({ $floats }) => ($floats ? motion.bob : motion.drift)} 4s ease-in-out infinite;
  ${moving}
`;

const Caption = styled.p`
  position: absolute;
  left: 18px;
  right: 66px;
  top: 14px;
  font-size: ${rem(18)};
  font-weight: 700;
  line-height: 1.2;
`;

/** Over a real video, words need something behind them. They sit low, where people look for them. */
const Subtitle = styled.p<{ $big: boolean }>`
  position: absolute;
  left: 12px;
  right: 72px;
  bottom: ${({ $big }) => ($big ? 'calc(34px + env(safe-area-inset-bottom))' : '14px')};
  font-size: ${({ $big }) => rem($big ? 20 : 16)};
  font-weight: 700;
  line-height: 1.45;

  span {
    padding: 2px 7px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.78);
    box-decoration-break: clone;
    -webkit-box-decoration-break: clone;
  }
`;

const PlayButton = styled.button<{ $second?: boolean }>`
  position: absolute;
  right: 10px;
  top: ${({ $second }) => ($second ? 'calc(60px + env(safe-area-inset-top))' : 'calc(8px + env(safe-area-inset-top))')};
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.66);
`;

const TimeLeft = styled.div`
  position: absolute;
  right: 16px;
  bottom: 14px;
  font-size: ${rem(15)};
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`;

const Progress = styled.div`
  position: absolute;
  inset: auto 0 0;
  height: 5px;
  background: rgba(255, 255, 255, 0.22);

  div { height: 100%; background: ${color.money}; transform-origin: 0 50%; transition: transform 0.25s linear; }
`;

const city =
  'M0 50 V30 H22 V16 H44 V34 H62 V8 H84 V26 H110 V38 H136 V20 H158 V4 H176 V30 H204 V18 H232 V36 H258 V12 H282 V28 H310 V40 H330 V24 H346 V30 H368 V16 H390 V34 H408 V8 H430 V26 H456 V38 H482 V20 H504 V4 H522 V30 H550 V18 H578 V36 H604 V12 H628 V28 H656 V40 H676 V24 H692 V30 H714 V16 H736 V34 H754 V8 H776 V26 H802 V50 Z';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

type Props = {
  ad: Ad;
  watched: number;
  playing: boolean;
  /** Shows the play button and clock. Hidden once the questions start. */
  controls: boolean;
  onToggle: () => void;
  run: number;
  from: number;
  send: (event: SessionEvent) => void;
};

/** A business's own video or picture, or an animated stand-in for the SAMPLE ads. */
export function AdPlayer({ ad, watched, playing, controls, onToggle, run, from, send }: Props) {
  const [open, setOpen] = useState(false);
  const real = !!ad.real?.file;
  const big = open && real && controls;
  const share = watched / ad.seconds;
  const caption = ad.captions.find((c) => share < c.until) ?? ad.captions.at(-1);
  const { captions } = useComfort();
  const floats = ad.scene === 'float';

  return (
    <Tilt $big={big}>
      <Glass $big={big} $background={floats ? ad.tint : night.sky}>
        {real ? (
          <Film ad={ad} playing={playing} run={run} from={from} send={send} />
        ) : floats ? (
          <Disc />
        ) : (
          <>
            <Skyline $playing={playing} width="802" height="50" viewBox="0 0 802 50" aria-hidden="true">
              <path d={city} fill={night.city} />
            </Skyline>
            <Road>
              <Lines $playing={playing} />
            </Road>
          </>
        )}
        {!real && (
          <Product $playing={playing} $floats={floats}>
            <Art name={ad.art} alt={ad.alt} width={218} preload style={{ width: 'auto', height: '100%' }} />
          </Product>
        )}
        {captions && !real && <Caption>{caption?.text}</Caption>}
        {captions && real && ad.real!.video && caption?.text && (
          <Subtitle $big={big}>
            <span>{caption.text}</span>
          </Subtitle>
        )}
        {controls && (
          <>
            <PlayButton type="button" onClick={onToggle} aria-label={playing ? 'Pause' : 'Play'}>
              <Icon name={playing ? 'pause' : 'play'} />
            </PlayButton>
            {real && (
              <PlayButton type="button" $second onClick={() => setOpen(!big)} aria-label={big ? 'Make it smaller' : 'Fill the screen'}>
                <Icon name={big ? 'shrink' : 'expand'} />
              </PlayButton>
            )}
            <TimeLeft role="timer" aria-label="Time left">
              {clock(Math.ceil(ad.seconds - watched))}
            </TimeLeft>
          </>
        )}
        <Progress>
          <div style={{ transform: `scaleX(${share})` }} />
        </Progress>
      </Glass>
    </Tilt>
  );
}
