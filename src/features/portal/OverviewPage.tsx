'use client';

import Link from 'next/link';
import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Icon } from '@/components/Icon';
import { leftIn, runningLow, watched } from '@/features/business/money';
import { problemsWith, toApprove } from '@/features/business/plan';
import type { Business, Campaign, Status } from '@/features/business/types';
import { useBusiness, useMay } from '@/features/business/useBusiness';
import { careful, countWord, noteOn, statusOf } from '@/features/business/words';
import { narrow, type, typeToFit } from '@/features/site/size';
import { dayName, fromDay } from '@/lib/dates';
import { shortMoney } from '@/lib/money';
import { plural } from '@/lib/words';
import { color, motion, rem } from '@/theme';
import { builderPage, campaignPage, newCampaign } from './links';
import { enough, give, moveFor, type Outcome } from './moves';
import { Act, ActLink, bar, barChosen, Empty, Figure, Half, Main, Panel, rule, Said, Soft, Subtitle, Title, Wrap } from './parts';

const Planets = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  align-items: start;

  ${narrow} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  button { min-width: 0; padding-bottom: 8px; line-height: 1.2; }
  strong { display: block; margin-top: 10px; font-size: ${rem(18)}; overflow-wrap: anywhere; }
  small { display: block; margin-top: 3px; font-size: ${rem(15)}; }
`;

const Planet = styled.span<{ $on: boolean }>`
  position: relative;
  display: block;
  width: 100%;
  max-width: 190px;
  aspect-ratio: 1;
  margin: 0 auto;
  transform: scale(${({ $on }) => ($on ? 1 : 0.8)});
  transition: transform 0.5s cubic-bezier(0.2, 0.9, 0.3, 1);

  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  circle { transition: stroke-dasharray 0.5s, stroke 0.2s; }
`;

const Ball = styled(Art)`
  position: absolute;
  left: 9%;
  top: 9%;
`;

const Thing = styled(Art)`
  position: absolute;
  left: 21%;
  top: 23%;
  object-fit: contain;
  animation: ${motion.bobSmall} 6s ease-in-out infinite;
`;

const Days = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;
  height: 270px;
  margin-top: 22px;

  button { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; }
  b { font-size: ${rem(16)}; }
  i {
    display: block;
    width: 62%;
    margin-top: 6px;
    border-radius: 6px 6px 0 0;
    transition: height 0.5s cubic-bezier(0.2, 0.9, 0.3, 1), background-color 0.2s;
  }
  small { display: block; width: 100%; padding-top: 8px; border-top: 1.5px solid rgba(255, 255, 255, 0.25); font-size: ${rem(15)}; }
`;

const ToDo = styled(Link)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 84px;
  padding: 8px 0;
  border-bottom: 1.5px solid ${rule};

  > svg { flex: none; }
  strong { display: block; font-size: ${rem(19)}; line-height: 1.25; }
  small { display: block; color: ${color.textSoft}; font-size: ${rem(16)}; }
`;

const Voice = styled.section`
  display: flex;
  flex-wrap: wrap;
  gap: 22px;
  align-items: flex-start;
  margin-top: 60px;

  > div { flex: 1 1 300px; }
  h2 { max-width: 900px; font-size: ${type(24, 2.7, 38)}; line-height: 1.2; }
  blockquote { margin: 0; font-size: ${rem(20)}; line-height: 1.4; }
`;

const round = 2 * Math.PI * 46;
const order: Status[] = ['running', 'scheduled', 'ready', 'paused', 'empty'];

const live = (b: Business) =>
  b.campaigns
    .filter((c) => order.includes(c.status))
    .sort((a, z) => order.indexOf(a.status) - order.indexOf(z.status))
    .slice(0, 4)
    .map((c) => c.id);

function headline(b: Business) {
  const running = b.campaigns.filter((c) => c.status === 'running').length;
  if (running) return [`${countWord(running)} ${running === 1 ? 'ad' : 'ads'}`, running === 1 ? 'is running' : 'are running'];
  return b.campaigns.some((c) => !c.blank) ? ['Nothing’s', 'running'] : ['Let’s make', 'your first ad'];
}

type Task = { name: string; text: string; href: string };

/** The most useful three, most urgent first. */
function waiting(b: Business, now: Date): Task[] {
  const found: Task[] = [];
  if (!b.checks.passed && b.checks.note) found.push({ name: b.checks.refused ? 'We can’t let your business in' : 'We need something more from you', text: b.checks.note, href: b.checks.refused ? '/contact/business' : '/business/start' });
  else if (!b.checks.website || !b.checks.id) found.push({ name: 'Finish your business check', text: 'Your ads can run once it’s done', href: '/business/start' });
  for (const c of b.campaigns.filter(runningLow)) found.push({ name: `“${c.plan.name}” is nearly out of money`, text: `Enough for ${plural(enough(c), 'more person', 'more people')}`, href: '/business/wallet' });
  for (const c of b.campaigns.filter((x) => x.status === 'changes' || (x.fix && x.edit))) found.push({ name: `“${c.plan.name}” needs a change`, text: c.fix ?? 'Something needs changing before it can run', href: builderPage(c.id) });
  for (const c of b.campaigns.filter((x) => x.status === 'draft' && !x.blank)) {
    const left = toApprove(c.plan);
    const named = c.plan.name ? `For “${c.plan.name}”` : 'For a draft with no name yet';
    if (left) found.push({ name: `${countWord(left)} ${left === 1 ? 'question' : 'questions'} to approve`, text: named, href: builderPage(c.id, 4) });
    else found.push({ name: 'A draft to finish', text: named, href: builderPage(c.id, problemsWith(c.plan, c.fee, now)[0]?.step ?? 7) });
  }
  for (const c of b.campaigns.filter((x) => x.status === 'empty')) found.push({ name: `“${c.plan.name}” is out of money`, text: 'Add some to carry on', href: '/business/wallet' });
  return found.slice(0, 3);
}

function lineFor(c: Campaign, now: Date) {
  if (c.status === 'paused') return 'Paused. Nobody new can start, and the money stays put.';
  const people = watched(c);
  if (people) return `${people.toLocaleString('en-US')} people so far. There’s enough for ${enough(c).toLocaleString('en-US')} more.`;
  const note = noteOn(c, now);
  return `${note}${note.endsWith('.') ? '' : '.'} Enough for ${enough(c).toLocaleString('en-US')} people.`;
}

export function OverviewPage() {
  const may = useMay();
  const b = useBusiness();
  const now = new Date();
  // Chosen once, so a planet doesn't jump away when its campaign is paused.
  const [shown] = useState(() => live(b));
  const [picked, setPicked] = useState(shown[0]);
  const [chosen, setDay] = useState<number | null>(null);
  const day = Math.min(chosen ?? 6, b.days.length - 1);
  const [said, setSaid] = useState<Outcome | null>(null);

  const campaigns = shown.flatMap((id) => b.campaigns.find((c) => c.id === id) ?? []);
  const current = campaigns.find((c) => c.id === picked) ?? campaigns[0];
  const move = current && moveFor(current);
  const [first, second] = headline(b);
  const tasks = waiting(b, now);
  const busiest = Math.max(1, ...b.days.map((d) => d.people));
  const chosenDay = b.days[day];
  const told = b.campaigns.find((c) => c.results?.said);
  const words = told?.results?.said;

  return (
    <>
      <Title>
        Hi{b.owner.name && ` ${b.owner.name.split(' ')[0]}`}. {first}
        <br />
        <b>{second}</b>
      </Title>
      {current ? (
        <>
          <Main $middle style={{ marginTop: 26 }}>
            <Planets role="group" aria-label="Your campaigns">
              {campaigns.map((c) => {
                const on = c === current;
                const { text, color: tint } = statusOf(c);
                const ring = runningLow(c) || c.status === 'paused' || c.status === 'empty' ? careful : color.money;
                const left = c.budget ? Math.max(0, leftIn(c) / c.budget) : 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setPicked(c.id);
                      setSaid(null);
                    }}
                  >
                    <Planet $on={on}>
                      <Ball name="planet" alt="" width={156} style={{ width: '82%', height: 'auto', opacity: on ? 1 : 0.8 }} />
                      <svg viewBox="0 0 100 100" aria-hidden="true" fill="none" strokeWidth="5">
                        <circle cx="50" cy="50" r="46" stroke={color.raised} />
                        {left > 0 && <circle cx="50" cy="50" r="46" stroke={ring} strokeLinecap="round" strokeDasharray={`${left * round} 400`} transform="rotate(-90 50 50)" />}
                      </svg>
                      <Thing name={c.art} alt="" width={110} style={{ width: '58%', height: '54%' }} />
                    </Planet>
                    <strong>{c.plan.name}</strong>
                    <small style={{ color: tint }}>{text}</small>
                  </button>
                );
              })}
            </Planets>
            <Panel $fill={color.raised}>
              <strong style={{ fontWeight: 600 }}>{current.plan.name}, money left</strong>
              <Figure $size={typeToFit(shortMoney(leftIn(current)), 8.5, 56, 6.6, 92)} style={{ marginTop: 6 }}>
                {shortMoney(leftIn(current))}
              </Figure>
              <p aria-live="polite" style={{ marginTop: 10, minHeight: '3em' }}>
                {lineFor(current, now)}
              </p>
              <Wrap style={{ marginTop: 14 }}>
                <Act $tone="white" onClick={() => setSaid(give(current))}>
                  Add $100
                </Act>
                {move && current.status !== 'empty' && <Act onClick={() => setSaid(move.run())}>{move.label}</Act>}
                <ActLink href={campaignPage(current.id)}>Results</ActLink>
              </Wrap>
            </Panel>
          </Main>
          <Main style={{ marginTop: 18, gap: 8 }}>
            <Soft $size={15}>The ring shows how much money is left.</Soft>
            <Said $bad={said?.bad ?? false}>{said?.text}</Said>
          </Main>
        </>
      ) : (
        <Empty text={may('make') ? 'Tell us what you’re promoting. We’ll help you write the questions, and you decide what people earn.' : 'There’s no campaign yet. A teammate who makes ads can start one.'} href={may('make') ? newCampaign : undefined} label="New campaign" />
      )}

      <Main style={{ marginTop: 40 }}>
        <section>
          <Subtitle>
            People who <b>watched</b>
          </Subtitle>
          {chosenDay ? (
            <>
              <Soft aria-live="polite" style={{ marginTop: 6 }}>
                {dayName(fromDay(chosenDay.day), now)}
                {day === b.days.length - 1 && dayName(fromDay(chosenDay.day), now) === 'Today' && ', so far'}: {chosenDay.people} people, across all your ads.
              </Soft>
              <Days role="group" aria-label="Day by day">
                {b.days.map((d, i) => {
                  const date = fromDay(d.day);
                  return (
                    <button key={d.day} type="button" aria-pressed={i === day} aria-label={`${dayName(date, now)}, ${d.people} people`} onClick={() => setDay(i)}>
                      <b>{d.people}</b>
                      <i style={{ height: (d.people / busiest) * 200, background: i === day ? barChosen : bar }} />
                      <small>{date.toLocaleDateString('en-US', { weekday: 'short' })}</small>
                    </button>
                  );
                })}
              </Days>
            </>
          ) : (
            <Soft style={{ marginTop: 12 }}>You’ll see each day here once an ad’s running.</Soft>
          )}
        </section>
        <section>
          <Subtitle>
            Waiting <b>for you</b>
          </Subtitle>
          <div style={{ marginTop: 12 }}>
            {tasks.map((t) => (
              <ToDo key={t.name + t.text} href={t.href}>
                <span>
                  <strong>{t.name}</strong>
                  <small>{t.text}</small>
                </span>
                <Icon name="forward" size={22} />
              </ToDo>
            ))}
            {!tasks.length && <Soft>Nothing right now.</Soft>}
          </div>
        </section>
      </Main>

      {told && words && (
        <Voice>
          <Art name="smile" alt="" width={92} style={{ flex: 'none' }} />
          <div>
            <Subtitle>
              {words.start} <b>{words.strong}</b> {words.end}
            </Subtitle>
            <Half style={{ marginTop: 22, maxWidth: 980 }}>
              {words.quotes.map((q) => (
                <blockquote key={q}>“{q}”</blockquote>
              ))}
            </Half>
            <Soft $size={15} style={{ marginTop: 18 }}>
              From “{told.plan.name}”. You’ll never see who said it.
            </Soft>
          </div>
        </Voice>
      )}
    </>
  );
}
