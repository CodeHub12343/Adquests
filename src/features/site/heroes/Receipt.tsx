'use client';

import Link from 'next/link';
import styled, { keyframes } from 'styled-components';
import { formatMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { choices } from '../watching';
import { join, Live, Screen, Top, type Show } from './shared';

const print = keyframes`from { transform: translateY(36%); } to { transform: none; }`;
const stamp = keyframes`from { transform: scale(2.2) rotate(-14deg); opacity: 0; } to { transform: none; opacity: 1; }`;
const caret = keyframes`0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; }`;

const Stand = styled(Live)`
  position: absolute;
  left: 50%;
  bottom: 412px;
  width: min(104cqw, calc((100cqh - 456px) * 1.46));

  @container hero (max-height: 660px) { bottom: 364px; width: min(104cqw, calc((100cqh - 408px) * 1.5)); }
  transform: translate(-49%, 28%);
`;

const Paper = styled.div`
  position: absolute;
  z-index: 2;
  inset: auto 14px 0;
  height: 418px;

  @container hero (max-height: 660px) { height: 370px; padding-top: 20px; }

  padding: 26px 18px 0;
  background: ${color.shell};
  color: ${color.ink};
  font-family: var(--hero-receipt), monospace;
  font-stretch: 75%;
  /* Torn along the top. */
  --tooth: 13px;
  mask: conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) top / var(--tooth) 7px repeat-x, linear-gradient(#000 0 0) 0 6.5px / 100% 100% no-repeat;
  animation: ${print} 0.7s steps(9) both;

  h1 { font-size: ${rem(27)}; font-weight: 800; line-height: 1.08; letter-spacing: -0.05em; }
`;

const Lines = styled.ol`
  height: 164px;
  margin-top: 14px;

  padding-top: 8px;
  border-top: 2px dashed ${color.ink};
  font-size: ${rem(16)};
  font-weight: 500;

  li { display: flex; align-items: baseline; gap: 8px; min-height: 34px; line-height: 34px; white-space: nowrap; }
  li::after { content: ''; order: 1; flex: 1; border-bottom: 2px dotted ${color.ink}; opacity: 0.45; }
  li > b { order: 2; font-weight: 800; }
  li[data-done] { font-weight: 800; }
  li[data-done] > b { animation: ${stamp} 0.3s both; }
  li[data-now] > span::after { content: '▌'; margin-left: 4px; animation: ${caret} 0.9s infinite; }
  @container hero (max-height: 660px) { height: 140px; margin-top: 8px; li { min-height: 28px; line-height: 28px; } }
`;

const Ask = styled.div`
  p { font-size: ${rem(15)}; font-weight: 500; line-height: 1.25; letter-spacing: -0.02em; }
  div { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 7px; }
  button { min-height: 44px; border: 2px solid ${color.ink}; font-size: ${rem(15)}; font-weight: 800; }
  &[data-wrong] button { background: ${color.coral}; }
`;

const Total = styled.p`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 8px 0 12px;
  border-top: 2px dashed ${color.ink};
  font-size: ${rem(17)};
  font-weight: 800;

  output { font-size: ${rem(50)}; line-height: 1; letter-spacing: -0.03em; }
`;

const Join = styled(Link)`
  ${join}
  border-radius: 4px;
  background: ${color.money};
  font-weight: 800;
  letter-spacing: -0.04em;
`;

const names = { watch: 'Watched', question: 'Answered', rate: 'Rated it', more: 'Said more' } as const;

export function Receipt({ show }: { show: Show }) {
  const { ad, now, paid, doing, wrong } = show;
  const done = show.screen.done;
  const asking = !paid && doing === 'question';
  return (
    <Screen ref={show.space} $fill={color.ground} $ink={color.white}>
      <Top />
      <Stand show={show} />
      <Paper>
        <h1>Your attention, itemized.</h1>
        <Lines key={ad.id}>
          {ad.milestones.slice(0, asking ? now.step : undefined).map((m, i) => (
            <li key={m.id} data-done={i < done || undefined} data-now={(!paid && i === now.step) || undefined}>
              <span>
                {names[m.kind]}
                {m.kind === 'watch' && ` ${ad.seconds}s`}
              </span>
              <b>{formatMoney(m.reward)}</b>
            </li>
          ))}
          {asking && (
            <Ask as="li" data-wrong={wrong || undefined} style={{ display: 'block', whiteSpace: 'normal', lineHeight: 'inherit' }}>
              <p>{wrong ? 'Not quite. Have another go.' : ad.question!.prompt}</p>
              <div data-answers="" role="group" aria-label="Answer for the robot">
                {choices(ad).map((o) => (
                  <button key={o.id} type="button" onClick={() => show.answer(o.id)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </Ask>
          )}
        </Lines>
        <Total>
          Yours to keep <output>{formatMoney(show.money)}</output>
        </Total>
        <Join href="/join">Start my own receipt</Join>
      </Paper>
    </Screen>
  );
}
