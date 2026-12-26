'use client';

import styled, { css } from 'styled-components';
import { Robot } from '@/features/robot/Robot';
import { formatMoney } from '@/lib/money';
import { color, motion, rem } from '@/theme';
import { byLength, useWatching } from './useWatching';
import { choices } from './watching';

/** Pop-ups are placed in shares of this box, so they stay beside the phone at any size. */
const Space = styled.div`
  position: relative;
  width: 100%;
  max-width: 660px;
  margin: 0 auto;
`;

const popUp = css`
  position: absolute;
  z-index: 2;
  /* Taps go through to the robot. Only the answers catch them. */
  pointer-events: none;
  animation: ${motion.popOut} 0.45s cubic-bezier(0.3, 1.5, 0.5, 1) both;
`;

/** Money so far, just above the phone. */
const Earned = styled.output`
  ${popUp}
  right: 5%;
  top: 7%;
  padding: 7px 15px 10px;
  border-radius: 20px;
  background: ${color.money};
  box-shadow: inset 0 -4px 0 ${color.moneyDim};
  color: ${color.ink};
  font-size: ${rem(24)};
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
  transform-origin: 50% 130%;

  /* A phone held sideways: clear of the page's header. */
  @media (orientation: landscape) and (max-height: 520px) { top: 14.5%; padding: 3px 12px 6px; font-size: ${rem(19)}; }
`;

const Message = styled.div<{ $tone: 'white' | 'wrong' }>`
  ${popUp}
  right: 2%;
  bottom: 0;
  width: min(236px, 60%);
  padding: 12px 14px 17px;
  border-radius: 22px;
  background: ${({ $tone }) => ($tone === 'wrong' ? color.coral : color.white)};
  box-shadow: inset 0 -5px 0 ${({ $tone }) => ($tone === 'wrong' ? color.brick : '#C9D8D1')};
  color: ${color.ink};
  font-size: ${rem(16)};
  font-weight: 700;
  line-height: 1.25;
  text-align: left;
  transform-origin: 60% -20%;

  &::before {
    content: '';
    position: absolute;
    left: 56%;
    top: -9px;
    width: 22px;
    height: 22px;
    border-radius: 4px;
    background: inherit;
    transform: rotate(45deg);
  }
  p { position: relative; }
  small { display: block; font-size: ${rem(14)}; font-weight: 600; }
`;

const Answers = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 9px;
  pointer-events: auto;

  button {
    min-height: 44px;
    padding: 2px 6px;
    border-radius: 22px;
    background: ${color.ink};
    color: ${color.white};
    font-size: ${rem(15)};
    font-weight: 700;
    line-height: 1.1;
  }
  button:focus-visible { outline-color: ${color.ink}; }
`;

const Lengths = styled.div`
  position: relative;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  max-width: 468px;
  margin: 10px auto 0;
  padding: 0 14px;

  button { height: 48px; border-radius: 24px; color: ${color.textSoft}; font-size: ${rem(17)}; font-weight: 700; }
  button[aria-pressed='true'] { background: ${color.white}; color: ${color.ink}; }
`;

/** The live robot watching ads on its phone. Messages pop out as it goes, and visitors can answer its question. */
export function WatchingRobot() {
  const { space, now, ad, doing, right, wrong, paid, money, screen, answer, another, pick } = useWatching();
  const answered = ad.question?.options.find((o) => o.id === now.answer);

  return (
    <div>
      <Space ref={space}>
        <Robot
          framing="phone"
          width={660}
          screen={screen}
          onPhone={another}
          facing={0.12}
          label="The robot, watching an ad on its phone. Press it to play"
          preload
          style={{ width: '100%' }}
        />
        {/* The phone says it while it's showing what it was paid. */}
        {money > 0 && !paid && <Earned key={money}>+{formatMoney(money)}</Earned>}
        <Message key={screen.step} $tone={wrong ? 'wrong' : 'white'}>
          {!paid && doing === 'watch' && (
            <p>
              Watching {ad.brand}
              <small>A {ad.seconds}-second ad</small>
            </p>
          )}
          {doing === 'question' && now.answer === null && (
            <>
              <p>{ad.question!.prompt}</p>
              <Answers data-answers="" role="group" aria-label="Answer for the robot">
                {choices(ad).map((o) => (
                  <button key={o.id} type="button" onClick={() => answer(o.id)}>
                    {o.label}
                  </button>
                ))}
              </Answers>
            </>
          )}
          {right !== null && (
            <p role="status">
              {right ? `Yes, ${answered?.label}!` : 'Not quite'}
              <small>{right ? `That’s ${formatMoney(ad.milestones[now.step]!.reward)} more` : 'Have another go, it’s free'}</small>
            </p>
          )}
          {!paid && doing === 'rate' && (
            <p>
              Four stars, honestly
              <small>One star pays the same</small>
            </p>
          )}
          {!paid && doing === 'more' && (
            <p>
              Saying a little more
              <small>The last step pays the most</small>
            </p>
          )}
          {now.paid && right === null && (
            <p>
              {formatMoney(money)} so far
              <small>Stop now and it’s still yours</small>
            </p>
          )}
          {doing === undefined && (
            <p>
              {formatMoney(money)} in the wallet
              <small>Every step paid</small>
            </p>
          )}
        </Message>
      </Space>
      <Lengths role="group" aria-label="Ad length">
        {byLength.map(({ seconds, index }) => (
          <button key={seconds} type="button" aria-pressed={index === now.ad} aria-label={`${seconds} seconds`} onClick={() => pick(index)}>
            {seconds}s
          </button>
        ))}
      </Lengths>
    </div>
  );
}
