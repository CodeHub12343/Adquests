'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Act, Head, rule, Soft, Tabs, Title } from '@/features/portal/parts';
import { narrow } from '@/features/site/size';
import { toCsv } from '@/lib/csv';
import { dayAndTime, dayName, timeOfDay, toDay } from '@/lib/dates';
import { download } from '@/lib/download';
import { rem } from '@/theme';
import { Dim, Face, Search } from './parts';
import { staffNamed } from './staff';
import { topics } from './types';
import { useAdmin, whoDid } from './useAdmin';

const Entry = styled.li`
  display: grid;
  grid-template-columns: 120px 54px minmax(0, 2fr) minmax(0, 1.5fr);
  gap: 20px;
  align-items: center;
  min-height: 86px;
  padding: 8px 0;
  border-top: 1.5px solid ${rule};
  overflow-wrap: anywhere;

  p { font-size: ${rem(19)}; line-height: 1.3; }
  ${narrow} {
    grid-template-columns: 54px minmax(0, 1fr);
    gap: 4px 14px;
    padding: 14px 0;
    > * { grid-column: 2; }
    > *:nth-child(2) { grid-row: 1 / 4; grid-column: 1; align-self: start; }
  }
`;

const shows = ['Everything', ...topics] as const;
const page = 30;

export function LogPage() {
  const { a } = useAdmin();
  const now = new Date();
  const [show, setShow] = useState<(typeof shows)[number]>('Everything');
  const [q, setQ] = useState('');
  const [count, setCount] = useState(page);
  const [saved, setSaved] = useState(false);
  const find = q.trim().toLowerCase();
  const list = a.log.filter((l) => (show === 'Everything' || l.about === show) && (!find || `${whoDid(a, l.who)} ${l.did} ${l.why}`.toLowerCase().includes(find)));

  const save = () => {
    download(`admin-log-${toDay(now)}.csv`, 'text/csv', toCsv([['When', 'Who', 'What', 'Why', 'About'], ...list.map((l) => [dayAndTime(new Date(l.at), now), whoDid(a, l.who), l.did, l.why, l.about])]));
    setSaved(true);
  };

  return (
    <>
      <Head>
        <div>
          <Title>
            Who did what, <b>and why</b>
          </Title>
          <Soft style={{ marginTop: 12 }}>Nobody can change or delete a line here. Not even the owner.</Soft>
        </div>
        <Search aria-label="Search the log" placeholder="A name, a payment, a word" value={q} maxLength={80} onChange={(e) => { setQ(e.target.value); setSaved(false); }} />
      </Head>
      <Head style={{ marginTop: 26 }}>
        <Tabs aria-label="Show">
          {shows.map((s) => (
            <button key={s} type="button" aria-pressed={s === show} onClick={() => { setShow(s); setSaved(false); }}>
              {s}
            </button>
          ))}
        </Tabs>
        <Act aria-disabled={!list.length} onClick={() => list.length && save()}>
          <span role="status">{saved ? 'Saved' : 'Save as a spreadsheet'}</span>
        </Act>
      </Head>
      <ul style={{ marginTop: 22 }}>
        {list.slice(0, count).map((l) => {
          const at = new Date(l.at);
          const day = dayName(at, now);
          const who = staffNamed(a, l.who);
          return (
            <Entry key={l.id}>
              <Dim>{day === 'Today' ? timeOfDay(at) : day}</Dim>
              <Face name={who ? who.name.slice(0, who.name.startsWith('J') ? 2 : 1) : ''} art={who?.art ?? 'planet'} />
              <p>
                <b>{whoDid(a, l.who)}</b> {l.did}
              </p>
              <Dim>{l.why}</Dim>
            </Entry>
          );
        })}
      </ul>
      {list.length > count && <Act onClick={() => setCount(count + page)}>Show more</Act>}
      <p role="status" style={{ marginTop: 20 }}>
        {list.length ? '' : 'Nothing matches that.'}
      </p>
    </>
  );
}
