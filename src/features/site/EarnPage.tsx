'use client';

import { useState } from 'react';
import styled, { css } from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { ranks, type Rank } from '@/data/ranks';
import { payRange } from '@/features/ranks/words';
import { shortMoney } from '@/lib/money';
import { color, motion, rem } from '@/theme';
import { Heading, Headline, PlanetBehind, Range, Section, Statement, Two } from './parts';
import { SitePage } from './SitePage';
import { narrow, type, wide } from './size';

const Finder = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${wide(20, 4, 60)};
  align-items: center;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

const What = styled.p`
  margin-top: 26px;
  font-size: ${type(26, 2.9, 42)};
  font-weight: 600;
  line-height: 1.15;
  text-wrap: balance;
`;

const Slide = styled.div`
  max-width: 560px;
  margin-top: 30px;

  div { display: flex; justify-content: space-between; color: ${color.textDim}; font-size: ${rem(16)}; }
`;

const Pay = styled.div`
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 36px;

  div div:first-child { color: ${color.moneySoft}; font-size: ${type(38, 4.6, 66)}; font-weight: 200; line-height: 1; letter-spacing: -0.04em; }
  div div:last-child { margin-top: 4px; font-size: ${rem(17)}; }
`;

const Picture = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: ${wide(400, 42, 600)};

  ${narrow} { order: -1; height: 210px; }
`;

const Halo = styled.div`
  position: absolute;
  top: 4%;
  height: 92%;
  aspect-ratio: 1;
  border-radius: 50%;
`;

const Thing = styled(Art)`
  position: relative;
  animation: ${motion.swapIn} 0.45s cubic-bezier(0.2, 0.9, 0.3, 1);
`;

const line = '1.5px solid rgba(255, 255, 255, 0.19)';
const cell = css`
  padding: 18px 18px 18px 0;
  border-top: ${line};
  font-weight: 400;
  text-align: left;
  vertical-align: middle;
`;

const Table = styled.table`
  width: 100%;
  margin-top: 40px;
  border-spacing: 0;

  th, td { ${cell} }
  thead th { padding-bottom: 12px; border-top: 0; color: ${color.textDim}; font-size: ${rem(16)}; font-weight: 600; }
  tbody th { font-size: ${type(20, 2, 28)}; font-weight: 700; letter-spacing: -0.01em; }
  tr > :nth-child(1) { width: 28%; }
  tr > :nth-child(2) { width: 40%; }
  tr > :nth-child(3) { width: 16%; }
  tr > :nth-child(4) { width: 16%; padding-right: 0; text-align: right; white-space: nowrap; }

  ${narrow} {
    th, td { padding-right: 12px; }
    tr > :nth-child(1) { width: 46%; }
    tr > :nth-child(2) { display: none; }
    tr > :nth-child(3), tr > :nth-child(4) { width: auto; }
    :root[data-big-text] & td { white-space: normal; }
  }
`;

const levelOf = (rank: Rank) => ranks.find((r) => r.name === rank)!;
/** The first rank reads better as "up to $1" than "$0.10 to $1". */
const pays = (rank: Rank) => (rank === ranks[0].name ? `up to ${shortMoney(ranks[0].to)}` : payRange(levelOf(rank)));

const times: readonly { time: string; what: string; rank: Rank; art: ArtName }[] = [
  { time: '5 seconds', what: 'Watch a quick ad and answer one question.', rank: 'Explorer', art: 'can' },
  { time: '20 seconds', what: 'Watch an ad, answer, and say if you liked it.', rank: 'Bronze', art: 'shoe' },
  { time: 'a minute', what: 'Watch a longer ad and talk about it.', rank: 'Silver', art: 'car' },
  { time: '5 minutes', what: 'Put two products side by side and pick one.', rank: 'Silver', art: 'device' },
  { time: '15 minutes', what: 'Try out a new app and tell us where you got stuck.', rank: 'Gold', art: 'device' },
  { time: 'half an hour', what: 'Join a small group and talk about something new.', rank: 'Gold', art: 'smile' },
  { time: 'an hour', what: 'Test a real product and report back.', rank: 'Platinum', art: 'phones' },
  { time: 'longer', what: 'Sit down for a paid interview about what you know.', rank: 'Diamond', art: 'robot' },
];

const kinds: readonly { kind: string; what: string; rank: Rank }[] = [
  { kind: 'Quick ads', what: 'Watch 5 or 10 seconds and answer one thing.', rank: 'Explorer' },
  { kind: 'Ads with questions', what: 'Watch 20 or 30 seconds, then answer a few.', rank: 'Bronze' },
  { kind: 'Longer ads', what: 'Watch 45 or 60 seconds and talk about it.', rank: 'Silver' },
  { kind: 'This or that', what: 'Compare two products, packs or ideas.', rank: 'Silver' },
  { kind: 'Detailed reviews', what: 'Try a website or app and say what’s hard.', rank: 'Gold' },
  { kind: 'Research panels', what: 'Join a small group for a few short sessions.', rank: 'Gold' },
  { kind: 'Product testing', what: 'Use something for real, then report back.', rank: 'Platinum' },
  { kind: 'Paid interviews', what: 'Talk about something you know well.', rank: 'Diamond' },
];

function TimeFinder() {
  const [at, setAt] = useState(2);
  const { time, what, rank, art } = times[at]!;
  return (
    <Finder>
      <div>
        <Headline>
          Got <b>{time}?</b>
        </Headline>
        <What aria-live="polite">{what}</What>
        <Slide>
          <Range
            min={0}
            max={times.length - 1}
            value={at}
            onChange={(e) => setAt(Number(e.target.value))}
            aria-label="How much time you have"
            aria-valuetext={time}
            style={{ ['--at' as string]: `${(at / (times.length - 1)) * 100}%` }}
          />
          <div aria-hidden="true">
            <span>5 seconds</span>
            <span>An hour or more</span>
          </div>
        </Slide>
        <Pay>
          <Art name={levelOf(rank).art} alt="" width={76} />
          <div>
            <div>{pays(rank)}</div>
            <div>{at ? `Opens when you reach ${rank}` : 'Open to everyone from day one'}</div>
          </div>
        </Pay>
      </div>
      <Picture aria-hidden="true">
        <Halo />
        <PlanetBehind height="97%" preload />
        <Thing key={at} name={art} alt="" width={430} loading="eager" style={{ width: 'auto', height: 'auto', maxWidth: '72%', maxHeight: '78%' }} />
      </Picture>
    </Finder>
  );
}

export function EarnPage() {
  return (
    <SitePage
      invite={{ first: 'Got a minute?', second: 'Start with one ad', label: 'Create my account', href: '/join' }}
    >
      <Section $top={wide(20, 3, 40)}>
        <TimeFinder />
      </Section>

      <Section $top={wide(110, 12, 180)}>
        <Heading>
          Everything you can <b>get paid for</b>
        </Heading>
        <Table>
          <thead>
            <tr>
              <th scope="col">Kind</th>
              <th scope="col">What you do</th>
              <th scope="col">Opens at</th>
              <th scope="col">Pays</th>
            </tr>
          </thead>
          <tbody>
            {kinds.map(({ kind, what, rank }) => (
              <tr key={kind}>
                <th scope="row">{kind}</th>
                <td>{what}</td>
                <td>{rank}</td>
                <td>{pays(rank)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Section>

      <Section $top={wide(110, 12, 180)}>
        <Two>
          <Heading>
            Is this <b>a job? No.</b>
          </Heading>
          <Statement>
            Think of it as extra. What you make depends on which ads are open to you, and that changes. Most ads pay small amounts. The $100 ones are rare, and they go to people who know a lot about one thing.
          </Statement>
        </Two>
      </Section>
    </SitePage>
  );
}
