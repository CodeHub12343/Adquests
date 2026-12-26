'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { useTerms } from '@/features/pricing/TermsProvider';
import { Robot } from '@/features/robot/Robot';
import { color, rem } from '@/theme';
import { Heading, Section } from '../parts';
import { earnerQuestions } from '../questions';
import { narrow, type, wide } from '../size';

/** The ones people ask before they join. The rest are on the questions page. */
const asked = ['Is this real money?', 'How much can I make?', 'Where does the money go?', 'What if I get a wrong answer?', 'Who can join?'];

/** Room kept for the robot's head on the right. */
const head = wide(116, 25, 330);

const List = styled.div`
  position: relative;
  margin-top: ${wide(22, 3.4, 50)};

  > section { padding-right: calc(${head} + ${wide(0, 3, 40)}); border-top: 2px solid ${color.track}; }
  h3 button { display: block; width: 100%; min-height: 60px; padding: 12px 0; font-size: ${type(22, 2.5, 34)}; font-weight: 700; line-height: 1.15; letter-spacing: -0.025em; text-align: left; }
  h3 button[aria-expanded='true'] { font-style: italic; font-weight: 800; }
  p { min-height: calc(${head} * 0.62); padding-bottom: 22px; font-size: ${type(18, 1.6, 23)}; line-height: 1.42; text-wrap: pretty; }

  ${narrow} {
    > section { padding-right: 0; }
    p { min-height: 118px; padding-right: 124px; }
  }
`;

const Head = styled.div`
  position: absolute;
  z-index: 2;
  right: 0;
  top: 0;
  width: ${head};
  transition: transform 0.6s cubic-bezier(0.3, 1.3, 0.4, 1);
`;

const All = styled(Link)`
  display: inline-flex;
  align-items: center;
  min-height: 48px;
  margin-top: 10px;
  font-size: ${rem(18)};
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 5px;
`;

/** The robot's head slides down the list to whichever question you open, and answers it. */
export function FairQuestions() {
  const terms = useTerms();
  const all = earnerQuestions(terms);
  const five = asked.flatMap((q) => all.find((x) => x.q === q) ?? []);
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = list.current;
    const robot = face.current;
    if (!box || !robot) return;
    const place = () => {
      const answer = box.querySelector<HTMLElement>('p');
      if (!answer) return;
      const row = answer.parentElement!;
      const room = box.clientHeight - robot.clientHeight;
      // Phones: beside the answer, under the question. Wide pages: level with the whole row.
      const beside = parseFloat(getComputedStyle(answer).paddingRight) > 0;
      const to = beside ? answer.offsetTop : row.offsetTop + (row.clientHeight - robot.clientHeight) / 2;
      robot.style.transform = `translateY(${Math.max(0, Math.min(room, to))}px)`;
    };
    place();
    const sized = new ResizeObserver(place);
    sized.observe(box);
    return () => sized.disconnect();
  }, [open]);

  return (
    <Section $top={wide(76, 12, 180)}>
      <Heading>
        Fair <b>questions</b>
      </Heading>
      <List ref={list}>
        {five.map(({ q, a }, i) => (
          <section key={q}>
            <h3>
              <button type="button" aria-expanded={i === open} onClick={() => setOpen(i)}>
                {q}
              </button>
            </h3>
            {i === open && <p>{a}</p>}
          </section>
        ))}
        <Head ref={face}>
          <Robot framing="head" mood={open === 3 ? 'thinking' : 'happy'} says={five[open]?.a} width={330} style={{ width: '100%' }} />
        </Head>
      </List>
      <All href="/faq">Every question</All>
    </Section>
  );
}
