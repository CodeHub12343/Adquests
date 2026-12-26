'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { question } from '@/features/business/plan';
import type { Asked } from '@/features/business/types';
import { answerSuggestion, newDraft, useBusiness } from '@/features/business/useBusiness';
import { narrow, type } from '@/features/site/size';
import { plural } from '@/lib/words';
import { color, rem } from '@/theme';
import { library } from './library';
import { builderPage } from './links';
import { Act, Head, Main, Panel, rule, Soft, Subtitle, Tabs, Title, Wrap } from './parts';

const Scale = styled.div`
  position: relative;
  height: 190px;
  margin: 60px 8px 0;

  > button {
    position: absolute;
    top: 28px;
    width: 76px;
    height: 76px;
    margin-left: -38px;
    font-size: ${rem(19)};
    font-weight: 700;
    transform: scale(0.86);
    transition: transform 0.35s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  > button[aria-pressed='true'] { z-index: 1; transform: scale(1.25); }
  > button img { position: absolute; inset: 0; }
  > button span { position: relative; }
  ${narrow} {
    > button { top: 37px; width: 58px; height: 58px; margin-left: -29px; font-size: ${rem(17)}; }
    > button[data-raised='true'] { top: -14px; }
  }
`;

const Best = styled.div`
  position: absolute;
  left: 55%;
  top: 0;
  width: 35%;
  height: 130px;
  border-radius: 30px;
  background: color-mix(in srgb, ${color.money} 14%, transparent);
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, ${color.money} 50%, transparent);
`;

const Ends = styled.div`
  position: absolute;
  inset: 146px 0 auto;
  display: flex;
  justify-content: space-between;
  color: ${color.textSoft};
  font-size: ${rem(16)};
`;

const Robot = styled.div`
  display: flex;
  gap: 18px;
  align-items: flex-start;

  > img { flex: none; }
  strong { display: block; margin-top: 4px; font-size: ${rem(22)}; line-height: 1.25; }
`;

const Starter = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 120px;
  gap: 20px;
  align-items: center;
  min-height: 78px;
  padding: 8px 0;
  border-top: 1.5px solid ${rule};

  strong { display: block; font-size: ${rem(21)}; font-weight: 600; line-height: 1.2; }
  small { color: ${color.textSoft}; font-size: ${rem(16)}; }
  button { padding: 0 12px; }
`;

const moons: ArtName[] = ['moonPink', 'moonAmber', 'moonGreen', 'moonTeal', 'moonViolet'];

/** On a phone, planets this close together would overlap, so every other one goes up a row. */
const raised = (list: Asked[]) => {
  let low = -100;
  return list.map(({ right }) => {
    const up = right - low < 17;
    if (!up) low = right;
    return up;
  });
};

function verdict({ right, choice }: Asked) {
  if (choice === 'new') return 'This starts with the next person. Anyone answering now still sees the old one.';
  if (right < 55) return `Only ${right} in 100 got it first time. The ad probably doesn’t say it clearly enough.`;
  if (right > 90) return `${right} in 100 got it. You could guess this without watching.`;
  return `${right} in 100 got it first time. That’s right where you want it.`;
}

const calm = { new: 'Changed. I’ll tell you how it does after 50 people.', old: 'No problem, it stays as it is.' };

function HowHard({ asked }: { asked: Asked[] }) {
  const b = useBusiness();
  const list = [...asked].sort((x, y) => x.right - y.right);
  const [id, setId] = useState(() => (list.find((a) => a.better && !a.choice && a.right > 25) ?? list[0]!).id);
  const q = list.find((a) => a.id === id) ?? list[0]!;
  const up = raised(list);
  const from = b.campaigns.find((c) => c.id === q.campaign)?.plan.name;

  return (
    <>
      <Scale role="group" aria-label="Questions by how many people got them right first time">
        <Best aria-hidden="true" />
        <div aria-hidden="true" style={{ position: 'absolute', inset: '64px 0 auto', height: 3, background: color.trackIcon }} />
        {list.map((a, i) => (
          <button key={a.id} type="button" aria-pressed={a === q} aria-label={`${a.text} ${a.right}% right first time`} data-raised={up[i]} style={{ left: `${a.right}%` }} onClick={() => setId(a.id)}>
            <Art name={moons[i % moons.length]!} alt="" width={76} style={{ width: '100%', height: '100%' }} />
            <span>{a.right}%</span>
          </button>
        ))}
        <Ends aria-hidden="true">
          <span>Nobody got it</span>
          <span>Everybody did</span>
        </Ends>
      </Scale>
      <Main style={{ marginTop: 34, alignItems: 'start' }}>
        <div aria-live="polite">
          <Soft>From “{from}”</Soft>
          <h2 style={{ marginTop: 4, fontSize: type(28, 3.2, 44), fontWeight: 700, lineHeight: 1.1, letterSpacing: '-0.025em', textWrap: 'balance' }}>{q.choice === 'new' ? q.better : q.text}</h2>
          <p style={{ marginTop: 14, fontSize: rem(20) }}>{verdict(q)}</p>
        </div>
        <Panel>
          <Robot>
            <Art name="smile" alt="" width={66} />
            {q.better && !q.choice ? (
              <p>
                How about this?
                <strong>{q.better}</strong>
              </p>
            ) : (
              <p style={{ alignSelf: 'center', fontSize: rem(20) }}>{q.choice ? calm[q.choice] : 'I’d leave this one alone.'}</p>
            )}
          </Robot>
          {q.better && !q.choice && (
            <Wrap style={{ marginTop: 18 }}>
              <Act $tone="white" onClick={() => answerSuggestion(q.id, 'new')}>
                Use it
              </Act>
              <Act onClick={() => answerSuggestion(q.id, 'old')}>Keep mine</Act>
            </Wrap>
          )}
        </Panel>
      </Main>
    </>
  );
}

export function QuestionsPage() {
  const b = useBusiness();
  const router = useRouter();
  const [tab, setTab] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);

  const use = () => {
    const all = library.flatMap((g) => g.questions);
    const questions = picked.flatMap((text) => {
      const found = all.find((q) => q.text === text);
      return found ? [question(found.kind, found.text, found.answers)] : [];
    });
    const id = newDraft({ questions });
    if (id) router.push(builderPage(id, 4));
  };

  return (
    <>
      <Title>
        Too easy,
        <br />
        <b>or too hard?</b>
      </Title>
      <Soft style={{ maxWidth: 620, marginTop: 14 }}>
        {b.asked.length
          ? 'Every question sits where people put it. The yellow patch is best: they had to watch, but it wasn’t a trick.'
          : 'Once people answer your questions, you’ll see here which ones were too easy and which were too hard.'}
      </Soft>
      {b.asked.length > 0 && <HowHard asked={b.asked} />}

      <section style={{ marginTop: 70 }}>
        <Head>
          <Subtitle>
            Need a <b>starting point?</b>
          </Subtitle>
          <Tabs aria-label="Kind of question">
            {library.map((g, i) => (
              <button key={g.name} type="button" aria-pressed={i === tab} onClick={() => setTab(i)}>
                {g.name}
              </button>
            ))}
          </Tabs>
        </Head>
        <ul style={{ marginTop: 22 }}>
          {library[tab]!.questions.map((q) => {
            const on = picked.includes(q.text);
            return (
              <Starter key={q.text}>
                <div>
                  <strong>{q.text}</strong>
                  <small>{q.how}</small>
                </div>
                <Act aria-pressed={on} aria-label={`${on ? 'Picked' : 'Pick'}: ${q.text}`} style={on ? { background: color.money, color: color.ink } : undefined} onClick={() => setPicked(on ? picked.filter((x) => x !== q.text) : [...picked, q.text])}>
                  {on ? 'Picked' : 'Pick'}
                </Act>
              </Starter>
            );
          })}
        </ul>
        <Head style={{ marginTop: 24 }}>
          <p role="status" style={{ fontWeight: 600 }}>
            {picked.length ? `${plural(picked.length, 'question')} picked` : 'Pick a few and they’ll go into your next campaign.'}
          </p>
          {picked.length > 0 && (
            <Act $tone="primary" onClick={use}>
              Put them in a campaign
            </Act>
          )}
        </Head>
      </section>
    </>
  );
}
