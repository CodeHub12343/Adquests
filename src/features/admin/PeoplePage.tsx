'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { rankPlace, ranks } from '@/data/ranks';
import { Act, ActLink, Figure, Head, Label, Main, Panel, Tabs, Title, Wrap } from '@/features/portal/parts';
import { type } from '@/features/site/size';
import { dayName } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { lookedAtEmail, pausePayouts } from './commands';
import { bad, Dim, fine, Line, look, Nothing, Row, Search, Status, TextArea, useIntoView } from './parts';
import type { Person } from './types';
import { useAdmin, useDo, useShownEmails } from './useAdmin';

const shows = ['All', 'New', 'ID needed', 'Paused'] as const;
const stateOf = (p: Person) => (p.paused ? 'Paused' : p.needsId ? 'ID needed' : p.isNew ? 'New' : 'Fine');
const stateColor = { Fine: fine, New: color.sky, 'ID needed': look, Paused: bad };
const art = (p: Person) => ranks[rankPlace(p.rank)]!.art;
/** Real addresses arrive covered up, so this can only say which ones might match. */
const sameCovered = (covered: string, find: string) => find.includes('@') && covered.includes('@') && covered[0] === find[0] && covered.split('@')[1] === find.split('@')[1];
const hidden = (email: string) => `${email[0]}•••••@${email.split('@')[1]}`;

const Three = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 6.6rem), 1fr));
  gap: 16px;
  margin-top: 26px;
`;

const Card = styled(Panel)`
  align-self: start;
  strong { font-size: ${rem(17)}; }
`;

function People() {
  const { a } = useAdmin();
  const doing = useDo();
  const now = new Date();
  const [q, setQ] = useState('');
  const [show, setShow] = useState<(typeof shows)[number]>('All');
  const [id, setId] = useState(a.people[0]!.id);
  const [seen, setSeen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [why, setWhy] = useState('');
  const shown = useShownEmails();
  const find = q.trim().toLowerCase();
  const list = a.people.filter((p) => (show === 'All' || stateOf(p) === show) && (!find || p.name.toLowerCase().includes(find) || (p.real ? sameCovered(p.email, find) : p.email.toLowerCase() === find)));
  const p = a.people.find((x) => x.id === id) ?? a.people[0]!;

  const details = useIntoView<HTMLElement>(id);

  const pick = (next: string) => {
    setId(next);
    setSeen(false);
    setAsking(false);
    setWhy('');
    doing.hush();
  };
  const change = () => {
    if (!asking) {
      doing.hush();
      return setAsking(true);
    }
    if (doing.run(pausePayouts(p.id, !p.paused, why), p.paused ? `${p.name} can take money out again.` : `Paused. ${p.name} keeps every cent and can ask us to look again.`, 'Write a reason first.')) {
      setAsking(false);
      setWhy('');
    }
  };

  return (
    <>
      <Head>
        <Title>
          Who are you <b>looking for?</b>
        </Title>
        <Search aria-label="Find a person" placeholder="Name or full email" value={q} maxLength={80} onChange={(e) => { setQ(e.target.value); setShow('All'); }} />
      </Head>
      <Main style={{ marginTop: 26 }}>
        <div>
          <Tabs aria-label="Show">
            {shows.map((s) => (
              <button key={s} type="button" aria-pressed={s === show} onClick={() => setShow(s)}>
                {s}
              </button>
            ))}
          </Tabs>
          <div style={{ marginTop: 18 }}>
            {list.map((x) => (
              <Row key={x.id} type="button" aria-pressed={x === p} onClick={() => pick(x.id)}>
                <Art name={art(x)} alt="" width={56} />
                <span>
                  <strong>{x.name}</strong>
                  <b style={{ color: stateColor[stateOf(x)], fontWeight: 600 }}>{stateOf(x)}</b>
                  <Dim>, {x.rank}</Dim>
                </span>
                <Figure $size={rem(28)}>{formatMoney(x.wallet)}</Figure>
              </Row>
            ))}
          </div>
          <p role="status" style={{ marginTop: 18 }}>{list.length ? '' : 'Nobody here by that name. Try their full email.'}</p>
        </div>
        <Card ref={details} as="article" $fill={color.raised} aria-live="polite">
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <Art name={art(p)} alt="" width={96} />
            <div>
              <h2 style={{ fontSize: type(32, 3.4, 48), fontWeight: 800, fontStyle: 'italic', lineHeight: 1, letterSpacing: '-0.03em' }}>{p.name}</h2>
              <Dim as="p" style={{ marginTop: 6 }}>
                {p.rank}, joined in {p.joined}
              </Dim>
            </div>
          </div>
          <Three>
            {[
              [formatMoney(p.wallet), 'in the wallet'],
              [formatMoney(p.earned), 'earned in all'],
              [`${p.right}%`, 'right first time'],
            ].map(([n, text]) => (
              <div key={text}>
                <Figure $size={type(24, 2.3, 36)}>{n}</Figure>
                <Dim>{text}</Dim>
              </div>
            ))}
          </Three>
          <div style={{ marginTop: 26 }}>
            <Line style={{ minHeight: 60 }}>
              <span className="words">
                <Dim>{p.email.includes('@') ? 'Email' : 'Phone'}</Dim>
                <strong>{p.real ? (seen && shown[p.id]) || p.email : seen ? p.email : hidden(p.email)}</strong>
              </span>
              <Act
                onClick={() => {
                  if (seen) {
                    doing.hush();
                    setSeen(false);
                  } else if (doing.run(lookedAtEmail(p.id), 'We noted that you looked.')) setSeen(true);
                }}
              >
                {seen ? 'Hide' : 'Show'}
              </Act>
            </Line>
            {p.history.slice(0, 5).map((h) => (
              <Line key={h.at + h.text} style={{ minHeight: 0 }}>
                <span className="words">
                  <Dim>{dayName(new Date(h.at), now)}</Dim>
                  <strong>{h.text}</strong>
                </span>
              </Line>
            ))}
          </div>
          {asking && (
            <Label style={{ marginTop: 14 }}>
              Why? {p.name} will see this.
              <TextArea rows={2} autoFocus maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} />
            </Label>
          )}
          <Status said={doing.said} />
          <Wrap style={{ marginTop: 8 }}>
            <Act $tone="white" onClick={change}>
              {p.paused ? 'Start payouts again' : 'Pause payouts'}
            </Act>
            {asking && <Act onClick={() => { setAsking(false); doing.hush(); }}>Never mind</Act>}
            <ActLink href="/admin/audit-logs">Everything we’ve done</ActLink>
          </Wrap>
        </Card>
      </Main>
    </>
  );
}

export function PeoplePage() {
  const { a } = useAdmin();
  return a.people.length ? <People /> : <Nothing first="Nobody" second="yet" text="People show up here once they’ve signed up." />;
}
