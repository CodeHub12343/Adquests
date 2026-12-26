'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { lesson, measures, reportTable, rows, share, showMeasure, type Row } from '@/features/business/report';
import type { Campaign, MailOften } from '@/features/business/types';
import { saveSettings, useBusiness, useMay } from '@/features/business/useBusiness';
import { type, wide } from '@/features/site/size';
import { toCsv } from '@/lib/csv';
import { fromDay, monthName, toMonth } from '@/lib/dates';
import { download } from '@/lib/download';
import { toPdf } from '@/lib/pdf';
import { color, rem } from '@/theme';
import { Select } from './builder/parts';
import { newCampaign } from './links';
import { Act, Bars, Empty, Figure, Half, Head, Main, rule, Said, Soft, Subtitle, Tabs, Title, TwoTone, Wrap } from './parts';

const Lesson = styled.div`
  font-weight: 600;

  p {
    color: ${color.white};
    font-size: ${type(24, 2.7, 38)};
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.02em;
    text-wrap: balance;
  }
`;

const Versus = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 3px;
  margin-top: 22px;

  button {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-height: 250px;
    padding: 22px ${wide(16, 2, 24)};
    background: ${color.card};
    text-align: left;
    transition: filter 0.2s;
  }
  button:hover { filter: brightness(1.1); }
  button:first-child { border-radius: 34px 8px 8px 34px; }
  button:last-child { border-radius: 8px 34px 34px 8px; }
  button:first-child[aria-pressed='true'] { background: ${color.slate}; }
  button:last-child[aria-pressed='true'] { background: ${color.brick}; }
  strong { font-size: ${rem(22)}; }
  :root[data-contrast] & button { box-shadow: inset 0 0 0 1.5px #fff; }
  :root[data-contrast] & button[aria-pressed='true'] { box-shadow: inset 0 0 0 5px #fff; }
`;

const mail: { id: MailOften; name: string; text: string }[] = [
  { id: 'never', name: 'Never', text: 'You can still see everything here.' },
  { id: 'week', name: 'Every Monday', text: 'You’ll get the short version on Monday mornings.' },
  { id: 'month', name: 'Every month', text: 'You’ll get it on the first of each month.' },
];

/** Two things side by side, with what people said about each. */
function TwoWay({ c }: { c: Campaign }) {
  const [picked, setPicked] = useState(0);
  const { sets } = c.results!;
  const votes = sets.find((s) => s.answers.length === 2);
  const who = sets.find((s) => s !== votes);
  const [a, z] = votes!.answers;
  const total = a!.people + z!.people;
  const winner = a!.people >= z!.people ? 0 : 1;
  const clear = share(Math.max(a!.people, z!.people), total) >= 60;
  const words = picked === winner ? `${votes!.lesson}${clear && c.status === 'running' ? ' That’s a clear lead, so you could stop here and save the rest of the money.' : ''}` : (who?.lesson ?? votes!.lesson);
  return (
    <Main $middle style={{ marginTop: 80 }}>
      <section>
        <Subtitle>
          <TwoTone text={c.plan.name} />
        </Subtitle>
        <Soft style={{ marginTop: 6 }}>
          {total.toLocaleString('en-US')} people have picked{c.status === 'running' && ' so far'}.
        </Soft>
        <Versus>
          {[a!, z!].map((side, i) => (
            <button key={side.text} type="button" aria-pressed={i === picked} onClick={() => setPicked(i)}>
              <strong>{side.text}</strong>
              <span>
                <Figure as="span" $size={type(52, 6, 84)} style={{ display: 'block' }}>
                  {side.people.toLocaleString('en-US')}
                </Figure>
                {share(side.people, total)} in 100
              </span>
            </button>
          ))}
        </Versus>
      </section>
      <p aria-live="polite" style={{ fontSize: type(22, 2.1, 29), fontWeight: 300, lineHeight: 1.32 }}>
        {words}
      </p>
    </Main>
  );
}

export function ReportsPage() {
  const may = useMay();
  const b = useBusiness();
  const [when, setWhen] = useState<'all' | 'month'>('all');
  const [measure, setMeasure] = useState(0);
  const [said, setSaid] = useState('');
  const now = new Date();
  const m = measures[measure]!;
  const ever = rows(b);
  const list = when === 'all' ? ever : rows(b, toMonth(now));
  const first = [...b.bills].sort((x, y) => x.month.localeCompare(y.month))[0];
  const start = first && monthName(fromDay(`${first.month}-01`));
  const since = start ? `Since ${start}` : 'All of it';
  const versus = b.campaigns.find((c) => c.plan.questions.length === 1 && c.results?.sets.some((s) => s.answers.length === 2));
  const often = mail.find((x) => x.id === b.mailOften) ?? mail[0]!;

  if (!ever.length)
    return (
      <>
        <Title>
          What <b>worked</b>
        </Title>
        <Empty text="Once people take part in a campaign, you’ll see here what worked and what didn’t." href={may('make') ? newCampaign : undefined} label="Make a campaign" />
      </>
    );

  const values = list.flatMap((r) => r[m] ?? []);
  const star = m === 'Cost per person' ? Math.min(...values) : Math.max(...values);
  const row = (r: Row) => ({ name: r.name, value: r[m] ?? 0, label: showMeasure(m, r[m]), lit: r[m] === star });
  const period = when === 'all' ? since : 'This month';

  return (
    <>
      <Head>
        <Title>
          What <b>worked</b>
        </Title>
        <Wrap>
          <Select
            aria-label="When"
            value={when}
            style={{ width: 'auto', minWidth: 210 }}
            onChange={(e) => {
              setWhen(e.target.value as typeof when);
              setSaid('');
            }}
          >
            <option value="all">{since}</option>
            <option value="month">This month</option>
          </Select>
          <Act
            $height={56}
            aria-label="Save as PDF"
            onClick={() => {
              const table = reportTable(list).map(([name, people, cost, , stars, spent]) => [name!, people!, cost!, stars!, spent!]);
              download('adquests-report.pdf', 'application/pdf', toPdf({ title: `${b.company.name}: what worked`, notes: [`${period}. Our fee is included.`, 'Totals only. No names.'], table, columns: [56, 230, 300, 420, 480] }));
              setSaid('Saved as a PDF. It has totals only, no names.');
            }}
          >
            PDF
          </Act>
          <Act
            $height={56}
            aria-label="Save as CSV"
            onClick={() => {
              download('adquests-report.csv', 'text/csv', toCsv(reportTable(list)));
              setSaid('Saved as a spreadsheet. It has totals only, no names.');
            }}
          >
            CSV
          </Act>
        </Wrap>
      </Head>
      <Said style={{ marginTop: 8 }}>{said}</Said>
      <Tabs aria-label="Compare by" style={{ marginTop: 14 }}>
        {measures.map((name, i) => (
          <button key={name} type="button" aria-pressed={i === measure} onClick={() => setMeasure(i)}>
            {name}
          </button>
        ))}
      </Tabs>
      <section style={{ marginTop: 26 }}>
        <Bars rows={list.map(row)} widest={76} height={40} rowHeight={62} first={210} size={20} stack />
        <p aria-live="polite" style={{ maxWidth: 760, marginTop: 16, fontSize: rem(20) }}>
          {lesson(list, m, when === 'month' ? 'this month' : start ? `since ${start}` : 'so far')}
        </p>
      </section>

      {b.learned && (
        <section style={{ marginTop: 76 }}>
          <Wrap $gap={20}>
            <Art name="smile" alt="" width={80} />
            <Title as="h2" style={{ fontSize: type(32, 3.8, 54) }}>
              Here’s what I <b>picked up</b>
            </Title>
          </Wrap>
          <Half $gap={`44px ${wide(24, 5, 80)}`} style={{ marginTop: 36 }}>
            <Lesson style={{ color: color.moneySoft }}>
              They remember<p>{b.learned.remember}</p>
            </Lesson>
            <Lesson style={{ color: color.careful }}>
              They got wrong<p>{b.learned.wrong}</p>
            </Lesson>
            <Lesson style={{ color: color.waiting }}>
              They like<p>{b.learned.like}</p>
            </Lesson>
            <Lesson style={{ color: color.wrong }}>
              It puts them off<p>{b.learned.off}</p>
            </Lesson>
          </Half>
        </section>
      )}

      {versus && <TwoWay c={versus} />}

      <Head as="section" style={{ marginTop: 70, paddingTop: 28, borderTop: `1.5px solid ${rule}` }}>
        <div>
          <Subtitle>
            Send it to <b>my inbox</b>
          </Subtitle>
          <Soft aria-live="polite" style={{ marginTop: 6 }}>
            {often.text}
          </Soft>
        </div>
        <Tabs aria-label="How often">
          {mail.map((x) => (
            <button key={x.id} type="button" aria-pressed={x === often} onClick={() => void saveSettings({ mailOften: x.id })}>
              {x.name}
            </button>
          ))}
        </Tabs>
      </Head>
    </>
  );
}
