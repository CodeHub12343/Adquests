'use client';

import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { ButtonLink } from '@/components/Button';
import { Column, Screen } from '@/components/Screen';
import { Stars } from '@/components/Stars';
import { Redirect } from '@/components/Redirect';
import { useMember } from '@/features/account/useMember';
import { useReadAloud } from '@/features/comfort/useReadAloud';
import { Robot } from '@/features/robot/Robot';
import { brand } from '@/lib/brand';
import { color, fit, layer, motion, rem } from '@/theme';
import { clearDraft } from './useDraft';

const Bubble = styled.div`
  position: relative;
  z-index: 1;
  display: flex;
  flex: none;
  align-items: center;
  min-height: ${fit(124, 178)};
  margin: 0 2px;
  padding: 12px 24px;
  border-radius: 34px;
  background: ${color.white};
  color: ${color.ink};
  transform-origin: 60% 100%;
  animation: ${motion.talk} 0.3s cubic-bezier(0.3, 1.6, 0.5, 1);

  h1 { font-size: ${rem(27)}; font-weight: 700; line-height: 1.18; letter-spacing: -0.02em; text-wrap: balance; overflow-wrap: anywhere; min-width: 0; }
  svg { position: absolute; left: 54%; bottom: -27px; }
`;

const Space = styled.div`
  position: relative;
  flex: 1;
  min-height: 180px;
`;

const Orbit = styled.svg`
  position: absolute;
  left: 50%;
  bottom: 0;
  overflow: visible;
  transform: translateX(-50%);
`;

const Standing = styled(Robot)`
  position: absolute;
  left: 50%;
  bottom: 34px;
  width: min(${fit(210, 330)}, 100%);
  transform: translateX(-50%);
`;

const Below = styled.div`
  position: relative;
  flex: none;
  padding-top: 16px;

  > p { color: ${color.textSoft}; font-size: ${rem(16)}; font-weight: 500; text-align: center; }
`;

const Tries = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin: ${fit(8, 13)} -8px ${fit(12, 22)};

  button {
    min-height: 46px;
    padding: 0 17px;
    border-radius: 23px;
    background: rgba(255, 255, 255, 0.17);
    box-shadow: inset 0 0 0 1.5px ${layer.line};
    font-size: ${rem(16)};
    font-weight: 600;
    transition: transform 0.15s, background-color 0.2s;
  }
  button:active { transform: scale(0.95); }
  button[aria-pressed='true'] { background: ${color.white}; color: ${color.ink}; }
`;

const stars = [[28, 262, 1.4], [360, 290, 1.6], [342, 66, 1.2], [44, 58, 1.2], [24, 420, 1.1]] as const;

const tries = [
  ['Pay me now', 'I’ll stop the ad and put what you’ve earned in your wallet.'],
  ['Next ad', 'Gone. I’ll find you a different one.'],
  ['I don’t like this', 'Fair. I’ll show you fewer like it.'],
  ['What’s left?', 'I’ll tell you what’s left, down to the cent.'],
] as const;

export function GuideScreen() {
  const { name } = useMember();
  const [picked, setPicked] = useState(-1);
  const line = tries[picked]?.[1] ?? `Hi ${name}! I find your ads and keep count of your money.`;
  useReadAloud(line);
  useEffect(clearDraft, []);
  if (!name) return <Redirect to="/register" />;

  return (
    <Screen>
      <Stars at={stars} fill={color.textSoft} />
      <Column $top={62}>
        <Bubble key={picked}>
          <h1 aria-live="polite">{line}</h1>
          <svg width="44" height="30" viewBox="0 0 44 30" fill="#fff" aria-hidden="true">
            <path d="M4 0 H40 C34 10 30 20 16 29 C18 18 14 8 4 0 Z" />
          </svg>
        </Bubble>
        <Space>
          <Orbit width="460" height="116" viewBox="0 0 460 116" aria-hidden="true">
            <ellipse cx="230" cy="58" rx="230" ry="58" fill="none" stroke={color.edge} strokeOpacity=".6" strokeWidth="1.5" />
          </Orbit>
          <Standing mood="wave" says={line} width={330} label={`The ${brand} robot. Press it to play`} preload style={{ width: undefined }} />
        </Space>
        <Below>
          <p>Try saying</p>
          <Tries>
            {tries.map(([say], i) => (
              <button key={say} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)}>
                {say}
              </button>
            ))}
          </Tries>
          <ButtonLink href="/app/dashboard">Find my first ad</ButtonLink>
        </Below>
      </Column>
    </Screen>
  );
}
