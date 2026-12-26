'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Act, Figure, Head, rule, Soft, Tabs, Title } from '@/features/portal/parts';
import { narrow } from '@/features/site/size';
import { color, rem } from '@/theme';
import { tooHard } from './actions';
import { pauseQuestion, stopAd } from './commands';
import { bad, Dim, fine, look, Status } from './parts';
import { useAdmin, useDo } from './useAdmin';

const Ad = styled.div`
  display: grid;
  grid-template-columns: 70px minmax(0, 2.2fr) minmax(0, 2fr) 120px 140px;
  gap: 20px;
  align-items: center;
  min-height: 92px;
  padding: 10px 0;
  border-top: 1.5px solid ${rule};
  line-height: 1.35;

  strong { display: block; font-size: ${rem(21)}; }
  ${narrow} {
    grid-template-columns: 56px minmax(0, 1fr);
    gap: 6px 14px;
    padding: 14px 0;
    > *:nth-child(n + 3) { grid-column: 2; }
    > *:nth-child(4) { grid-row: 3; }
    > *:last-child { grid-row: 3; justify-self: end; }
  }
`;

const Question = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 2fr) 150px;
  gap: 24px;
  align-items: center;
  min-height: 86px;
  padding: 10px 0;
  border-top: 1.5px solid ${rule};

  strong { display: block; font-size: ${rem(20)}; line-height: 1.25; }
  > span:nth-child(2) { display: flex; align-items: center; gap: 14px; }
  > span:nth-child(2) > b { width: 88px; }
  ${narrow} { grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 14px 0; > button { justify-self: start; } }
`;

const Meter = styled.span`
  flex: 1;
  height: 14px;
  border-radius: 7px;
  background: ${color.track};

  i { display: block; height: 14px; border-radius: 7px; }
`;

const views = ['Ads', 'Questions'] as const;

export function RunningAdsPage() {
  const { a } = useAdmin();
  const doing = useDo();
  const [view, setView] = useState<(typeof views)[number]>('Ads');
  return (
    <>
      <Head>
        <Title>
          What people are <b>watching</b>
        </Title>
        <Tabs aria-label="Show">
          {views.map((v) => (
            <button key={v} type="button" aria-pressed={v === view} onClick={() => { setView(v); doing.hush(); }}>
              {v}
            </button>
          ))}
        </Tabs>
      </Head>
      {view === 'Ads' ? (
        <div style={{ marginTop: 26 }}>
          {a.live.map((x) => (
            <Ad key={x.id}>
              <Art name={x.art} alt="" width={70} style={{ width: '100%', height: 66, objectFit: 'contain' }} />
              <span>
                <strong>{x.name}</strong>
                <b style={{ fontWeight: 600, color: x.stopped ? bad : fine }}>{x.stopped ? 'Stopped' : 'Running'}</b>
                <Dim>, {x.business}</Dim>
              </span>
              <span style={{ color: x.complaint ? look : color.textDim }}>{x.complaint ?? 'Nobody’s complained'}</span>
              <span>
                <Figure as="span" $size={rem(30)}>
                  {x.watched.toLocaleString('en-US')}
                </Figure>
                <Dim style={{ display: 'block' }}>watched</Dim>
              </span>
              <Act aria-label={`${x.stopped ? 'Start' : 'Stop'} ${x.name}`} onClick={() => doing.run(stopAd(x.id, !x.stopped), x.stopped ? `“${x.name}” is running again.` : `“${x.name}” has stopped. Anyone halfway through can finish and gets paid.`)}>
                {x.stopped ? 'Start again' : 'Stop it'}
              </Act>
            </Ad>
          ))}
        </div>
      ) : (
        <>
          <Soft style={{ maxWidth: 640, marginTop: 16 }}>If hardly anyone gets a question right, people lose money they should have earned. We pause anything under {tooHard} in 100.</Soft>
          <div style={{ marginTop: 22 }}>
            {a.asked.map((q) => (
              <Question key={q.id}>
                <span>
                  <strong>{q.text}</strong>
                  <Dim>
                    From “{q.ad}”{q.paused && ', paused'}
                  </Dim>
                </span>
                <span>
                  <Meter aria-hidden="true">
                    <i style={{ width: `${q.right}%`, background: q.right < tooHard ? look : color.bar }} />
                  </Meter>
                  <b>{q.right} in 100</b>
                </span>
                <Act aria-label={`${q.paused ? 'Use again' : 'Pause'}: ${q.text}`} onClick={() => doing.run(pauseQuestion(q.id, !q.paused), q.paused ? 'People will see that question again.' : 'Paused. People get paid for that step without being asked.')}>
                  {q.paused ? 'Use it again' : 'Pause it'}
                </Act>
              </Question>
            ))}
          </div>
        </>
      )}
      <div style={{ marginTop: 22 }}>
        <Status said={doing.said} />
      </div>
    </>
  );
}
