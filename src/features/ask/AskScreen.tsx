'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import styled from 'styled-components';
import { AppNav } from '@/components/AppNav';
import { Art } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { Column, Screen, TopBar } from '@/components/Screen';
import { useMember } from '@/features/account/useMember';
import { useComfort, setComfort } from '@/features/comfort/useComfort';
import { useSpeech } from '@/features/comfort/useReadAloud';
import { color, fit, layer, motion, rem } from '@/theme';
import { suggestions } from './answers';
import { Listener } from './Listener';
import { useJobOn } from '@/features/pricing/TermsProvider';
import { useAnswers } from './useAnswers';
import { troubleWords, useListening } from './useListening';

const Top = styled(TopBar)`
  padding: 0 0 0 8px;

  h1 { font-size: ${rem(22)}; font-weight: 800; font-style: italic; }
  button { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; border-radius: 50%; }
`;

const Said = styled.div<{ $long: boolean }>`
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: ${fit(76, 104)};
  margin: 0 8px;
  font-size: ${({ $long }) => rem($long ? 23 : 29)};
  font-weight: ${({ $long }) => ($long ? 500 : 300)};
  line-height: 1.22;
  letter-spacing: -0.015em;
  text-align: center;
  text-wrap: balance;

  small { margin-top: 8px; color: ${color.textDim}; font-size: ${rem(15)}; font-weight: 500; letter-spacing: 0; }
`;

const Slot = styled.div`
  flex: none;
  min-height: ${fit(92, 100)};
  margin: ${fit(6, 8)} 0 ${fit(12, 28)};
`;

const Card = styled(Link)`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: ${fit(92, 100)};
  padding: 10px 20px 10px 126px;
  border-radius: 30px;
  background: ${color.raised};
  box-shadow: inset 0 0 0 1.5px ${layer.line};
  animation: ${motion.rise} 0.35s ease-out;
  transition: filter 0.2s, transform 0.15s;

  &:hover { filter: brightness(1.12); }
  &:active { transform: scale(0.98); }
  :root[data-contrast] & { background: #000; }

  img { position: absolute; left: 6px; top: 50%; object-fit: contain; transform: translateY(-54%); }
  b { display: block; font-size: ${rem(20)}; line-height: 1.15; }
  span span { display: block; margin-top: 4px; color: ${color.textSoft}; font-size: ${rem(15)}; line-height: 1.3; }
  svg { flex: none; color: ${color.money}; }
`;

const Chips = styled.div`
  display: flex;
  flex: none;
  gap: 8px;
  margin: 0 -16px ${fit(8, 12)};
  padding: 2px 16px;
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;

  &::-webkit-scrollbar { display: none; }

  button {
    flex: none;
    height: 46px;
    padding: 0 17px;
    border-radius: 23px;
    background: rgba(255, 255, 255, 0.14);
    font-size: ${rem(16)};
    font-weight: 600;
    transition: background-color 0.2s;
  }
  button:hover { background: ${layer.chosen}; }
  :root[data-contrast] & button { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Form = styled.form`
  display: flex;
  flex: none;
  align-items: center;
  height: 64px;
  margin-bottom: ${fit(4, 20)};
  padding-right: 6px;
  border-radius: 32px;
  background: ${layer.well};
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.37);

  input {
    flex: 1;
    min-width: 0;
    height: 64px;
    padding: 0 12px 0 24px;
    border: 0;
    border-radius: 32px;
    background: none;
    color: ${color.white};
    font-size: ${rem(18)};
    outline-offset: -4px;
  }
  input::placeholder { color: ${color.textDim}; opacity: 1; }
`;

const Go = styled.button<{ $live: boolean }>`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 26px;
  background: ${({ $live }) => ($live ? color.white : color.money)};
  color: ${color.ink};
  transition: transform 0.15s;

  &:active { transform: scale(0.94); }
`;

export function AskScreen() {
  const { name } = useMember();
  const { answersAloud } = useComfort();
  const { answer: latest, ask, thinking } = useAnswers();
  const answer = thinking ? null : latest;
  const mayListen = useJobOn('talking');
  const voice = useListening((words) => void ask(words));
  const [text, setText] = useState('');
  const typed = text.trim();
  const { listening, heard, trouble } = voice;

  const say = trouble ? troubleWords[trouble] : listening ? (heard ? `“${heard}”` : 'I’m listening') : thinking ? 'Let me think' : (answer?.say ?? `What can I do for you, ${name}?`);
  useSpeech(answer && !listening && !trouble ? answer.say : '', answersAloud);

  const put = (words: string) => {
    voice.forget();
    if (listening) voice.stop();
    setText('');
    void ask(words);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typed) put(typed);
    else if (listening) voice.stop();
    else if (mayListen) voice.start();
  };

  return (
    <Screen>
      <Column $side={16} $bottom={18}>
        <Top>
          <h1>Ask AI</h1>
          <button type="button" aria-pressed={answersAloud} aria-label="Read answers out" onClick={() => setComfort({ answersAloud: !answersAloud })}>
            <Icon name={answersAloud ? 'speaker' : 'silent'} size={26} />
          </button>
        </Top>
        <div style={{ margin: '-10px -16px 0' }}>
          <Listener mood={listening ? 'listening' : answer ? 'answer' : 'idle'} says={answer && !listening ? answer.say : ''} />
        </div>
        <Said aria-live="polite" $long={(answer !== null && !listening) || trouble !== null}>
          <p>{say}</p>
          {listening && !heard && <small>Your browser turns your voice into words.</small>}
        </Said>
        <Slot>
          {answer && !listening && (
            <Card key={answer.card.to + answer.card.title} href={answer.card.to}>
              <Art name={answer.card.art} alt="" width={116} loading="eager" style={{ height: 116 }} />
              <span>
                <b>{answer.card.title}</b>
                <span>{answer.card.text}</span>
              </span>
              <Icon name="forward" size={22} />
            </Card>
          )}
        </Slot>
        <Chips role="group" aria-label="Things you can ask">
          {suggestions.map(({ label, words }) => (
            <button key={label} type="button" onClick={() => put(words)}>
              {label}
            </button>
          ))}
        </Chips>
        <Form onSubmit={submit}>
          <input
            aria-label="Ask in your own words"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              voice.forget();
            }}
            placeholder="Or type it"
            maxLength={200}
            autoComplete="off"
            enterKeyHint="send"
          />
          {(mayListen || typed) && <Go type="submit" $live={listening && !typed} aria-label={typed ? 'Send' : listening ? 'Stop listening' : 'Speak'}>
            <Icon name={typed ? 'send' : listening ? 'stop' : 'microphone'} size={26} />
          </Go>}
        </Form>
        <AppNav />
      </Column>
    </Screen>
  );
}
