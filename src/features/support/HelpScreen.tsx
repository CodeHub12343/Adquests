'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Title } from '@/components/Title';
import { useMember } from '@/features/account/useMember';
import { useTerms } from '@/features/pricing/TermsProvider';
import { accountPaths } from '@/features/profile/paths';
import { Robot } from '@/features/robot/Robot';
import { plural } from '@/lib/words';
import { color, fit, rem } from '@/theme';
import { commonQuestions, searchHelp } from './answers';
import { MessagesSheet, type Showing } from './MessagesSheet';
import { markRead, useSupport } from './useSupport';

const Standing = styled(Robot)`
  position: absolute;
  right: -18px;
  top: ${fit(-6, 6)};
`;

const Heading = styled(Title)`
  min-height: ${fit(92, 134)};
  margin: ${fit(4, 26)} 2px 0;
  line-height: 1.02;

  b { display: block; }
`;

const Search = styled.input`
  flex: none;
  width: calc(100% + 4px);
  height: 56px;
  margin: 0 -2px 12px;
  padding: 0 24px;
  border: 0;
  border-radius: 28px;
  background: ${color.deep};
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.37);
  color: ${color.white};
  font-size: ${rem(18)};

  &::placeholder { color: ${color.textDim}; opacity: 1; }
  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;

const List = styled.div`
  margin: 0 -12px 16px;
`;

const Item = styled.div`
  border-radius: 26px;
  transition: background-color 0.2s;

  &:hover { background: rgba(255, 255, 255, 0.087); }
  &[data-open] { background: rgba(255, 255, 255, 0.12); }
  :root[data-contrast] &[data-open] { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }

  h2 { font-size: ${rem(18)}; font-weight: 600; line-height: 1.3; }
  button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 53px; padding: 12px 14px; border-radius: 26px; font-weight: 600; text-align: left; }
  svg { flex: none; color: ${color.edge}; }
  p { padding: 0 38px 15px 14px; margin-top: -4px; color: ${color.textSoft}; font-size: ${rem(16)}; line-height: 1.45; }
`;

const None = styled.p`
  margin: 30px 24px;
  font-size: ${rem(19)};
  font-weight: 600;
  line-height: 1.4;
  text-align: center;
`;

const Contact = styled.div`
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  gap: 10px;
  margin-top: auto;
`;

export function HelpScreen() {
  const { rank } = useMember();
  const threads = useSupport();
  const asked = useSearchParams().get('open');
  const [words, setWords] = useState('');
  const terms = useTerms();
  const [open, setOpen] = useState<string | null>(() => commonQuestions(rank, terms)[0]!.q);
  const [showing, setShowing] = useState<Showing | null>(() => (threads.some((t) => t.id === asked) ? { thread: asked! } : null));
  const found = searchHelp(commonQuestions(rank, terms), words);
  const unread = threads.filter((t) => t.unread);

  const close = () => {
    if (showing && showing !== 'new' && showing !== 'list') markRead(showing.thread);
    setShowing(null);
  };
  const openMessages = () => {
    const only = unread.length === 1 ? unread[0]! : threads.length === 1 ? threads[0]! : null;
    setShowing(only ? { thread: only.id } : 'list');
  };

  return (
    <Frame
      back={accountPaths.profile}
      backLabel="Back to profile"
      top={<Standing mood="wave" width={190} preload style={{ width: fit(128, 190) }} />}
    >
      <Heading $size={42}>
        What’s <b>up?</b>
      </Heading>
      <Search
        type="search"
        aria-label="Search help"
        value={words}
        onChange={(e) => {
          setWords(e.target.value);
          setOpen(null);
        }}
        placeholder="Search help"
        maxLength={80}
        autoComplete="off"
      />
      <List>
        {found.map(({ q, a }, i) => {
          const on = q === open;
          return (
            <Item key={q} data-open={on || undefined}>
              <h2>
                <button type="button" aria-expanded={on} aria-controls={`answer-${i}`} onClick={() => setOpen(on ? null : q)}>
                  {q}
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <path d={on ? 'M3 9 H15' : 'M3 9 H15 M9 3 V15'} />
                  </svg>
                </button>
              </h2>
              <p id={`answer-${i}`} hidden={!on}>
                {a}
              </p>
            </Item>
          );
        })}
        <div role="status">{!found.length && <None>I don’t have an answer for that. A person will.</None>}</div>
      </List>
      <Contact>
        {threads.length > 0 && (
          <Button $tone="glass" $size={17} onClick={openMessages}>
            {unread.length ? plural(unread.length, 'new reply', 'new replies') : 'My messages'}
          </Button>
        )}
        <Button $tone="white" $size={17} onClick={() => setShowing('new')}>
          Ask a person
        </Button>
      </Contact>
      <MessagesSheet showing={showing} onShow={setShowing} onClose={close} />
    </Frame>
  );
}
