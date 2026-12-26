'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Act, Figure, Head, Input, Label, Main, Panel, rule, Soft, Subtitle, Title, Wrap } from '@/features/portal/parts';
import { readMoney } from '@/features/business/money';
import { narrow, type, typeToFit, wide } from '@/features/site/size';
import { dayName, timeOfDay, whenSaid } from '@/lib/dates';
import { formatMoney, shortMoney, sum, type Cents } from '@/lib/money';
import { plural } from '@/lib/words';
import { color, rem } from '@/theme';
import { partiesIn } from './actions';
import { correct, matchMoney } from './commands';
import { inBank, potTotals, sizeOf, spokenFor } from './books';
import { Dim, fine, look, Nothing, Row, Select, Status, useIntoView, Waiting } from './parts';
import { agreer, may } from './staff';
import { pots, type MoneyFault, type MoneyReport, type Pot } from './types';
import { checkMoneyNow, useAdmin, useDo, type Said } from './useAdmin';

/** Checked together for colour-blind readers, in this order, on the page background. */
const shares: Record<Pot, { name: string; tint: string; why: string }> = {
  unused: { name: 'Businesses, not used yet', tint: '#5BA4D8', why: 'Added by businesses but not in a campaign. They can take it back any time.' },
  campaigns: { name: 'In campaigns', tint: '#C98A00', why: 'Kept for people to earn, with our fee on top. We never spend this.' },
  wallets: { name: 'People’s wallets', tint: '#9C82E0', why: 'Already earned. It belongs to them, even before their first withdrawal opens.' },
  ours: { name: 'Ours', tint: '#E0603C', why: 'The only part that’s ours to spend.' },
  sorting: { name: 'Still being sorted', tint: '#2FA884', why: 'Refunds on their way, card payments a bank is questioning, and money that arrived without a name.' },
};

const Scales = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(260px, 400px) minmax(0, 1fr);
  gap: ${wide(12, 2.4, 40)};
  align-items: center;
  margin-top: 8px;
  text-align: center;

  img { transition: transform 0.6s; }
  ${narrow} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    img { grid-row: 1; grid-column: 1 / -1; max-width: 300px; margin: 0 auto; }
  }
`;

const Split = styled.div`
  display: flex;
  align-items: center;
  gap: 3px;
  height: 84px;
  margin-top: 18px;

  button { min-width: 24px; height: 58px; padding: 0; border-radius: 12px; transition: height 0.25s; }
  button[aria-pressed='true'] { height: 84px; }
  :root[data-contrast] & button { box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Names = styled.div`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 14px 18px;
  margin-top: 14px;

  button { min-height: 44px; text-align: left; }
  button > span:first-child { display: flex; align-items: center; gap: 10px; }
  button[aria-pressed='true'] > span:first-child { font-weight: 800; }
  i { flex: none; width: 14px; height: 14px; border-radius: 5px; }
  ${narrow} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
`;

const Side = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-top: 1.5px solid ${rule};
  font-size: ${rem(18)};

  b:last-child { white-space: nowrap; }
`;

const Fields = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 16px;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

const signed = (v: Cents) => (v > 0 ? `+${formatMoney(v)}` : v < 0 ? `−${formatMoney(-v)}` : formatMoney(0));

const wayWords = { in: 'paid in', back: 'sent back', out: 'sent out', undo: 'brought back', other: '' };
function faultWords(f: MoneyFault, company: string): string {
  const what = `${formatMoney(f.amount)} ${wayWords[f.kind]}`;
  if (f.what === 'unknown') return `${company} has ${what}, and we don’t.`;
  if (f.what === 'missing') return `We have ${what}, and ${company} doesn’t.`;
  if (f.what === 'amount') return `${company} says ${what}. We say ${formatMoney(f.ours ?? 0)}.`;
  return `Our own books are out by ${formatMoney(f.amount)}.`;
}

/** Their list against ours, once a day or whenever someone asks. */
function Matching({ money: m }: { money: MoneyReport }) {
  const { me } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said>({ text: '' });
  const company = m.company ?? '';
  const faults = m.checked?.faults ?? [];
  const now = new Date();

  const check = async () => {
    if (busy) return;
    if (!may(me, 'money')) return setSaid({ text: 'That isn’t part of your job here.', bad: true });
    setBusy(true);
    const wrong = await checkMoneyNow();
    setBusy(false);
    setSaid(wrong ? { text: wrong, bad: true } : { text: 'Checked just now.' });
  };

  if (!m.company)
    return (
      <Panel as="section" style={{ marginTop: 60 }}>
        <Subtitle>
          No payment <b>company yet</b>
        </Subtitle>
        <Soft style={{ marginTop: 8 }}>Until one is connected, no money can come in or go out.</Soft>
      </Panel>
    );

  return (
    <Panel as="section" style={{ marginTop: 60 }}>
      <Head>
        <div style={{ flex: '1 1 380px' }}>
          <Subtitle>
            Checked against <b>{company}</b>
          </Subtitle>
          <p style={{ marginTop: 8, fontSize: rem(18), fontWeight: 600, color: !m.checked ? undefined : faults.length ? look : fine }}>
            {!m.checked ? 'Not checked yet. It runs once a day.' : faults.length ? `${plural(faults.length, 'thing doesn’t', 'things don’t')} match. Find out why before sending more.` : `Everything matches. ${plural(m.checked.seen, 'movement', 'movements')} checked ${whenSaid(new Date(m.checked.at), now)}.`}
          </p>
        </div>
        <Act $tone="white" aria-disabled={busy} onClick={() => void check()}>
          {busy ? 'Checking…' : 'Check now'}
        </Act>
      </Head>
      <div style={{ margin: '10px 0 14px' }}>
        <Status said={said} />
      </div>
      {faults.map((f) => (
        <Side key={`${f.what} ${f.id}`}>
          <span>{faultWords(f, company)}</span>
          <Dim style={{ overflowWrap: 'anywhere', textAlign: 'right' }}>{f.id}</Dim>
        </Side>
      ))}
      {m.asked.map((q) => (
        <Side key={q.id}>
          <span>
            A bank is questioning {q.business}’s payment. We’ve held {formatMoney(q.taken)}
            {q.taken < q.amount && ', and the rest was already spent'}. Their ads are stopped.
          </span>
          <b>{formatMoney(q.amount)}</b>
        </Side>
      ))}
      {m.owed > 0 && (
        <Side>
          <span>Owed to us by businesses. New money pays this first.</span>
          <b>{formatMoney(m.owed)}</b>
        </Side>
      )}
      <Side>
        <span>What it’s charged us for taking payments. This isn’t taken off the amounts above yet.</span>
        <b>{formatMoney(m.charges)}</b>
      </Side>
    </Panel>
  );
}

function Books() {
  const { a, me } = useAdmin();
  const doing = useDo();
  const matching = useDo();
  const now = new Date();
  const totals = potTotals(a);
  const [bank, owed] = [inBank(a), spokenFor(a)];
  const [pot, setPot] = useState<Pot>('unused');
  const [entryId, setEntryId] = useState(a.entries[0]!.id);
  const [all, setAll] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [amount, setAmount] = useState('');
  const [why, setWhy] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [owner, setOwner] = useState('');
  const e = a.entries.find((x) => x.id === entryId) ?? a.entries[0]!;
  const parties = partiesIn(e);
  const taker = from || parties[0]!.party;
  const canFix = parties.length > 1;
  const giver = to || (parties.find((p) => p.party !== taker)?.party ?? '');
  const waiting = a.proposals.find((p) => p.kind === 'correction' && p.entry === e.id && !p.agreed);
  const who = agreer(a, 'correction', me.id)?.name ?? 'someone else';
  const checked = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours());

  const details = useIntoView<HTMLDivElement>(e.id);
  const stop = () => {
    setFixing(false);
    setAmount('');
    setWhy('');
    setFrom('');
    setTo('');
  };
  const fix = () => {
    if (!fixing) {
      setFixing(true);
      return doing.say({ text: 'This entry stays as it is. You’ll add a new one next to it.' });
    }
    const cents = readMoney(amount);
    if (!cents) return doing.say({ text: 'How much should move?', bad: true });
    if (cents > sizeOf(e)) return doing.say({ text: `It can’t be more than the ${formatMoney(sizeOf(e))} in this entry.`, bad: true });
    if (taker === giver) return doing.say({ text: 'Pick two different places.', bad: true });
    if (doing.run(correct(e.id, cents, taker, giver, why), `Sent to ${who}. ${formatMoney(cents)} only moves when two of you agree.`, 'Write why, so anyone can follow it later.')) stop();
  };

  return (
    <>
      <Title style={{ textAlign: 'center' }}>
        Down to <b>the last cent</b>
      </Title>
      <Scales>
        <div>
          <Figure $size={typeToFit(formatMoney(bank), 10, 30, 4.4, 64)}>{formatMoney(bank)}</Figure>
          <Dim as="p" style={{ marginTop: 6 }}>
            in the bank
          </Dim>
        </div>
        <Art name="scales" alt={bank === owed ? 'A pair of scales, level' : 'A pair of scales, tipping'} width={400} preload style={{ width: '100%', height: 'auto', transform: bank === owed ? undefined : `rotate(${bank > owed ? -8 : 8}deg)` }} />
        <div>
          <Figure $size={typeToFit(formatMoney(owed), 10, 30, 4.4, 64)}>{formatMoney(owed)}</Figure>
          <Dim as="p" style={{ marginTop: 6 }}>
            spoken for
          </Dim>
        </div>
      </Scales>
      <p style={{ marginTop: 14, fontSize: rem(19), fontWeight: 600, textAlign: 'center', color: bank === owed ? fine : look }}>{bank === owed ? `They match. Last checked at ${timeOfDay(checked)}, and we check every hour.` : 'They don’t match. Stop payouts and find out why.'}</p>

      <section style={{ marginTop: 48 }}>
        <Subtitle>
          Whose money <b>it is</b>
        </Subtitle>
        <Split role="group" aria-label="Whose money it is">
          {pots.map((p) => (
            <button key={p} type="button" aria-pressed={p === pot} aria-label={`${shares[p].name}, ${formatMoney(totals[p])}`} title={`${shares[p].name}, ${formatMoney(totals[p])}`} style={{ flex: `${totals[p]} 1 0`, background: shares[p].tint }} onClick={() => setPot(p)} />
          ))}
        </Split>
        <Names>
          {pots.map((p) => (
            <button key={p} type="button" aria-pressed={p === pot} onClick={() => setPot(p)}>
              <span>
                <i style={{ background: shares[p].tint }} />
                {shares[p].name}
              </span>
              <Figure as="span" $size={type(21, 2.1, 31)} style={{ display: 'block', marginTop: 6 }}>
                {formatMoney(totals[p])}
              </Figure>
            </button>
          ))}
        </Names>
        <p aria-live="polite" style={{ minHeight: '1.5em', marginTop: 12, fontSize: rem(19) }}>
          {shares[pot].why}
        </p>
      </section>

      <Main as="section" style={{ marginTop: 60 }}>
        <div>
          <Subtitle>
            Latest <b>entries</b>
          </Subtitle>
          <div style={{ marginTop: 14 }}>
            {a.entries.slice(0, all ? undefined : 7).map((x) => {
              const at = new Date(x.at);
              const day = dayName(at, now);
              return (
                <Row key={x.id} type="button" aria-pressed={x === e} style={{ minHeight: 68 }} onClick={() => { setEntryId(x.id); stop(); doing.hush(); }}>
                  <Dim style={{ flex: '0 0 84px' }}>{day === 'Today' ? timeOfDay(at) : day}</Dim>
                  <span>
                    <strong style={{ fontSize: rem(18) }}>{x.name}</strong>
                  </span>
                  <Figure as="span" $size={rem(25)} style={{ flex: 'none' }}>
                    {formatMoney(sizeOf(x))}
                  </Figure>
                </Row>
              );
            })}
          </div>
          {a.entries.length > 7 && !all && <Act onClick={() => setAll(true)}>Show all {a.entries.length}</Act>}
        </div>
        <Panel ref={details} $fill={color.raised} aria-live="polite" style={{ alignSelf: 'start' }}>
          <Head>
            <h3 style={{ fontSize: rem(24), fontWeight: 700, lineHeight: 1.15 }}>{e.name}</h3>
            <Dim>{e.id}</Dim>
          </Head>
          <div style={{ marginTop: 18 }}>
            {e.moves.map((m) => (
              <Side key={m.party}>
                <span>{m.party}</span>
                <b style={{ color: m.amount > 0 ? color.moneySoft : undefined }}>{signed(m.amount)}</b>
              </Side>
            ))}
            <Side>
              <b>Adds up to</b>
              <b>{formatMoney(sum(e.moves.map((m) => m.amount)))}</b>
            </Side>
          </div>
          <p style={{ marginTop: 10 }}>{e.why}</p>
          {fixing && (
            <Fields>
              <Label>
                Take it from
                <Select value={taker} onChange={(x) => setFrom(x.target.value)}>
                  {parties.map((p) => (
                    <option key={p.party}>{p.party}</option>
                  ))}
                </Select>
              </Label>
              <Label>
                Give it to
                <Select value={giver} onChange={(x) => setTo(x.target.value)}>
                  {parties.map((p) => (
                    <option key={p.party}>{p.party}</option>
                  ))}
                </Select>
              </Label>
              <Label>
                How much
                <Input value={amount} inputMode="decimal" placeholder="$0.00" maxLength={12} onChange={(x) => setAmount(x.target.value)} />
              </Label>
              <Label>
                Why
                <Input value={why} maxLength={200} onChange={(x) => setWhy(x.target.value)} />
              </Label>
            </Fields>
          )}
          {waiting && <Waiting p={waiting} me={me} onSay={doing} />}
          <div style={{ margin: '14px 0 8px' }}>
            <Status said={doing.said} />
          </div>
          {!waiting && canFix && sizeOf(e) > 0 && (
            <Wrap>
              <Act $tone="white" onClick={fix}>
                {fixing ? `Ask ${who} to agree` : 'Put something right'}
              </Act>
              {fixing && <Act onClick={() => { stop(); doing.hush(); }}>Never mind</Act>}
            </Wrap>
          )}
        </Panel>
      </Main>

      {a.money && <Matching money={a.money} />}

      {a.nameless.amount > 0 && <Panel as="section" style={{ marginTop: 60 }}>
        <Head>
          <div style={{ flex: '1 1 380px' }}>
            <Subtitle>
              {shortMoney(a.nameless.amount)} {a.nameless.owner ? 'belongs' : 'arrived'} <b>{a.nameless.owner ? `to ${a.nameless.owner}` : 'without a name'}</b>
            </Subtitle>
            <Soft style={{ marginTop: 8 }}>{a.nameless.owner ? 'It’s in their wallet, and there’s an entry for it above.' : `By bank, ${whenSaid(new Date(a.nameless.at), now)}. The note only says “${a.nameless.note}”. It’s nobody’s until you match it.`}</Soft>
          </div>
          {!a.nameless.owner && (
            <Wrap>
              <Select aria-label="Whose is it?" value={owner} onChange={(x) => setOwner(x.target.value)} style={{ width: 220 }}>
                <option value="">Whose is it?</option>
                {a.clients.map((c) => (
                  <option key={c.id}>{c.name}</option>
                ))}
              </Select>
              <Act $tone="primary" onClick={() => matching.run(matchMoney(owner), `Matched to ${owner}.`, 'Pick a business first.')}>
                Match it
              </Act>
            </Wrap>
          )}
        </Head>
        <Status said={matching.said} />
      </Panel>}
    </>
  );
}

export function BooksPage() {
  const { a } = useAdmin();
  if (a.entries.length) return <Books />;
  return (
    <>
      <Nothing first="The books are" second="empty" text="No money has moved yet. Every cent will show up here, twice, as soon as it does." />
      {a.money && <Matching money={a.money} />}
    </>
  );
}
