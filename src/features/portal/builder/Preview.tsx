'use client';

import styled from 'styled-components';
import { rewardOf } from '@/features/business/money';
import type { Plan, Question } from '@/features/business/types';
import { narrow } from '@/features/site/size';
import { shortMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { Bob, Figure } from '../parts';
import { payNames, stepColors } from './parts';

const Side = styled.div`
  ${narrow} { display: none; }
`;

const Phone = styled.div`
  position: relative;
  width: 310px;
  height: 610px;
  margin: 0 auto;
  overflow: hidden;
  border-radius: 50px;
  background: ${color.card};
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.43), inset 0 0 0 10px ${color.deep};
  transform: perspective(1500px) rotateY(-14deg) rotateX(5deg);
  transition: transform 0.5s cubic-bezier(0.2, 0.9, 0.3, 1);

  &:hover { transform: none; }
  > * { position: absolute; }
`;

const Top = styled.div`
  left: 28px;
  right: 28px;
  top: 34px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: ${rem(16)};
  font-weight: 700;

  span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  span:last-child { color: ${color.moneySoft}; }
`;

const Words = styled.p`
  left: 26px;
  right: 26px;
  overflow: hidden;
  font-size: ${rem(21)};
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  overflow-wrap: anywhere;
`;

const Answers = styled.div`
  left: 26px;
  right: 26px;
  top: 322px;
  display: grid;
  gap: 10px;

  span {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    padding: 4px 16px;
    border-radius: 25px;
    background: rgba(255, 255, 255, 0.15);
    font-size: ${rem(16)};
    font-weight: 700;
    line-height: 1.15;
    text-align: center;
    overflow-wrap: anywhere;
  }
`;

const Own = styled.div`
  left: 24px;
  right: 24px;
  top: 90px;
  height: 230px;
  overflow: hidden;
  border-radius: 24px;

  img, video { display: block; width: 100%; height: 100%; object-fit: contain; }
`;

const Prices = styled.div`
  left: 34px;
  right: 34px;
  top: 366px;

  div { display: flex; align-items: center; min-height: 36px; font-size: ${rem(17)}; font-weight: 600; }
  i { width: 14px; height: 14px; margin-right: 12px; border-radius: 50%; }
  span { flex: 1; }
`;

/** The person's own file: from their device while it's being sent, and from our server after that. */
export type Shown = { url: string; video: boolean } | null;

const round = 2 * Math.PI * 43;

function Rewards({ plan }: { plan: Plan }) {
  const total = rewardOf(plan.pay);
  let before = 0;
  const arcs = plan.pay.map((pay, i) => {
    const size = total ? (pay / total) * round : 0;
    const arc = { color: stepColors[i], size: Math.max(0, size - (size < round ? 4 : 0)), from: before };
    before += size;
    return arc;
  });
  return (
    <>
      <svg viewBox="0 0 100 100" width="250" height="250" aria-hidden="true" fill="none" strokeWidth="8" style={{ left: 30, top: 84 }}>
        <circle cx="50" cy="50" r="43" stroke={color.raised} />
        {arcs.map((a) => a.size > 0 && <circle key={a.color} cx="50" cy="50" r="43" stroke={a.color} strokeDasharray={`${a.size} 400`} strokeDashoffset={-a.from} transform="rotate(-90 50 50)" />)}
      </svg>
      <div style={{ left: 30, top: 172, width: 250, textAlign: 'center', fontSize: rem(15) }}>
        up to
        <Figure $size={rem(56)}>{shortMoney(total)}</Figure>
      </div>
      <Prices>
        {plan.pay.map((pay, i) => (
          <div key={payNames[i]}>
            <i style={{ background: stepColors[i] }} />
            <span>{payNames[i]}</span>
            {shortMoney(pay)}
          </div>
        ))}
      </Prices>
    </>
  );
}

const inPhone = (q: Question) => (q.kind === 'stars' ? ['★ ★ ★ ★ ★'] : q.kind === 'open' ? ['Type or say it'] : q.answers);

type Props = { plan: Plan; step: number; asked: Question | undefined; shown: Shown };

/** How the campaign will look to someone in the app. */
export function Preview({ plan, step, asked, shown }: Props) {
  return (
    <Side role="group" aria-label="How it looks in the app">
      <Phone>
        <Top>
          <span>{plan.name || 'Your product'}</span>
          <span>{shortMoney(rewardOf(plan.pay))}</span>
        </Top>
        {step === 5 ? (
          <Rewards plan={plan} />
        ) : step === 4 && asked ? (
          <>
            <Bob name="shoe" alt="" width={160} style={{ left: 75, top: 76 }} />
            <Words style={{ top: 212, height: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1.2 }}>{asked.text || 'Your question'}</Words>
            <Answers>
              {inPhone(asked).map((a, i) => (
                <span key={i}>{a || `Answer ${i + 1}`}</span>
              ))}
            </Answers>
          </>
        ) : (
          <>
            {shown ? (
              // It's private, so Next's image service can't fetch it.
              // eslint-disable-next-line @next/next/no-img-element
              <Own>{shown.video ? <video src={shown.url} muted loop autoPlay playsInline /> : <img src={shown.url} alt="Your picture" />}</Own>
            ) : (
              <Bob name="shoe" alt="" width={230} style={{ left: 40, top: 120 }} />
            )}
            <Words style={{ top: 340, height: 158 }}>{plan.about || 'What people should know goes here.'}</Words>
            <div style={{ left: 26, right: 26, bottom: 92, height: 6, borderRadius: 3, background: color.trackIcon, boxShadow: `inset 88px 0 0 ${color.money}` }} />
            <p style={{ left: 26, right: 26, bottom: 46, fontSize: rem(15), textAlign: 'center' }}>{plan.seconds} seconds</p>
          </>
        )}
      </Phone>
    </Side>
  );
}
