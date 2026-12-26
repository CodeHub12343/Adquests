'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Pair, Badge, bad, Dim, fine, Line, look, Mark, Row, TextArea, useIntoView } from './parts';
import { Act, Label, Soft, Subtitle, Title, Wrap } from '@/features/portal/parts';
import { type, wide } from '@/features/site/size';
import { shortMoney } from '@/lib/money';
import { capital, inWords } from '@/lib/words';
import { color, rem } from '@/theme';
import { failed, leastReason } from './actions';
import { judgeBusiness, stopClient } from './commands';
import type { Client, Verdict } from './types';
import { useAdmin, useDo } from './useAdmin';

const states: Record<Verdict, [string, string]> = { yes: ['Approved', fine], more: ['Asked for more', look], no: ['Turned down', bad] };

/** The form they filled in, as a sheet of paper. */
export const Paper = styled.article`
  align-self: start;
  padding: ${wide(22, 2.8, 42)};
  border-radius: 38px;
  background: ${color.shell};
  color: ${color.ink};

  textarea { box-shadow: inset 0 0 0 1.5px ${color.ink}; }
  [role='status'] { color: ${color.ink}; }
`;

const PaperTitle = styled.h2`
  margin-top: 2px;
  font-size: ${type(32, 4, 56)};
  font-weight: 800;
  font-style: italic;
  line-height: 1;
  letter-spacing: -0.04em;
  overflow-wrap: anywhere;
`;

const Check = styled.li`
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr);
  gap: 16px;
  align-items: center;
  min-height: 76px;
  border-top: 1.5px solid rgba(9, 38, 31, 0.18);
  line-height: 1.35;

  > span:first-child { display: flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 50%; }
  strong { display: block; font-size: ${rem(18)}; }
`;

export const onPaper = { background: 'none', color: color.ink, boxShadow: `inset 0 0 0 1.5px ${color.ink}` };

const nowRunning = (c: Client) => (c.stopped ? 'Every ad stopped. Anyone halfway through still gets paid.' : `${c.about}. ${c.running ? `${capital(inWords(c.running))} ${c.running === 1 ? 'ad' : 'ads'} running` : 'Nothing running'}, ${shortMoney(c.spent)} spent`);

export function BusinessesPage() {
  const { a } = useAdmin();
  const doing = useDo();
  const { applicants } = a;
  const [id, setId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const b = applicants.find((x) => x.id === id) ?? applicants.find((x) => !x.verdict) ?? applicants[0];
  const wrong = b ? failed(b.checks) : 0;
  const details = useIntoView<HTMLElement>(b?.id ?? '');

  const decide = (verdict: Verdict, text: string) => {
    if (!b) return;
    // A real one has somebody reading the answer, so it needs a reason. Once it's decided it leaves this list.
    const short = b.real && verdict !== 'yes' && note.trim().length < leastReason;
    const no = b.verdict === 'yes' || b.verdict === 'no' ? 'This one’s already decided.' : short ? 'Write a line first. They’ll see it.' : wrong && verdict === 'yes' ? `You can’t yet. ${wrong === 1 ? 'One check hasn’t' : `${capital(inWords(wrong))} checks haven’t`} passed.` : 'You’ve already asked them.';
    if (!doing.run(judgeBusiness(b.id, verdict, note), b.real ? `${b.name}: ${text.charAt(0).toLowerCase()}${text.slice(1)}` : text, no)) return;
    setNote('');
    setId(b.real ? null : b.id);
  };

  return (
    <Pair>
      <div>
        <Title>
          Are they <b>who they say?</b>
        </Title>
        <Soft style={{ maxWidth: 520, marginTop: 14 }}>Nobody can run an ad until you’ve said yes here.</Soft>
        <Subtitle style={{ marginTop: 38 }}>
          New <b>today</b>
        </Subtitle>
        <div style={{ marginTop: 14 }}>
          {!applicants.length && <Dim as="p">Nobody’s waiting.</Dim>}
          {applicants.map((x) => (
            <Row key={x.id} type="button" aria-pressed={x === b} onClick={() => { setId(x.id); setNote(''); doing.hush(); }}>
              <Badge name={x.name} size={56} />
              <span>
                <strong>{x.name}</strong>
                <Dim>{x.about}</Dim>
              </span>
              {x.verdict && <b style={{ color: states[x.verdict][1] }}>{states[x.verdict][0]}</b>}
            </Row>
          ))}
        </div>
        <Subtitle style={{ marginTop: 44 }}>
          Already <b>with us</b>
        </Subtitle>
        <div style={{ marginTop: 14 }}>
          {a.clients.map((c) => (
            <Line key={c.id}>
              <Badge name={c.name} size={48} />
              <span className="words" style={{ flexBasis: 180 }}>
                <strong>{c.name}</strong>
                <Dim>{nowRunning(c)}</Dim>
              </span>
              <Act aria-label={`${c.stopped ? 'Start' : 'Stop'} ads from ${c.name}`} onClick={() => doing.run(stopClient(c.id, !c.stopped), c.stopped ? `${c.name}’s ads can run again.` : `${c.name}’s ads have stopped.`)}>
                {c.stopped ? 'Start again' : 'Stop their ads'}
              </Act>
            </Line>
          ))}
        </div>
      </div>
      {b && (
      <Paper ref={details} aria-live="polite">
        <p style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{b.about}</p>
        <PaperTitle>{b.name}</PaperTitle>
        <p style={{ margin: '12px 0 22px' }}>{b.wants}</p>
        <ul>
          {b.checks.map((c) => (
            <Check key={c.name}>
              <span style={{ background: c.ok ? color.edge : color.money }}>
                <Mark ok={c.ok} size={20} tint={color.ink} label={c.ok ? 'Passed' : 'Look at this'} />
              </span>
              <span>
                <strong>{c.name}</strong>
                {c.text}
              </span>
            </Check>
          ))}
        </ul>
        {b.real && (
          <Label style={{ marginTop: 18 }}>
            If it isn’t a yes, what should they know?
            <TextArea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Label>
        )}
        <p role="status" style={{ minHeight: '1.5em', margin: '18px 0 14px', fontWeight: 700 }}>
          {doing.said.text || (b.verdict ? `${states[b.verdict][0]}.` : wrong ? `${capital(inWords(wrong))} ${wrong === 1 ? 'thing doesn’t' : 'things don’t'} add up.` : 'Everything matches.')}
        </p>
        <Wrap>
          <Act $tone="primary" style={{ background: color.ink, color: color.white }} onClick={() => decide('yes', 'They’re in.')}>
            {b.verdict === 'yes' ? 'Approved' : 'Let them in'}
          </Act>
          <Act style={{ ...onPaper, minHeight: 54 }} onClick={() => decide('more', wrong ? 'We’ve asked for what’s missing.' : 'We’ve asked them to get in touch.')}>
            Ask for more
          </Act>
          <Act style={{ ...onPaper, minHeight: 54 }} onClick={() => decide('no', 'Turned down. We’ve told them why and how to appeal.')}>
            Turn down
          </Act>
        </Wrap>
      </Paper>
      )}
    </Pair>
  );
}
