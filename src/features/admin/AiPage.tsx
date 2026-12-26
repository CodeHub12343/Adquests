'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Robot } from '@/features/robot/Robot';
import { BigSwitch, Figure, Half, Head, Panel, Soft, Subtitle, Title } from '@/features/portal/parts';
import { narrow } from '@/features/site/size';
import { formatMoney, shortMoney } from '@/lib/money';
import { color, layer, rem } from '@/theme';
import { flipJob, setCap, setSure } from './commands';
import { jobs, sureOf } from './jobs';
import { Dim, fine, Line, look, Pair, Slide, Status } from './parts';
import type { JobId } from './types';
import { useAdmin, useDo } from './useAdmin';

const Jobs = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 132px;
    padding: 14px 8px;
    border-radius: 28px;
    background: ${layer.fill};
    font-weight: 700;
    line-height: 1.2;
    transition: background-color 0.2s;
  }
  button:hover { background: ${layer.chosen}; }
  button[aria-pressed='true'] { background: ${color.white}; color: ${color.ink}; }
  small { font-size: ${rem(15)}; font-weight: 600; }
  ${narrow} { gap: 8px; button { min-height: 124px; font-size: ${rem(15)}; } }
`;

const Meter = styled.div`
  height: 16px;
  margin-top: 12px;
  border-radius: 8px;
  background: ${color.track};

  div { height: 16px; border-radius: 8px; }
`;

const never = [
  ['Move money', 'Fixed rules work out every reward, not the AI'],
  ['Close someone’s account', 'Only a person can, and they have to say why'],
  ['Make things up about a product', 'It only uses what the business has approved'],
  ['Mark someone down for a bad review', 'One star pays the same as five'],
] as const;

/** A slider that only saves, and only writes in the log, once they let go. */
function useLetGo(saved: number, save: (value: number) => boolean) {
  const [held, setHeld] = useState<number | null>(null);
  return {
    value: held ?? saved,
    onChange: (v: number) => setHeld(v),
    onDone: (v: number) => {
      if (held !== null && v !== saved) save(v);
      setHeld(null);
    },
  };
}

function Sureness({ id, saved, save, sures }: { id: JobId; saved: number; save: (value: number) => boolean; /** How sure it was each time lately. */ sures: readonly number[] }) {
  const slide = useLetGo(saved, save);
  const v = slide.value;
  return (
    <>
      <label htmlFor={`sure-${id}`} style={{ display: 'block', marginTop: 20, fontWeight: 700 }}>
        Ask a person if it’s less than {v}% sure
      </label>
      <Slide id={`sure-${id}`} aria-valuetext={`${v}%`} min={50} max={99} {...slide} />
      <p style={{ marginTop: 4 }}>{v >= 95 ? 'Very careful. A lot more will land on your team.' : v < 70 ? 'That’s loose. It will get more of them wrong.' : 'Careful enough for most days.'}{sures.length >= 5 && ` In the last week, that would have sent you ${sures.filter((s) => s < v).length} of ${sures.length}.`}</p>
    </>
  );
}

export function AiPage() {
  const { a } = useAdmin();
  const doing = useDo();
  const [id, setId] = useState<JobId>('marking');
  const job = jobs.find((j) => j.id === id)!;
  const on = !a.ai.off[id];
  const cap = useLetGo(a.ai.cap, (v) => doing.run(setCap(v), `The AI can’t spend more than ${shortMoney(v)} a month.`));
  const share = a.ai.spent / cap.value;
  const working = jobs.filter((j) => !a.ai.off[j.id] && !j.later).length;
  const use = a.aiUse;
  const did = use.jobs[id];
  const now = new Date();
  const monthLong = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  // The first days of a month say too little about the rest of it.
  const heading = now.getUTCDate() >= 3 ? Math.round((a.ai.spent / now.getUTCDate()) * monthLong) : null;

  return (
    <>
      <Pair>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Robot framing="head" width={150} mood={on ? 'idle' : 'asleep'} says={id + on} label="The robot. Press it to play" preload />
            <Title>
              What the AI <b>may do</b>
            </Title>
          </div>
          <Jobs role="group" aria-label="What the AI does" style={{ marginTop: 20 }}>
            {jobs.map((j) => {
              const off = !!a.ai.off[j.id];
              return (
                <button key={j.id} type="button" aria-pressed={j.id === id} aria-label={`${j.name}, ${off ? 'off' : 'on'}`} onClick={() => { setId(j.id); doing.hush(); }}>
                  <Art name={j.art} alt="" width={60} style={{ height: 56, objectFit: 'contain', opacity: off ? 0.4 : 1 }} />
                  {j.name}
                  {off && <small>Off</small>}
                </button>
              );
            })}
          </Jobs>
        </div>
        <div>
          <Panel as="section" $fill={color.raised} aria-live="polite">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
              <Subtitle>
                <b>{job.name}</b>
              </Subtitle>
              <BigSwitch on={on} label={job.name} onChange={(next) => doing.run(flipJob(id, next), next ? `${job.name} is on again.` : `${job.name} is off.`)} />
            </div>
            <p style={{ marginTop: 10, fontSize: rem(19) }}>{job.does}</p>
            <p style={{ marginTop: 10, fontWeight: 600, color: on && !job.later && use.company ? fine : look }}>{job.later ?? (!on ? `Off. ${job.without}` : use.company ? 'On and working.' : `Waiting for an AI company. ${job.without}`)}</p>
            {did && (
              <p style={{ marginTop: 6 }}>
                Asked {did.calls.toLocaleString('en-US')} {did.calls === 1 ? 'time' : 'times'} this month, for {formatMoney(did.spent)}.{did.failed > 0 && ` ${did.failed} didn’t work.`}
              </p>
            )}
            {job.sure !== undefined && on && <Sureness key={id} id={id} saved={sureOf(a, id)} sures={use.sures[id] ?? []} save={(v) => doing.run(setSure(id, v), `Saved. Under ${v}% goes to a person.`)} />}
            <div style={{ marginTop: 14 }}>
              <Status said={doing.said} />
            </div>
          </Panel>
          <section style={{ marginTop: 34 }}>
            <Head>
              <Subtitle>
                Spent <b>this month</b>
              </Subtitle>
              <Figure $size={rem(44)}>{shortMoney(a.ai.spent)}</Figure>
            </Head>
            <Meter aria-hidden="true">
              <div style={{ width: `${Math.min(100, share * 100)}%`, background: share > 0.9 ? look : color.bar }} />
            </Meter>
            <label htmlFor="cap" style={{ display: 'block', marginTop: 16, fontWeight: 700 }}>
              Never more than {shortMoney(cap.value)}
            </label>
            <Slide id="cap" aria-valuetext={shortMoney(cap.value)} min={1_000} max={2_000_000} step={1_000} {...cap} />
            <Soft style={{ color: share > 0.9 ? look : undefined }}>
              {share >= 1 ? 'You’re already past that. The AI would stop now, and people would carry on without it.' : share > 0.9 ? 'You’d hit that within days.' : heading === null ? 'It’s early in the month.' : `At this rate you’ll finish the month around ${shortMoney(Math.round(heading / 100) * 100)}.`}
            </Soft>
            <Soft style={{ marginTop: 6 }}>{working} of {jobs.length} jobs are on.</Soft>
            <Soft style={{ marginTop: 6 }}>
              {!use.company ? 'No AI company is connected, so nothing is being asked or paid for.' : use.company.acted ? 'No AI company is connected yet. This computer acts out the answers, and these costs are made up.' : `Answers come from ${use.company.name} (${use.company.model}).`}
            </Soft>
          </section>
        </div>
      </Pair>
      <section style={{ marginTop: 60 }}>
        <Subtitle>
          What it can <b>never do</b>
        </Subtitle>
        <Half $gap="0 48px" style={{ marginTop: 16 }}>
          {never.map(([name, text]) => (
            <Line key={name} style={{ flexWrap: 'nowrap' }}>
              <Art name="lock" alt="" width={46} />
              <span className="words" style={{ flexBasis: 0 }}>
                <strong>{name}</strong>
                <Dim>{text}</Dim>
              </span>
            </Line>
          ))}
        </Half>
      </section>
    </>
  );
}
