'use client';

import { Fragment, useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { useTerms } from '@/features/pricing/TermsProvider';
import { costEach, peopleFor } from '@/features/pricing/bill';
import { formatMoney, shortMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { Actions, BigButton, BigLink, field, Floating, Heading, Headline, Lead, Panel, Range, Section, Small, Statement, Toggle, Two } from './parts';
import { SitePage } from './SitePage';
import { narrow, type, wide } from './size';

const Hero = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 11fr) minmax(0, 8fr);
  gap: ${wide(30, 5, 80)};
  align-items: center;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

const YourQuestion = styled.label`
  display: block;
  max-width: 560px;
  margin-top: 38px;
  font-size: ${rem(18)};
  font-weight: 700;

  input { ${field} height: 68px; margin-top: 10px; padding: 0 28px; border-radius: 34px; font-size: ${rem(20)}; }
`;

const Phone = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  justify-self: center;
  width: min(350px, 100%);
  min-height: 700px;
  padding: 40px 28px 34px;
  border-radius: 54px;
  background: ${color.card};
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.43), inset 0 0 0 11px ${color.deep};
  text-align: center;
  transition: transform 0.5s cubic-bezier(0.2, 0.9, 0.3, 1);
  transform: perspective(1500px) rotateY(-20deg) rotateX(7deg) rotateZ(2deg);

  &:hover, &:focus-within { transform: perspective(1500px) rotateY(-8deg) rotateX(3deg); }
  ${narrow} { &, &:hover, &:focus-within { transform: none; } }

  > div:first-child { display: flex; justify-content: space-between; padding: 0 2px; font-size: ${rem(17)}; font-weight: 700; }
  > div:first-child span + span { color: ${color.moneySoft}; }
  > p { display: flex; flex: 1; align-items: center; justify-content: center; min-height: 116px; padding: 10px 0; font-size: ${rem(25)}; font-weight: 700; line-height: 1.2; overflow-wrap: anywhere; }
  > p:last-child { flex: none; min-height: 0; margin-top: auto; padding: 24px 0 0; color: ${color.textSoft}; font-size: ${rem(15)}; font-weight: 400; }
`;

const Replies = styled.div`
  display: grid;
  gap: 10px;

  button { min-height: 56px; border-radius: 28px; background: rgba(255, 255, 255, 0.15); font-size: ${rem(18)}; font-weight: 700; transition: background-color 0.2s; }
  button:hover { background: rgba(255, 255, 255, 0.22); }
  button[aria-pressed='true'] { background: ${color.money}; color: ${color.ink}; }
  :root[data-contrast] & button { box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Desk = styled(Two)`
  padding: ${wide(28, 4.4, 66)};
`;

const Balance = styled.div<{ $running: boolean }>`
  > div:nth-child(1) { color: ${({ $running }) => ($running ? color.moneySoft : color.careful)}; font-weight: 600; }
  > div:nth-child(2) { font-size: ${type(72, 9.6, 146)}; font-weight: 200; line-height: 1; letter-spacing: -0.055em; }
  > p { margin-top: 6px; color: ${color.textSoft}; }
  > div:nth-child(4) { height: 18px; margin: 26px 0 28px; overflow: hidden; border-radius: 9px; background: ${color.card}; }
  > div:nth-child(4) div { height: 18px; border-radius: 9px; background: ${({ $running }) => ($running ? color.money : color.edge)}; transition: width 0.6s cubic-bezier(0.2, 0.9, 0.3, 1); }
`;

const Reward = styled.div`
  label { font-weight: 700; }
  output { display: block; margin-top: 4px; color: ${color.moneySoft}; font-size: ${type(50, 6, 90)}; font-weight: 200; line-height: 1.1; letter-spacing: -0.045em; }
  p { margin-top: 22px; color: ${color.textSoft}; }
`;

const ResultsTop = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 24px;
`;

const Bars = styled.dl`
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 9fr);
  gap: 14px 26px;
  align-items: center;
  margin-top: 44px;

  dt { font-size: ${type(19, 1.8, 25)}; font-weight: 600; }
  dd { display: flex; align-items: center; gap: 16px; font-size: ${rem(20)}; font-weight: 700; }
  dd div { height: 46px; border-radius: 0 10px 10px 0; background: ${color.bar}; transition: width 0.6s cubic-bezier(0.2, 0.9, 0.3, 1); }

  ${narrow} { grid-template-columns: minmax(0, 1fr); gap: 4px; dd:not(:last-child) { margin-bottom: 16px; } }
`;

const Learned = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 22px;
  margin-top: 40px;

  p { flex: 1 1 300px; max-width: 860px; font-size: ${type(22, 2.2, 32)}; font-weight: 300; line-height: 1.3; }
`;

const Formats = styled.p`
  margin-top: 34px;
  font-size: ${type(30, 4.1, 62)};
  font-weight: 700;
  line-height: 1.18;
  letter-spacing: -0.03em;
  text-wrap: pretty;

  span { font-weight: 200; }
`;

const replies = ['It’s very light', 'It glows', 'It’s cheap'];

function PhoneTry() {
  const [question, setQuestion] = useState('What makes this shoe different?');
  const [reply, setReply] = useState<string | null>(null);
  return (
    <Hero>
      <div>
        <Headline>
          Know they
          <br />
          <b>really watched</b>
        </Headline>
        <Lead style={{ marginTop: 26, maxWidth: 520 }}>People watch your ad, answer your questions and tell you what they think. You choose what each answer is worth.</Lead>
        <YourQuestion>
          What would you ask them?
          <input
            value={question}
            maxLength={70}
            onChange={(e) => {
              setQuestion(e.target.value);
              setReply(null);
            }}
          />
        </YourQuestion>
        <Actions style={{ marginTop: 20 }}>
          <BigLink href="/join/business">Start a campaign</BigLink>
          <BigLink href="/pricing" $tone="glass">
            See what it costs
          </BigLink>
        </Actions>
      </div>
      <Phone role="group" aria-label="How your question looks in the app">
        <div>
          <span>Your ad</span>
          <span>{formatMoney(reply ? 300 : 100)}</span>
        </div>
        <Floating name="shoe" width={250} alt="A yellow running shoe, standing in for your product" style={{ margin: '26px auto 0' }} preload />
        <p>{question.trim() || 'Your question goes here'}</p>
        <Replies>
          {replies.map((r) => (
            <button key={r} type="button" aria-pressed={r === reply} onClick={() => setReply(r)}>
              {r}
            </button>
          ))}
        </Replies>
        <p aria-live="polite">{reply ? 'They’ve just earned $2 more' : 'Tap an answer, like they would'}</p>
      </Phone>
    </Hero>
  );
}

const topUp = 10_000;
const fullest = 100_000;

function InCharge() {
  const { fee } = useTerms();
  const [balance, setBalance] = useState(18_000);
  const [reward, setReward] = useState(300);
  const [running, setRunning] = useState(true);
  const people = peopleFor(balance, reward, fee);
  const full = balance >= fullest;
  return (
    <Panel $fill={color.card} $edge style={{ marginTop: 44 }}>
      <Desk>
        <Balance $running={running}>
          <div aria-live="polite">{running ? 'Running now' : 'Paused. Nobody new can start.'}</div>
          <div>{shortMoney(balance)}</div>
          <p aria-live="polite">{people ? `Enough for ${people.toLocaleString('en-US')} more ${people === 1 ? 'person' : 'people'}` : 'Not enough for one more person'}</p>
          <div>
            <div style={{ width: `${(balance / fullest) * 100}%` }} />
          </div>
          <Actions style={{ gap: 12 }}>
            <BigButton $tone="white" aria-disabled={full} onClick={() => setBalance(Math.min(fullest, balance + topUp))}>
              {full ? 'That’s plenty' : `Add ${shortMoney(topUp)}`}
            </BigButton>
            <BigButton $tone="glass" onClick={() => setRunning(!running)}>
              {running ? 'Pause it' : 'Start again'}
            </BigButton>
          </Actions>
        </Balance>
        <Reward>
          <label htmlFor="reward">What one person earns</label>
          <output htmlFor="reward">{shortMoney(reward)}</output>
          <Range id="reward" min={1} max={25} value={reward / 100} onChange={(e) => setReward(Number(e.target.value) * 100)} aria-valuetext={`${shortMoney(reward)}, which costs you ${shortMoney(costEach(reward, fee))}`} style={{ ['--at' as string]: `${((reward / 100 - 1) / 24) * 100}%` }} />
          <p>Top up or pause whenever you want. If the money runs low we’ll warn you, and if it runs out the ads stop. Changing the reward only affects people who haven’t started.</p>
        </Reward>
      </Desk>
    </Panel>
  );
}

/** SAMPLE: a made-up campaign that 1,000 people started. */
const started = 1000;
const reports = [
  {
    name: 'Who finished',
    bars: [['Started', 1000], ['Watched it all', 870], ['Answered', 812], ['Got it right', 655]],
    lesson: 'Most people who drop out do it in the first 8 seconds. A quicker start could help.',
  },
  {
    name: 'What stuck',
    bars: [['It’s light', 740], ['It’s made from old bottles', 610], ['It comes in green', 390], ['The price', 210]],
    lesson: 'People remember that it’s light. Only 1 in 5 can tell you the price, so say it sooner.',
  },
] as const;

function Results() {
  const [chosen, setChosen] = useState(0);
  const report = reports[chosen]!;
  return (
    <>
      <ResultsTop>
        <Heading>
          Read <b>the results</b>
        </Heading>
        <Toggle role="group" aria-label="Report" $height={50}>
          {reports.map(({ name }, i) => (
            <button key={name} type="button" aria-pressed={i === chosen} onClick={() => setChosen(i)}>
              {name}
            </button>
          ))}
        </Toggle>
      </ResultsTop>
      <Bars>
        {report.bars.map(([name, people], i) => (
          <Fragment key={i}>
            <dt>{name}</dt>
            <dd>
              <div aria-hidden="true" style={{ width: `${(people / started) * 84}%` }} />
              {people.toLocaleString('en-US')}
            </dd>
          </Fragment>
        ))}
      </Bars>
      <Learned>
        <Art name="smile" alt="" width={96} />
        <p aria-live="polite">{report.lesson}</p>
      </Learned>
      <Small style={{ marginTop: 26 }}>An example campaign with {started.toLocaleString('en-US')} people. You can save any report as a PDF or spreadsheet.</Small>
    </>
  );
}

export function BusinessPage() {
  return (
    <SitePage
      invite={{ first: 'Ask people.', second: 'Get real answers', label: 'Start a campaign', href: '/join/business' }}
    >
      <Section $top={wide(20, 3, 44)}>
        <PhoneTry />
      </Section>

      <Section $top={wide(120, 13, 200)}>
        <Heading>
          You’re in <b>charge</b>
        </Heading>
        <InCharge />
      </Section>

      <Section $top={wide(110, 12, 190)}>
        <Results />
      </Section>

      <Section $top={wide(110, 12, 190)}>
        <Heading>
          What you <b>can run</b>
        </Heading>
        <Formats>
          Video ads, quizzes, <span>product reviews,</span> side-by-side tests, <span>packaging, new ideas,</span> website and app tests, <span>voice interviews,</span> focus groups <span>and studies that run for days.</span>
        </Formats>
      </Section>

      <Section $top={wide(110, 12, 190)}>
        <Two>
          <Heading>
            You can’t buy <b>a nice review</b>
          </Heading>
          <Statement>Everyone gets the same pay whether they love your product or not. That’s why what they tell you is worth having.</Statement>
        </Two>
      </Section>
    </SitePage>
  );
}
