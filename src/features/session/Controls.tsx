'use client';

import styled from 'styled-components';
import { Button, ButtonLink } from '@/components/Button';
import type { Ad } from '@/data/ads';
import { useState } from 'react';
import { dislike, useMember } from '@/features/account/useMember';
import { whyThisAd } from '@/features/ads/why';
import { troubleWords, useListening } from '@/features/ask/useListening';
import { useJobOn } from '@/features/pricing/TermsProvider';
import { formatMoney } from '@/lib/money';
import { color, layer, rem } from '@/theme';
import { adEnded, askNow, whatsLeft, wroteEnough, type Session, type SessionEvent } from './session';

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
`;

const Choice = styled(Button)<{ $mark?: 'right' | 'wrong' }>`
  padding: 0 8px;
  ${({ $mark }) => $mark === 'right' && `background: ${color.money}; color: ${color.ink}; box-shadow: none;`}
  ${({ $mark }) => $mark === 'wrong' && `background: rgba(255, 90, 130, 0.28); box-shadow: inset 0 0 0 1.5px ${color.wrong};`}
`;

const StarRow = styled.div`
  display: flex;
  justify-content: center;
  gap: 6px;
  margin-bottom: 8px;

  button {
    display: flex;
    flex: 0 1 56px;
    align-items: center;
    justify-content: center;
    height: 54px;
    transition: transform 0.15s;
  }
  button:active { transform: scale(0.96); }
`;

const Star = styled.svg<{ $on: boolean }>`
  fill: ${({ $on }) => ($on ? color.star : 'rgba(255, 255, 255, 0.1)')};
  stroke: ${({ $on }) => ($on ? color.starLine : color.edge)};
  stroke-width: 2.4;
  stroke-linejoin: round;
  filter: ${({ $on }) => ($on ? 'none' : 'none')};
`;

const WriteRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
`;

/** Sending is the big one. Saying it out loud is there for anyone who'd rather not type. */
function Writer({ session: s, send }: Pick<Props, 'session' | 'send'>) {
  const mayListen = useJobOn('talking');
  const voice = useListening((words) => send({ type: 'write', text: `${s.text.trim()} ${words}`.trim().slice(0, longestAnswer) }));
  const { listening, heard, trouble } = voice;
  return (
    <>
      <Writing aria-label="Your answer" placeholder={listening ? 'I’m listening' : 'Say it like you’d tell a friend'} maxLength={longestAnswer} readOnly={listening || s.checking !== null} value={listening ? `${s.text} ${heard}`.trim() : s.text} onChange={(e) => send({ type: 'write', text: e.target.value })} />
      <p role="status" style={{ margin: trouble ? '0 4px 8px' : 0, fontSize: rem(15), textAlign: 'center' }}>{trouble && troubleWords[trouble]}</p>
      <WriteRow style={mayListen ? undefined : { gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <Send $tone="white" $ready={wroteEnough(s.text) && !listening && !s.checking} $height={46} $size={17} onClick={() => (listening ? voice.stop() : send({ type: 'sendText' }))}>
          {s.checking ? 'Reading it' : 'Send my answer'}
        </Send>
        {mayListen && (
          <Button $tone="glass" $wide={false} $height={46} $size={16} aria-pressed={listening} onClick={() => (listening ? voice.stop() : voice.start())}>
            {listening ? 'Stop' : 'Say it'}
          </Button>
        )}
      </WriteRow>
    </>
  );
}

const longestAnswer = 600;

const Writing = styled.textarea`
  display: block;
  width: 100%;
  height: 60px;
  margin-bottom: 8px;
  padding: 9px 16px;
  border: 0;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.13);
  box-shadow: inset 0 0 0 1.5px ${layer.line};
  font-size: ${rem(16)};
  line-height: 1.3;
  resize: none;

  &::placeholder { color: ${color.textMuted}; opacity: 1; }
`;

/** Looks like a real button only once there's something to send, but always answers a tap. */
const Send = styled(Button)<{ $ready: boolean }>`
  ${({ $ready }) => !$ready && `background: ${layer.fill}; color: ${color.textDim};`}
`;

type Props = { ad: Ad; session: Session; send: (event: SessionEvent) => void };

export function Controls({ ad, session: s, send }: Props) {
  const member = useMember();
  const reward = ad.milestones[s.done];
  const [unliked, setUnliked] = useState(false);
  const notForMe = () => {
    if (!unliked) dislike(ad);
    setUnliked(true);
  };

  if (s.blocked)
    return (
      <>
        {s.blocked.again && (
          <Button $tone="white" $height={56} $size={18} onClick={() => send({ type: 'retry' })}>
            Try again
          </Button>
        )}
        <ButtonLink href="/app/dashboard" $tone={s.blocked.again ? 'quiet' : 'white'} $height={s.blocked.again ? 48 : 56} $size={s.blocked.again ? 16 : 18} style={{ marginTop: s.blocked.again ? 8 : 0 }}>
          Find another ad
        </ButtonLink>
      </>
    );
  // The robot says what's being checked. It's usually gone in a blink.
  if (adEnded(ad, s) && s.checking) return null;

  if (adEnded(ad, s) || s.stage === 'choice') {
    // The last reward has landed and the receipt is on its way.
    if (!reward) return null;
    const price = formatMoney(reward.reward);
    const label = s.stage === 'choice' ? `Go for the ${price}` : s.done > 1 ? 'Carry on' : `Ask me, for ${price}`;
    return (
      <>
        <Button $tone="white" $height={56} $size={18} onClick={() => send({ type: 'carryOn' })}>
          {label}
        </Button>
        <Button $tone="quiet" $height={48} $size={16} style={{ marginTop: 8 }} onClick={() => send({ type: 'replay' })}>
          Watch the ad again
        </Button>
      </>
    );
  }

  if (s.stage === 'watch') {
    const asides = [
      ['What’s left?', whatsLeft(ad, s.done)],
      ['Not my thing', 'Noted. I’ll show you fewer ads like this.', notForMe],
      ['Why this ad?', whyThisAd(ad, member).short],
      [ad.explain.button, ad.explain.short],
    ] as const;
    return (
      <Grid>
        {asides.map(([label, message, also]) => (
          <Choice key={label} $tone="glass" $height={52} $size={17} onClick={() => (also?.(), send({ type: 'say', message }))}>
            {label}
          </Choice>
        ))}
      </Grid>
    );
  }

  const options = askNow(ad, s)?.options;
  if (s.stage === 'question' && options) {
    const long = options.some((o) => o.label.length > 18);
    return (
      <Grid style={long ? { gridTemplateColumns: 'minmax(0, 1fr)' } : undefined}>
        {options.map((o) => (
          <Choice
            key={o.id}
            $tone="glass"
            $height={52}
            $size={17}
            style={{ height: 'auto', minHeight: 52, padding: '8px 12px', lineHeight: 1.2 }}
            $mark={o.id === s.rightId ? 'right' : s.wrongId === o.id ? 'wrong' : undefined}
            onClick={() => send({ type: 'answer', optionId: o.id })}
          >
            {o.label}
          </Choice>
        ))}
      </Grid>
    );
  }

  if (s.stage === 'rate') {
    return (
      <>
        <StarRow role="group" aria-label="Your rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" aria-label={n === 1 ? '1 star' : `${n} stars`} aria-pressed={n === s.stars} onClick={() => send({ type: 'pickStars', stars: n })}>
              <Star $on={n <= s.stars} width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
                <path d="M23 6 L28.1 16.7 L39.8 18.3 L31.3 26.5 L33.4 38.2 L23 32.6 L12.6 38.2 L14.7 26.5 L6.2 18.3 L17.9 16.7 Z" />
              </Star>
            </button>
          ))}
        </StarRow>
        <Send $tone="white" $ready={s.stars > 0} $height={52} $size={17} onClick={() => send({ type: 'sendRating' })}>
          Send my rating
        </Send>
      </>
    );
  }

  if (s.stage === 'more') {
    return <Writer session={s} send={send} />;
  }

  return null;
}
