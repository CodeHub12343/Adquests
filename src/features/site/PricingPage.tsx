'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { useTerms } from '@/features/pricing/TermsProvider';
import { billFor, costEach, feeOn, peopleFor, rewardByLength } from '@/features/pricing/bill';
import { formatMoney, shortMoney } from '@/lib/money';
import { color, rem } from '@/theme';
import { BigLink, Choices, Heading, Headline, Lead, Range, Section, Two } from './parts';
import { SitePage } from './SitePage';
import { narrow, type, wide } from './size';

const Calculator = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: ${wide(30, 5, 80)};
  align-items: center;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

const Dial = styled.div<{ $money?: boolean }>`
  label { font-size: ${rem(19)}; font-weight: 700; }
  output { display: block; color: ${({ $money }) => ($money ? color.moneySoft : color.white)}; font-size: ${type(54, 6.4, 98)}; font-weight: 200; line-height: 1.1; letter-spacing: -0.05em; }
`;

const Bill = styled.div`
  padding: ${wide(28, 3.4, 48)};
  border-radius: 44px;
  background: ${color.shell};
  color: ${color.ink};
  transform: perspective(1400px) rotateY(-9deg) rotateX(3deg);

  ${narrow} { transform: none; }

  h2 { margin-bottom: 22px; font-size: ${rem(26)}; font-weight: 800; font-style: italic; }
  dl > div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 14px; margin-bottom: 14px; font-size: ${rem(20)}; }
  dd { font-weight: 700; }
  dl > div:last-child { display: block; margin: 24px 0 0; }
  dl > div:last-child dt { font-size: ${rem(18)}; font-weight: 600; }
  dl > div:last-child dd { font-size: ${type(56, 6, 88)}; font-weight: 300; line-height: 1; letter-spacing: -0.055em; }
  dl > div:last-child dd[data-long] { font-size: ${type(38, 4.5, 64)}; line-height: 1.3; }
  p { margin: 18px 0 26px; font-size: ${rem(17)}; line-height: 1.45; }
  a { width: 100%; background: ${color.ink}; color: ${color.white}; box-shadow: none; }
`;

const Budget = styled.p`
  max-width: 1000px;
  margin-top: 30px;
  font-size: ${type(24, 2.7, 40)};
  font-weight: 300;
  line-height: 1.25;
`;

const Budgets = styled(Choices)`
  margin-top: 34px;

  button { font-size: ${type(24, 2.8, 40)}; letter-spacing: -0.02em; }
`;

const Table = styled.table`
  width: 100%;
  border-spacing: 0;
  table-layout: fixed;
  text-align: right;

  th, td { padding: 17px 0; border-top: 1.5px solid rgba(255, 255, 255, 0.19); font-size: ${type(18, 1.7, 24)}; font-weight: 400; }
  thead th { border-top: 0; color: ${color.textDim}; font-size: ${rem(16)}; font-weight: 600; }
  tr > :first-child { text-align: left; }
  tbody th { font-weight: 700; }
`;

const crowds = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000, 100_000];
const budgets = [100_000, 500_000, 1_000_000, 2_500_000, 5_000_000];
const examples = [100, 300, 500, 1000, 2500, 5000, 10_000];
const mostReward = 100;

const count = (n: number) => n.toLocaleString('en-US');

export function PricingPage() {
  const { fee, lengths } = useTerms();
  const [reward, setReward] = useState(500);
  const [length, setLength] = useState<number | null>(null);
  const [crowd, setCrowd] = useState(5);
  const [budget, setBudget] = useState(0);
  const people = crowds[crowd]!;
  const money = budgets[budget]!;
  const bill = billFor(reward, people, fee);
  const total = shortMoney(bill.total);

  return (
    <SitePage
      invite={{ first: 'Try it small.', second: 'Then go big', label: 'Start a campaign', href: '/join/business' }}
    >
      <Section $top={wide(26, 4, 60)}>
        <Headline>
          You set the reward.
          <br />
          <b>We add {fee}%</b>
        </Headline>
      </Section>

      <Section $top={wide(40, 5, 76)}>
        <Calculator>
          <div>
            <Dial $money>
              <label htmlFor="earns">Each person earns</label>
              <output htmlFor="earns">{shortMoney(reward)}</output>
              <Range
                id="earns"
                min={1}
                max={mostReward}
                value={reward / 100}
                aria-valuetext={shortMoney(reward)}
                onChange={(e) => {
                  setReward(Number(e.target.value) * 100);
                  setLength(null);
                }}
                style={{ ['--at' as string]: `${((reward / 100 - 1) / (mostReward - 1)) * 100}%` }}
              />
            </Dial>
            <Lead style={{ margin: '10px 0', fontSize: rem(17) }}>Not sure? Start from how long your ad is. Longer ads cost more.</Lead>
            <Choices role="group" aria-label="Start from an ad length" $height={50} $size={17} $pad="16px" $gap={8}>
              {rewardByLength.map((l, i) => (
                <button
                  key={l.seconds}
                  type="button"
                  aria-pressed={l.seconds === length}
                  aria-label={`${l.seconds} seconds`}
                  onClick={() => {
                    setReward(lengths[i] ?? l.reward);
                    setLength(l.seconds);
                  }}
                  style={{ minWidth: 72 }}
                >
                  {l.seconds}s
                </button>
              ))}
            </Choices>
            <Dial style={{ marginTop: 44 }}>
              <label htmlFor="people">How many people</label>
              <output htmlFor="people">{count(people)}</output>
              <Range
                id="people"
                min={0}
                max={crowds.length - 1}
                value={crowd}
                aria-valuetext={`${count(people)} people`}
                onChange={(e) => setCrowd(Number(e.target.value))}
                style={{ ['--at' as string]: `${(crowd / (crowds.length - 1)) * 100}%` }}
              />
            </Dial>
          </div>
          <Bill>
            <h2>Your bill</h2>
            <dl aria-live="polite">
              <div>
                <dt>
                  {count(people)} people × {shortMoney(reward)}
                </dt>
                <dd>{shortMoney(bill.rewards)}</dd>
              </div>
              <div>
                <dt>Our {fee}%</dt>
                <dd>{shortMoney(bill.fee)}</dd>
              </div>
              <div>
                <dt>You pay</dt>
                <dd data-long={total.length > 8 || undefined}>{total}</dd>
              </div>
            </dl>
            <p>That’s {shortMoney(costEach(reward, fee))} for each person who does everything you asked. If they stop early, you pay for the steps they finished.</p>
            <BigLink href="/join/business">Start a campaign</BigLink>
          </Bill>
        </Calculator>
      </Section>

      <Section $top={wide(110, 12, 180)}>
        <Heading>
          Or start with <b>a budget</b>
        </Heading>
        <Budgets role="group" aria-label="Budget" $height={76} $pad={wide(22, 2.8, 40)}>
          {budgets.map((b, i) => (
            <button key={b} type="button" aria-pressed={i === budget} onClick={() => setBudget(i)}>
              {shortMoney(b)}
              {i === budgets.length - 1 && '+'}
            </button>
          ))}
        </Budgets>
        <Budget aria-live="polite">
          {shortMoney(money)} gets you {count(peopleFor(money, reward, fee))} people at {shortMoney(reward)} each, with our fee already in.
        </Budget>
        <Lead style={{ marginTop: 16 }}>You don’t have to start big. Smaller tests are fine too.</Lead>
      </Section>

      <Section $top={wide(110, 12, 180)}>
        <Two $top>
          <div>
            <Heading>
              The sums, <b>done for you</b>
            </Heading>
            <Lead style={{ marginTop: 22, maxWidth: 420 }}>Our {fee}% covers showing your ad, checking that answers come from real people, and your reports.</Lead>
          </div>
          <Table>
            <thead>
              <tr>
                <th scope="col">They earn</th>
                <th scope="col">We add</th>
                <th scope="col">You pay</th>
              </tr>
            </thead>
            <tbody>
              {examples.map((r) => (
                <tr key={r}>
                  <th scope="row">{shortMoney(r)}</th>
                  <td>{formatMoney(feeOn(r, fee))}</td>
                  <td>{formatMoney(costEach(r, fee))}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Two>
      </Section>
    </SitePage>
  );
}
