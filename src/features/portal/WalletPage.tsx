'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import styled, { css } from 'styled-components';
import { Art } from '@/components/Art';
import { leastAdded, mostAdded, takesMoney, topUpBy } from '@/features/business/actions';
import { freeIn, readMoney, runningLow, whereMoneyIs } from '@/features/business/money';
import type { Business, Entry } from '@/features/business/types';
import { addMoney, lookAtPayment, setAuto, takeOut, useBusiness, type Paid } from '@/features/business/useBusiness';
import { countWord } from '@/features/business/words';
import { peopleFor } from '@/features/pricing/bill';
import { Choices, Range } from '@/features/site/parts';
import { narrow, type, typeToFit } from '@/features/site/size';
import { monthAndDay } from '@/lib/dates';
import { formatMoney, shortMoney, sum } from '@/lib/money';
import { newId } from '@/lib/newId';
import { color, motion, rem } from '@/theme';
import { Select } from './builder/parts';
import { give, type Outcome } from './moves';
import { Act, ActLink, BigSwitch, Figure, Half, Head, Input, Label, Main, Panel, Said, Soft, Subtitle, Table, Title, Wrap } from './parts';

const Coin = styled(Art)<{ $drop: boolean }>`
  margin: 0 auto;
  animation: ${({ $drop }) => ($drop ? css`${motion.dropIn} 0.8s cubic-bezier(0.3, 0.7, 0.4, 1)` : css`${motion.bobSmall} 6s ease-in-out infinite`)};

  ${narrow} { display: none; }
`;

const Strip = styled.div`
  display: flex;
  gap: 3px;
  align-items: center;
  height: 84px;
  margin-top: 20px;

  button { height: 58px; min-width: 24px; border-radius: 12px; transition: flex-grow 0.6s cubic-bezier(0.2, 0.9, 0.3, 1), height 0.25s; }
  button[aria-pressed='true'] { height: 84px; }
`;

const Parts = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-top: 14px;

  ${narrow} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  button { padding-bottom: 6px; font-size: ${rem(16)}; font-weight: 500; text-align: left; }
  button[aria-pressed='true'] { font-weight: 800; }
  button > span { display: flex; align-items: center; gap: 10px; }
  i { flex: none; width: 14px; height: 14px; border-radius: 5px; }
`;

const parts = [
  { id: 'ready', name: 'Ready to spend', color: color.bar },
  { id: 'campaigns', name: 'In campaigns', color: '#C88A12' },
  { id: 'held', name: 'Set aside right now', color: '#A884E0' },
  { id: 'back', name: 'Coming back to you', color: '#EE6C48' },
] as const;
type PartId = (typeof parts)[number]['id'];

function about(b: Business, id: PartId): string {
  if (id === 'ready') return 'Not promised to anything. Use it for any campaign, or take it back.';
  if (id === 'campaigns') {
    const n = b.campaigns.filter((c) => freeIn(c) > 0).length;
    return n ? `Spread over ${countWord(n).toLowerCase()} ${n === 1 ? 'campaign' : 'campaigns'}. If one ends early, what’s left comes back up here.` : 'Nothing’s in a campaign right now.';
  }
  if (id === 'held') {
    const people = sum(b.campaigns.map((c) => c.held.people));
    return people ? `${people} ${people === 1 ? 'person is' : 'people are'} halfway through an ad. This is theirs if they finish.` : 'Nobody’s halfway through an ad right now.';
  }
  return b.entries.some((e) => e.kind === 'refund' && e.coming) ? 'On its way to the card or bank it came from. Cards usually take 5 to 10 days.' : 'Nothing’s on its way back to you.';
}

function entryWords(b: Business, e: Entry): string {
  const name = b.campaigns.find((c) => c.id === e.campaign)?.plan.name;
  const by = e.by === 'bank' ? 'bank' : 'card';
  switch (e.kind) {
    case 'added':
      if (e.failed) return `Your ${by} payment didn’t go through`;
      return e.coming ? `On its way from your ${by}` : `You added money by ${by}`;
    case 'topped-up':
      return e.failed ? 'We couldn’t top up from your card' : e.coming ? 'Topping up from your card' : 'Topped up from your card';
    case 'setup':
      return name ? `Set up “${name}”` : 'Set up a campaign you’ve deleted';
    case 'more':
      return `More for “${name}”`;
    case 'back':
      return name ? `Left over from “${name}”` : 'Back from a campaign you’ve deleted';
    case 'refund':
      if (e.failed) return `Your ${by} couldn’t take it back`;
      return e.coming ? `Going back to your ${by}` : `Sent back to your ${by}`;
    case 'fixed':
      return 'Put right by our team';
    case 'questioned':
      return e.amount < 0 ? 'Held while a bank questions a payment' : 'Given back after a bank’s question';
    case 'settled':
      return 'Paid back what was owed';
  }
}

/** What to say to someone who's just been to the payment page. */
function paidWords({ state, amount, by, why }: Paid): { text: string; bad?: boolean } {
  const money = shortMoney(amount);
  if (state === 'paid') return { text: `${money} added. Your receipt’s in Invoices.` };
  if (state === 'coming') return { text: `${money} is on its way from your bank. We’ll add it when it lands.` };
  if (state === 'failed') return { text: `${why ?? 'It didn’t go through.'} Nothing was added.`, bad: true };
  return { text: 'You came back before paying, so nothing was added.', bad: true };
}

const signed = (cents: number) => `${cents > 0 ? '+' : ''}${formatMoney(cents)}`;
const amounts = [10_000, 50_000, 100_000, 500_000];
const shownFirst = 6;

export function WalletPage() {
  const b = useBusiness();
  const where = whereMoneyIs(b);
  const [part, setPart] = useState<PartId>('ready');
  const [typed, setTyped] = useState('500');
  const [by, setBy] = useState<'card' | 'bank'>('card');
  const [drops, setDrops] = useState(0);
  const [note, setNote] = useState('');
  /** A bank payment they've just made, so the message can change when it lands. */
  const [coming, setComing] = useState<{ id: string; paid: Paid } | null>(null);
  const [adding, setAdding] = useState({ busy: false, problem: '' });
  /** The same until they change something, so pressing twice can't start two payments. */
  const payment = useRef<{ id: string; what: string } | null>(null);
  const [sure, setSure] = useState(false);
  const [all, setAll] = useState(false);
  const givable = b.campaigns.filter(takesMoney).sort((a, z) => Number(runningLow(z)) - Number(runningLow(a)));
  const [chosen, setChosen] = useState(givable[0]?.id ?? '');
  const [given, setGiven] = useState<Outcome | null>(null);

  const amount = readMoney(typed);
  const fine = amount !== null && amount >= leastAdded && amount <= mostAdded;
  const to = givable.find((c) => c.id === chosen) ?? givable[0];
  const entries = [...b.entries].reverse();
  const landed = coming && b.entries.find((e) => e.id === coming.id && !e.coming);
  const comingWords = coming && paidWords(landed ? { ...coming.paid, state: landed.failed ? 'failed' : 'paid' } : coming.paid).text;

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('paid');
    if (!id) return;
    // Taken out of the address, so coming back to this page later doesn't say it again.
    window.history.replaceState(null, '', window.location.pathname);
    void lookAtPayment(id).then((paid) => {
      if (!paid) return setNote('We couldn’t check that payment just now. It’ll show up below when it’s done.');
      if (paid.state === 'coming') return setComing({ id, paid });
      setNote(paidWords(paid).text);
      if (paid.state === 'paid') setDrops((n) => n + 1);
    });
  }, []);

  // The Back button can bring this page back exactly as it was left, still waiting.
  useEffect(() => {
    const shown = (e: PageTransitionEvent) => e.persisted && setAdding({ busy: false, problem: '' });
    window.addEventListener('pageshow', shown);
    return () => window.removeEventListener('pageshow', shown);
  }, []);

  const add = async () => {
    if (!fine || adding.busy) return;
    const what = `${amount} ${by}`;
    if (payment.current?.what !== what) payment.current = { id: newId(), what };
    setAdding({ busy: true, problem: '' });
    const problem = await addMoney(payment.current.id, amount, by);
    if (!problem) return;
    payment.current = null;
    setAdding({ busy: false, problem });
  };

  return (
    <>
      <Main $middle>
        <div>
          <Title>
            Ready <b>to spend</b>
          </Title>
          <Figure $size={typeToFit(shortMoney(where.ready), 9, 64, 11, 156)} aria-live="polite" style={{ marginTop: 12 }}>
            {shortMoney(where.ready)}
          </Figure>
          <Soft $size={19} role="status" style={{ marginTop: 14 }}>
            {note || comingWords || `Enough for about ${peopleFor(where.ready, 300, b.fee).toLocaleString('en-US')} people at $3 each, with our fee in.`}
          </Soft>
        </div>
        <Coin key={drops} name="gem" alt="" width={280} $drop={drops > 0} />
      </Main>

      <section style={{ marginTop: 44 }}>
        <Subtitle>
          Where your <b>money is</b>
        </Subtitle>
        <Strip role="group" aria-label="Where your money is">
          {parts
            .filter((p) => where[p.id] > 0)
            .map((p) => (
              <button key={p.id} type="button" aria-pressed={p.id === part} aria-label={`${p.name}, ${shortMoney(where[p.id])}`} style={{ flex: `${where[p.id]} 1 0`, background: p.color }} onClick={() => setPart(p.id)} />
            ))}
          {!parts.some((p) => where[p.id] > 0) && <div style={{ flex: 1, height: 58, borderRadius: 12, background: color.card }} />}
        </Strip>
        <Parts>
          {parts.map((p) => (
            <button key={p.id} type="button" aria-pressed={p.id === part} onClick={() => setPart(p.id)}>
              <span>
                <i style={{ background: p.color }} />
                {p.name}
              </span>
              <Figure $size={type(27, 2.7, 38)} style={{ marginTop: 6 }}>
                {shortMoney(where[p.id])}
              </Figure>
            </button>
          ))}
        </Parts>
        <p aria-live="polite" style={{ minHeight: '1.5em', marginTop: 12, fontSize: rem(19) }}>
          {about(b, part)}
        </p>
        {part === 'ready' && where.ready > 0 && (
          <Wrap style={{ marginTop: 12 }}>
            {sure ? (
              <>
                <Act
                  $tone="white"
                  onClick={() => {
                    const back = shortMoney(where.ready);
                    if (takeOut()) setNote(`${back} is on its way back to you.`);
                    setSure(false);
                    setPart('back');
                  }}
                >
                  Yes, send {shortMoney(where.ready)} back
                </Act>
                <Act onClick={() => setSure(false)}>Keep it here</Act>
              </>
            ) : (
              <Act onClick={() => setSure(true)}>Take it back</Act>
            )}
          </Wrap>
        )}
      </section>

      <Half style={{ marginTop: 50, alignItems: 'start' }}>
        <Panel
          as="form"
          $fill={color.raised}
          onSubmit={(e: React.FormEvent) => {
            e.preventDefault();
            void add();
          }}
        >
          <Subtitle>
            Add <b>money</b>
          </Subtitle>
          <Choices role="group" aria-label="How much" $gap={10} $pad="24px" style={{ marginTop: 18 }}>
            {amounts.map((a) => (
              <button key={a} type="button" aria-pressed={a === amount} style={a === amount ? undefined : { background: 'rgba(0, 0, 0, 0.28)' }} onClick={() => setTyped(String(a / 100))}>
                {shortMoney(a)}
              </button>
            ))}
          </Choices>
          <Label style={{ marginTop: 18 }}>
            Or type an amount
            <Input value={typed} inputMode="decimal" maxLength={12} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
          </Label>
          <Label style={{ marginTop: 18 }}>
            Pay with
            <Select value={by} onChange={(e) => setBy(e.target.value as typeof by)}>
              <option value="card">A card</option>
              <option value="bank">A bank account</option>
            </Select>
          </Label>
          <p aria-live="polite" style={{ minHeight: '1.5em', margin: '14px 0' }}>
            {adding.problem || (!fine ? `Type an amount from ${shortMoney(leastAdded)} to ${shortMoney(mostAdded)}.` : by === 'card' ? 'You’ll pay on our payment company’s page. It’s ready to use straight away.' : 'You’ll pay on our payment company’s page. Bank money usually takes about 4 working days.')}
          </p>
          <Act type="submit" $tone="primary" aria-disabled={adding.busy}>
            {adding.busy ? 'Opening the payment page…' : fine ? `Add ${shortMoney(amount)}` : 'Add money'}
          </Act>
        </Panel>
        <div>
          <Panel as="section">
            <Head style={{ flexWrap: 'nowrap' }}>
              <Subtitle>
                Never <b>run out</b>
              </Subtitle>
              <BigSwitch on={b.auto.on} label="Top up by itself" onChange={(on) => setAuto({ ...b.auto, on })} />
            </Head>
            <p aria-live="polite" style={{ marginTop: 14 }}>
              {!b.auto.on
                ? 'We’ll email you when it gets this low. Switch this on and we’ll top it up too.'
                : b.card
                  ? `When money goes to a campaign and leaves less than this, we’ll add ${shortMoney(topUpBy)} from your card and email you.`
                  : 'This starts once you’ve added money with a card.'}
            </p>
            <Label style={{ marginTop: 14 }}>
              {b.auto.on ? 'Top up below' : 'Warn me below'} {shortMoney(b.auto.below)}
              <Range
                min={5000}
                max={200_000}
                step={5000}
                value={b.auto.below}
                aria-valuetext={shortMoney(b.auto.below)}
                style={{ '--at': `${((b.auto.below - 5000) / 195_000) * 100}%`, marginTop: 0 } as CSSProperties}
                onChange={(e) => setAuto({ ...b.auto, below: Number(e.target.value) })}
              />
            </Label>
          </Panel>
          {to && (
            <Panel as="section" style={{ marginTop: 24 }}>
              <Subtitle>
                Give it to <b>a campaign</b>
              </Subtitle>
              <Wrap style={{ flexWrap: 'nowrap', marginTop: 18 }}>
                <Select
                  aria-label="Campaign"
                  value={to.id}
                  style={{ flex: 1, minWidth: 0 }}
                  onChange={(e) => {
                    setChosen(e.target.value);
                    setGiven(null);
                  }}
                >
                  {givable.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.plan.name}
                    </option>
                  ))}
                </Select>
                <Act
                  $tone="white"
                  $height={56}
                  style={{ flex: 'none' }}
                  onClick={() => {
                    setGiven(give(to));
                    setNote('');
                  }}
                >
                  Give $100
                </Act>
              </Wrap>
              <Said $bad={given?.bad ?? false} style={{ marginTop: 14 }}>
                {given?.text}
              </Said>
            </Panel>
          )}
        </div>
      </Half>

      <section style={{ marginTop: 60 }}>
        <Subtitle>
          Money <b>in and out</b>
        </Subtitle>
        {entries.length ? (
          <Table style={{ marginTop: 20 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: '26%' }}>
                  Date
                </th>
                <th scope="col">What</th>
                <th scope="col" className="end">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {(all ? entries : entries.slice(0, shownFirst)).map((e) => (
                <tr key={e.id}>
                  <th scope="row">{monthAndDay(new Date(e.at))}</th>
                  <td>{entryWords(b, e)}</td>
                  <td className="end" style={e.failed ? { color: color.textDim, textDecoration: 'line-through' } : e.coming ? { color: color.textDim } : undefined}>
                    {signed(e.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <Soft style={{ marginTop: 12 }}>Nothing yet. Add some money to get started.</Soft>
        )}
        <Wrap style={{ marginTop: 22 }}>
          {entries.length > shownFirst && <Act onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${entries.length}`}</Act>}
          <ActLink href="/business/invoices">Invoices and receipts</ActLink>
        </Wrap>
      </section>
    </>
  );
}
