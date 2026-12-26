'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Act, Figure, Head, Panel, Soft, Title, Wrap } from '@/features/portal/parts';
import { narrow, type, wide } from '@/features/site/size';
import { formatMoney } from '@/lib/money';
import { capital, inWords } from '@/lib/words';
import { color, rem } from '@/theme';
import { judgeAnswer } from './commands';
import { Dim, look, Nothing, Row, Status, TextArea, useIntoView } from './parts';
import type { HeldAnswer, WhyHeld } from './types';
import { longestFirst, useAdmin, useDo, waited } from './useAdmin';

const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 7fr);
  gap: ${wide(24, 3.4, 56)};
  align-items: start;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

/** Exactly what they wrote, on paper. */
const Paper = styled.figure`
  margin-top: 14px;
  padding: ${wide(22, 2.4, 36)};
  border-radius: 34px 34px 34px 10px;
  background: ${color.shell};
  color: ${color.ink};

  figcaption { font-size: ${rem(17)}; line-height: 1.35; }
  blockquote { margin: 10px 0 0; font-size: ${type(22, 2.1, 30)}; font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; white-space: pre-line; }
`;

const Reasons = styled(Wrap)`
  margin-top: 14px;
`;

const whyHeld = (why: WhyHeld, sure?: number): string =>
  ({
    unsure: sure === undefined ? 'The AI wasn’t sure.' : `The AI was only ${sure}% sure.`,
    no: 'The AI said no twice, so they get a person.',
    same: 'They wrote the same words about another ad.',
    none: 'There’s no AI connected, so every answer comes to you.',
    off: 'Marking answers is switched off, so every answer comes to you.',
    cap: 'The AI has used up its money for this month.',
    often: 'They sent a lot of answers in a short time.',
    failed: 'The AI didn’t answer in time.',
  })[why];

const reasons = ['It doesn’t answer the question', 'It’s random letters or one word repeated', 'It’s copied from somewhere else'];

function Answers({ list }: { list: HeldAnswer[] }) {
  const doing = useDo();
  const now = new Date();
  const [id, setId] = useState<string | null>(null);
  const [no, setNo] = useState<string | null>(null);
  const h = list.find((x) => x.id === id) ?? list[0]!;
  const details = useIntoView<HTMLDivElement>(h.id);
  const money = formatMoney(h.reward);

  const open = (next: string) => {
    setId(next);
    setNo(null);
    doing.hush();
  };
  const decide = (verdict: 'yes' | 'no', why = '') => {
    if (!doing.run(judgeAnswer(h.id, verdict, why), verdict === 'yes' ? `${money} is in ${h.person}’s wallet.` : `Done. ${h.person} can see why, and the money’s back with the ad.`, 'Say why first. They’ll see it.')) return;
    setId(null);
    setNo(null);
  };

  return (
    <Columns>
      <div>
        <Title>
          {capital(inWords(list.length))} <b>to read</b>
        </Title>
        <div style={{ marginTop: 22 }}>
          {list.map((x) => (
            <Row key={x.id} type="button" aria-pressed={x === h} style={{ display: 'block', padding: '14px 0' }} onClick={() => open(x.id)}>
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                <strong style={{ fontSize: rem(19) }}>{x.person}</strong>
                <span style={{ color: now.getTime() - Date.parse(x.since) > 24 * 3_600_000 ? look : color.textSoft }}>{waited(x.since, now)}</span>
              </span>
              <Dim style={{ display: 'block' }}>
                {x.ad}, {formatMoney(x.reward)}
              </Dim>
            </Row>
          ))}
        </div>
      </div>
      <div ref={details}>
        <Head>
          <div>
            <Dim as="p">
              {h.person} on {h.ad}, for {h.business}
            </Dim>
            <Figure $size={type(48, 5.6, 84)} style={{ marginTop: 6 }}>
              {money}
            </Figure>
          </div>
        </Head>
        {h.answers.map((a, i) => (
          <div key={i}>
            <Paper>
              <figcaption>{a.question}</figcaption>
              <blockquote>{a.words}</blockquote>
            </Paper>
            <p style={{ margin: '10px 6px 0', color: look, fontWeight: 600 }}>{whyHeld(a.why, a.sure)}</p>
          </div>
        ))}
        <Soft style={{ maxWidth: 560, margin: '18px 6px 0' }}>Say yes to anything a real person could have meant. Short, badly spelled or harsh is fine. A bad review pays the same.</Soft>
        {no === null ? (
          <Wrap style={{ marginTop: 24 }}>
            <Act $tone="primary" onClick={() => decide('yes')}>
              Yes, pay {money}
            </Act>
            <Act style={{ minHeight: 54 }} onClick={() => { setNo(''); doing.hush(); }}>
              Not a real answer
            </Act>
          </Wrap>
        ) : (
          <Panel style={{ marginTop: 24 }}>
            <label htmlFor="why-not" style={{ fontWeight: 700 }}>
              Why not? {h.person} will see this.
            </label>
            <Reasons>
              {reasons.map((r) => (
                <Act key={r} aria-pressed={no === r} $tone={no === r ? 'white' : undefined} onClick={() => setNo(r)}>
                  {r}
                </Act>
              ))}
            </Reasons>
            <TextArea id="why-not" rows={2} maxLength={300} style={{ marginTop: 14, minHeight: 84 }} value={no} onChange={(e) => setNo(e.target.value)} />
            <Wrap style={{ marginTop: 16 }}>
              <Act $tone="primary" onClick={() => decide('no', no)}>
                Send it, and don’t pay
              </Act>
              <Act style={{ minHeight: 54 }} onClick={() => setNo(null)}>
                Go back
              </Act>
            </Wrap>
          </Panel>
        )}
        <Status said={doing.said} />
      </div>
    </Columns>
  );
}

export function AnswersPage() {
  const { a } = useAdmin();
  const list = longestFirst(a.answers);
  return list.length ? <Answers list={list} /> : <Nothing first="No answers" second="to read" text="When the AI isn’t sure about something a person wrote, it comes here. Their money’s set aside until you decide." />;
}
