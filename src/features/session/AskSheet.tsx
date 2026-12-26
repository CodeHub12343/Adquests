'use client';

import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import type { Ad } from '@/data/ads';
import { Icon } from '@/components/Icon';
import { rankAfter } from '@/data/ranks';
import { dislike, useMember } from '@/features/account/useMember';
import { commandFor, type Command } from '@/features/ask/answers';
import { troubleWords, useListening } from '@/features/ask/useListening';
import { askMeaning } from '@/features/ask/useAnswers';
import { useJobOn, useTerms } from '@/features/pricing/TermsProvider';
import { formatMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { whatsLeft, type Session, type SessionEvent } from './session';

const Said = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 76px;
  font-size: ${rem(18)};
  font-weight: 500;
  line-height: 1.32;
`;

const Asks = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 14px 0;
`;

const Ask = styled(Button)`
  background: rgba(255, 255, 255, 0.17);
`;

const Speak = styled(Button)<{ $live: boolean }>`
  gap: 8px;
  padding-left: 12px;
  background: ${({ $live }) => ($live ? color.white : color.money)};
  color: ${color.ink};
`;

type Props = { ad: Ad; session: Session; send: (event: SessionEvent) => void };

export function AskSheet({ ad, session, send }: Props) {
  const higher = rankAfter(useMember().rank, useTerms().scores);
  const close = () => send({ type: 'closeAsk' });
  const say = (text: string) => () => send({ type: 'reply', text });
  const no = () => {
    dislike(ad);
    send({ type: 'reply', text: 'Noted, fewer ads like this. Anything you’ve earned stays yours.' });
  };

  const asks: [string, () => void][] = [
    ['How much more can I earn?', say(whatsLeft(ad, session.done))],
    ['Pay me now', () => send({ type: 'payMe' })],
    ['I don’t like this', no],
    [ad.explain.command, say(ad.explain.long)],
    ['Higher-paying ads', say(higher ? `${higher.name} rank opens ads worth ${formatMoney(higher.from)} to ${formatMoney(higher.to)}. Keep finishing ads to get there.` : 'You’re at the top rank, so you already see the highest-paying ads.')],
  ];

  const [more, pay, unlike, explain, higherPay] = asks.map(([, run]) => run) as [() => void, () => void, () => void, () => void, () => void];
  /** What each spoken command does while an ad is open. */
  const spoken: Partial<Record<Command, () => void>> = {
    more,
    pay,
    dislike: unlike,
    explain,
    higher: higherPay,
    done: pay,
    wallet: more,
    next: say('Go back to the ad and tap Next ad at the top. Anything you’ve earned stays yours.'),
  };
  const mayListen = useJobOn('talking');
  const voice = useListening(async (words) => {
    const known = commandFor(words, []);
    const command = known === 'none' ? ((await askMeaning(words))?.command ?? known) : known;
    (spoken[command] ?? say('I can’t help with that here. Try one of these.'))();
  });
  const { listening, heard, trouble } = voice;
  const tap = (run: () => void) => () => {
    voice.forget();
    if (listening) voice.stop();
    run();
  };

  return (
    <Sheet open={session.asking} onClose={close} label="Ask the AI">
      <Said>
        <Art name="headOpen" alt="" width={70} style={{ flex: 'none' }} />
        <p aria-live="polite">{listening ? (heard ? `“${heard}”` : 'I’m listening.') : trouble ? troubleWords[trouble] : (session.reply ?? 'What would you like to know? Tap one of these.')}</p>
      </Said>
      <Asks>
        {mayListen && <Speak $live={listening} $wide={false} $height={46} $size={16} onClick={listening ? voice.stop : voice.start}>
          <Icon name={listening ? 'stop' : 'microphone'} size={22} />
          {listening ? 'Stop' : 'Say it'}
        </Speak>}
        {asks.map(([label, run]) => (
          <Ask key={label} $tone="glass" $wide={false} $height={46} $size={16} onClick={tap(run)}>
            {label}
          </Ask>
        ))}
      </Asks>
      <Button $tone="white" $height={52} $size={17} onClick={close}>
        Back to the ad
      </Button>
    </Sheet>
  );
}
