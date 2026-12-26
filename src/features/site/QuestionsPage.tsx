'use client';

import { useId, useState } from 'react';
import styled from 'styled-components';
import { Hidden } from '@/components/Hidden';
import { useTerms } from '@/features/pricing/TermsProvider';
import { Robot } from '@/features/robot/Robot';
import { searchHelp } from '@/features/support/answers';
import { color, motion, rem } from '@/theme';
import { BigLink, field, Headline, Lead, line, Section, Toggle } from './parts';
import { businessQuestions, earnerQuestions } from './questions';
import { SitePage } from './SitePage';
import { type, wide } from './size';

const Top = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
`;

const Finder = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin-top: 30px;

  input { ${field} flex: 1 1 300px; width: auto; min-width: 0; height: 72px; padding: 0 30px; border-radius: 36px; font-size: ${rem(20)}; }
`;

const Item = styled.div`
  border-top: 1.5px solid ${line};

  h2 { font: inherit; }
  h2 button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    width: 100%;
    min-height: 92px;
    padding: 20px 0;
    font-size: ${type(23, 2.7, 40)};
    font-weight: 300;
    line-height: 1.15;
    letter-spacing: -0.025em;
    text-align: left;
  }
  h2 button[aria-expanded='true'] { font-weight: 700; }
  > p { max-width: 800px; padding-bottom: 34px; color: ${color.textSoft}; font-size: ${type(19, 1.7, 24)}; animation: ${motion.unfold} 0.25s ease-out; }
`;

const Plus = styled.svg`
  flex: none;
  width: 44px;
  height: 44px;
  padding: 11px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  transition: transform 0.3s cubic-bezier(0.2, 0.9, 0.3, 1), background-color 0.2s;

  button[aria-expanded='true'] & { background: ${color.money}; color: ${color.ink}; transform: rotate(45deg); }
`;

const Nothing = styled.p`
  margin-bottom: 34px;
  font-size: ${type(24, 2.6, 38)};
  font-weight: 300;
  line-height: 1.25;
  overflow-wrap: anywhere;
`;

const Stuck = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
  padding-top: 34px;
  border-top: 1.5px solid ${line};
`;

const sides = [
  { name: 'I want to earn', list: earnerQuestions },
  { name: 'I’m a business', list: businessQuestions },
] as const;

export function QuestionsPage() {
  const terms = useTerms();
  const [side, setSide] = useState(0);
  const [words, setWords] = useState('');
  const [open, setOpen] = useState<string | null>(() => earnerQuestions(terms)[0]!.q);
  const id = useId();
  const found = searchHelp(sides[side]!.list(terms), words);

  return (
    <SitePage
      invite={{ first: 'That’s it.', second: 'Ready when you are', label: 'Create my account', href: '/join' }}
    >
      <Section $top={wide(26, 4, 60)}>
        <Top>
          <Headline>
            Go on,
            <br />
            <b>ask</b>
          </Headline>
          <Robot mood={found.length ? 'happy' : 'sad'} width={340} style={{ width: wide(160, 24, 340) }} preload />
        </Top>
        <Finder>
          <input
            type="search"
            value={words}
            aria-label="Search the questions"
            placeholder="Try “bank” or “wrong answer”"
            onChange={(e) => {
              setWords(e.target.value);
              setOpen(null);
            }}
          />
          <Toggle role="group" aria-label="Who’s asking" $height={60}>
            {sides.map((s, i) => (
              <button
                key={s.name}
                type="button"
                aria-pressed={i === side}
                onClick={() => {
                  setSide(i);
                  setWords('');
                  setOpen(s.list(terms)[0]!.q);
                }}
              >
                {s.name}
              </button>
            ))}
          </Toggle>
        </Finder>
        <Hidden role="status">{words.trim() && `${found.length} ${found.length === 1 ? 'question' : 'questions'} found`}</Hidden>
      </Section>

      <Section $top={wide(40, 5, 76)}>
        {found.map(({ q, a }, i) => {
          const isOpen = q === open;
          return (
            <Item key={q}>
              <h2>
                <button type="button" aria-expanded={isOpen} aria-controls={isOpen ? `${id}-${i}` : undefined} onClick={() => setOpen(isOpen ? null : q)}>
                  {q}
                  <Plus viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M11 4 V18 M4 11 H18" />
                  </Plus>
                </button>
              </h2>
              {isOpen && <p id={`${id}-${i}`}>{a}</p>}
            </Item>
          );
        })}
        {!found.length && <Nothing>Nothing here about “{words.trim()}”. A person can help.</Nothing>}
        <Stuck>
          <Lead>Still stuck?</Lead>
          <BigLink href={side ? '/contact/business' : '/contact'} $tone="glass">
            Write to us
          </BigLink>
        </Stuck>
      </Section>
    </SitePage>
  );
}
