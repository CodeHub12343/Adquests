'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ranks } from '@/data/ranks';
import { groupWords, oldest, youngest } from '@/features/business/audience';
import { eachCosts, rewardOf } from '@/features/business/money';
import { budgets, dateProblem, daysLong, daysNeeded, emptyAnswers, goals, lengthFor, mostPeople, payPresets, question, questionProblem, toApprove, usualPay } from '@/features/business/plan';
import { facts, kinds, languages, lengths, likes, places, type AnswerKind, type Audience, type Kind, type Length, type Pay, type Plan, type Question } from '@/features/business/types';
import { careful } from '@/features/business/words';
import { useTerms } from '@/features/pricing/TermsProvider';
import { feeOn } from '@/features/pricing/bill';
import { Range } from '@/features/site/parts';
import { narrow, type } from '@/features/site/size';
import { fromDay, monthAndDay } from '@/lib/dates';
import { formatMoney, shortMoney } from '@/lib/money';
import { plural } from '@/lib/words';
import { color, rem } from '@/theme';
import { Act, Figure, Half, Head, Input, Panel, rule, Soft, Wrap } from '../parts';
import { Big, Name, payNames, Picks, Select, Small, Text } from './parts';
import { Captions } from './Captions';
import type { Upload } from './useUpload';

export type StepProps = {
  plan: Plan;
  change: (part: Partial<Plan>) => void;
};

const toggle = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

type PickProps<T extends string> = { label: string; options: readonly T[]; chosen: readonly T[]; onPick: (option: T) => void; children?: ReactNode };

function Pick<T extends string>({ label, options, chosen, onPick, children }: PickProps<T>) {
  return (
    <>
      <Name>{label}</Name>
      <Picks aria-label={label}>
        {children}
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={chosen.includes(o)} onClick={() => onPick(o)}>
            {o}
          </button>
        ))}
      </Picks>
    </>
  );
}

export function WhatAndWhy({ plan, change }: StepProps) {
  return (
    <>
      <Big>
        What’s it called?
        <Input value={plan.name} maxLength={34} onChange={(e) => change({ name: e.target.value })} />
      </Big>
      <Big>
        What should people know about it?
        <Text value={plan.about} rows={3} maxLength={160} onChange={(e) => change({ about: e.target.value })} />
      </Big>
      <Pick
        label="What do you want to find out?"
        options={goals.map((g) => g.name)}
        chosen={[goals[plan.goal]?.name ?? '']}
        onPick={(name) => {
          const goal = goals.findIndex((g) => g.name === name);
          change({ goal, kind: goals[goal]!.kind });
        }}
      />
      <Wrap $gap={16} style={{ marginTop: 22 }}>
        <Art name="smile" alt="" width={58} />
        <label htmlFor="kind" style={{ fontSize: rem(18) }}>
          For that, I’d run a
        </label>
        <Select id="kind" value={plan.kind} onChange={(e) => change({ kind: e.target.value as Kind })} style={{ width: 'auto', maxWidth: '100%' }}>
          {kinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </Select>
      </Wrap>
    </>
  );
}

const FileBox = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
  padding: 20px 24px;
  border-radius: 34px;
  background: rgba(255, 255, 255, 0.099);
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.31);

  &[data-over='true'] { background: color-mix(in srgb, ${color.money} 20%, transparent); box-shadow: inset 0 0 0 2px ${color.money}; }
  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
  > div { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
  strong { display: block; font-size: ${rem(19)}; }
`;

const Sending = styled.progress`
  display: block;
  appearance: none;
  width: 100%;
  height: 8px;
  margin: 10px 0 6px;
  overflow: hidden;
  border: 0;
  border-radius: 4px;
  background: ${color.trackIcon};

  &::-webkit-progress-bar { background: ${color.trackIcon}; }
  &::-webkit-progress-value { background: ${color.money}; }
  &::-moz-progress-bar { background: ${color.money}; }
`;

const Lengths = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
  align-items: end;
  height: 210px;

  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    padding-bottom: 12px;
    border-radius: 24px;
    background: rgba(255, 255, 255, 0.12);
    font-size: ${rem(15)};
    font-weight: 600;
    transition: background-color 0.2s;
  }
  button:hover:enabled { filter: brightness(1.15); }
  button:disabled { opacity: 0.45; }
  button[aria-pressed='true'] { background: ${color.white}; color: ${color.ink}; }
  b { font-size: ${rem(26)}; font-weight: 300; line-height: 1.1; }
  :root[data-contrast] & button { box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Thumb = styled.span`
  flex: none;
  width: 110px;
  height: 78px;
  border-radius: 14px;
  background: ${color.deep};
  overflow: hidden;

  video, img { display: block; width: 100%; height: 100%; object-fit: contain; }
`;

/** Their own file, so they can see they picked the right one. */
function Look({ src, video }: { src: string; video: boolean }) {
  return (
    <Thumb aria-hidden>
      {video ? <video src={`${src}#t=0.5`} preload="metadata" muted playsInline tabIndex={-1} /> : <img src={src} alt="" />}
    </Thumb>
  );
}

export function TheAd({ plan, change, upload }: StepProps & { upload: Upload }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const { file, seconds, captions, said = [] } = plan;
  const { going, problem } = upload;
  const suggested = useTerms().lengths;
  const known = file?.video && file.seconds !== undefined ? lengthFor(file.seconds) : null;
  const setLength = (length: Length) => change({ seconds: length, pay: usualPay(length, suggested) });
  const got = !file ? 'MP4, MOV, JPG or PNG, up to 200 MB' : !file.id ? 'This sample has no real video. Add one to replace it.' : file.seconds !== undefined ? `Got it. It runs for ${Math.round(file.seconds)} seconds.` : 'Got it.';

  return (
    <>
      <FileBox
        data-over={over}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void upload.take(e.dataTransfer.files[0]);
        }}
      >
        {file && (file.id ? <Look key={file.id} src={`/api/media/${file.id}`} video={file.video} /> : <Art name="shoe" alt="" width={110} />)}
        <div>
          <strong>{going?.name ?? file?.name ?? 'Nothing here yet'}</strong>
          {going ? (
            <>
              <Sending value={going.share} max={1} aria-label="Sending your file" />
              <span style={{ color: color.textSoft }}>{going.share < 0.99 ? `${Math.round(going.share * 100)}% sent. You can carry on with the next step.` : 'Looking at it now.'}</span>
            </>
          ) : (
            <span role="status" style={{ color: problem ? careful : color.textSoft }}>
              {problem || got}
            </span>
          )}
        </div>
        <input
          ref={input}
          type="file"
          hidden
          accept=".mp4,.mov,.jpg,.jpeg,.png"
          aria-label="Your ad"
          onChange={(e) => {
            void upload.take(e.target.files?.[0]);
            // Lets someone pick the same file again after removing it.
            e.target.value = '';
          }}
        />
        <Wrap>
          {going ? (
            <Act $tone="white" onClick={upload.cancel}>
              Stop
            </Act>
          ) : (
            <>
              <Act $tone="white" onClick={() => input.current?.click()}>
                {file ? 'Swap it' : 'Choose a file'}
              </Act>
              {file && <Act onClick={upload.remove}>Remove</Act>}
            </>
          )}
        </Wrap>
      </FileBox>
      <Name style={{ marginTop: 30 }}>How long is it?</Name>
      <Lengths role="group" aria-label="How long is it">
        {lengths.map((l, i) => (
          <button key={l} type="button" aria-pressed={l === seconds} aria-label={`${l} seconds`} disabled={known !== null && l !== known} style={{ height: 74 + i * 27 }} onClick={() => setLength(l)}>
            <b>{l}</b>
            sec
          </button>
        ))}
      </Lengths>
      <p style={{ marginTop: 18 }}>
        {seconds}-second ads usually pay around {shortMoney(rewardOf(usualPay(seconds, suggested)))}. {rewardOf(plan.pay) === rewardOf(usualPay(seconds, suggested)) ? 'I’ve set that for you, and you can change it later.' : `You’ve set ${shortMoney(rewardOf(plan.pay))}.`}
      </p>
      {file?.video && file.id && <Captions key={file.id} src={`/api/media/${file.id}`} said={said} checked={captions} save={change} />}
    </>
  );
}

/** Who a group is. The builder and the Audience page both use it. */
export function GroupPicker({ group, onChange, full }: { group: Audience; onChange: (group: Audience) => void; /** Also asks about language. */ full?: boolean }) {
  const set = (part: Partial<Audience>) => onChange({ ...group, ...part });
  const at = (age: number) => ({ '--at': `${((age - youngest) / (oldest - youngest)) * 100}%` }) as React.CSSProperties;
  return (
    <>
      <Half>
        <label>
          <b>Youngest</b>
          <Figure $size={rem(52)}>{group.from}</Figure>
          <Range min={youngest} max={oldest} value={group.from} style={at(group.from)} onChange={(e) => set({ from: Math.min(Number(e.target.value), group.to) })} />
        </label>
        <label>
          <b>Oldest</b>
          <Figure $size={rem(52)}>{group.to === oldest ? '70+' : group.to}</Figure>
          <Range min={youngest} max={oldest} value={group.to} aria-valuetext={group.to === oldest ? '70 and over' : undefined} style={at(group.to)} onChange={(e) => set({ to: Math.max(Number(e.target.value), group.from) })} />
        </label>
      </Half>
      <Pick label={full ? 'Where (pick none for everywhere)' : 'Where'} options={places} chosen={group.places} onPick={(p) => set({ places: toggle(group.places, p) })}>
        {!full && (
          <button type="button" aria-pressed={!group.places.length} onClick={() => set({ places: [] })}>
            Everywhere
          </button>
        )}
      </Pick>
      <Pick label="What they’re into" options={likes} chosen={group.likes} onPick={(l) => set({ likes: toggle(group.likes, l) })} />
      {full && <Pick label="Language" options={languages} chosen={group.languages} onPick={(l) => set({ languages: toggle(group.languages, l) })} />}
    </>
  );
}

export function WhoSeesIt({ plan, change }: StepProps) {
  return (
    <>
      <GroupPicker group={plan.audience} onChange={(audience) => change({ audience })} />
      <Pick label="What you’d like to know about them" options={facts} chosen={plan.know} onPick={(f) => change({ know: toggle(plan.know, f) })} />
      <Soft style={{ marginTop: 12 }}>You’ll see this as totals for the group. People are asked first and can say no.</Soft>
    </>
  );
}

const Numbers = styled(Picks)`
  button { min-width: 58px; }
  button[data-ok='true'] { box-shadow: inset 0 -5px 0 ${color.money}; }
  button[data-ok='false'] { box-shadow: inset 0 -5px 0 ${careful}; }
`;

const HowAsked = styled(Select)`
  width: auto;
  max-width: 100%;
  height: 48px;
  font-size: ${rem(17)};
`;

const Answer = styled.div`
  display: flex;
  gap: 10px;
  margin-top: 8px;

  > input { flex: 1; min-width: 0; }
  > button { flex: none; width: auto; min-height: 56px; padding: 0 20px; }
  ${narrow} { gap: 6px; > button { padding: 0 14px; } }
`;

const howAsked: { kind: AnswerKind; name: string }[] = [
  { kind: 'fact', name: 'Did they catch it?' },
  { kind: 'pick', name: 'Which do they prefer?' },
  { kind: 'stars', name: 'What they think, in stars' },
  { kind: 'open', name: 'In their own words' },
];
const mostQuestions = 10;
const mostAnswers = 5;

type QuestionsProps = StepProps & { at: number; setAt: (i: number) => void; say: (text: string) => void; write: () => void; writing: boolean; reword: (id: string) => Promise<string | null> };

export function Questions({ plan, change, at, setAt, say, write, writing, reword }: QuestionsProps) {
  const [rewording, setRewording] = useState(false);
  const list = plan.questions;
  /** What's on screen now, for when an answer comes back after they've typed more. */
  const latest = useRef(list);
  useEffect(() => {
    latest.current = list;
  }, [list]);
  const q = list[at];
  const add = () => {
    change({ questions: [...list, question('fact', '', emptyAnswers.fact)] });
    setAt(list.length);
  };
  if (!q && writing)
    return (
      <p role="status" style={{ fontSize: rem(21), fontWeight: 600 }}>
        Writing some from what you told me. It takes a few seconds.
      </p>
    );
  if (!q)
    return (
      <Wrap>
        <Act $tone="white" onClick={write}>
          Write some for me
        </Act>
        <Act onClick={add}>Write my own</Act>
      </Wrap>
    );

  /** Any change means it has to be approved again. */
  const set = (part: Partial<Question>) => {
    say('');
    change({ questions: list.map((x) => (x === q ? { ...x, ok: false, ...part } : x)) });
  };
  const hasAnswers = q.kind === 'fact' || q.kind === 'pick';
  const setAnswers = (answers: string[], right = q.right) => set({ answers, right });

  const approve = () => {
    const wrong = q.ok ? null : questionProblem(q);
    if (wrong) return say(wrong);
    const next = list.findIndex((x) => x !== q && !x.ok);
    set({ ok: !q.ok });
    if (!q.ok && next >= 0) setAt(next);
  };

  return (
    <>
      <Numbers aria-label="Questions">
        {list.map((x, i) => (
          <button key={x.id} type="button" aria-pressed={i === at} aria-label={`Question ${i + 1}, ${x.ok ? 'approved' : 'needs your OK'}`} data-ok={x.ok} onClick={() => setAt(i)}>
            {i + 1}
          </button>
        ))}
        {list.length < mostQuestions && (
          <button type="button" onClick={add}>
            Add one
          </button>
        )}
      </Numbers>
      <HowAsked
        aria-label="What kind of question it is"
        value={q.kind}
        style={{ marginTop: 24 }}
        onChange={(e) => {
          const kind = e.target.value as AnswerKind;
          const keep = (kind === 'fact' || kind === 'pick') && hasAnswers;
          set({ kind, answers: keep ? q.answers : emptyAnswers[kind], right: keep ? q.right : 0 });
        }}
      >
        {howAsked.map((h) => (
          <option key={h.kind} value={h.kind}>
            {h.name}
          </option>
        ))}
      </HowAsked>
      <Text aria-label="Your question" value={q.text} rows={2} maxLength={120} $size={22} style={{ marginTop: 10, fontWeight: 700 }} onChange={(e) => set({ text: e.target.value })} />
      {hasAnswers && (
        <>
          <p style={{ marginTop: 18 }}>{q.kind === 'fact' ? 'Mark the right answer. They’re shuffled for each person.' : 'Nobody can get this wrong. They’re shuffled for each person.'}</p>
          {q.answers.map((answer, i) => {
            const right = q.right === i;
            return (
              <Answer key={i}>
                <Input value={answer} maxLength={60} aria-label={`Answer ${i + 1}`} onChange={(e) => setAnswers(q.answers.map((x, n) => (n === i ? e.target.value : x)))} />
                {q.kind === 'fact' && (
                  <Button $tone="glass" $size={17} aria-pressed={right} aria-label={`Answer ${i + 1} is ${right ? 'right' : 'wrong'}`} onClick={() => setAnswers(q.answers, i)} style={right ? { background: color.money, color: color.ink } : undefined}>
                    {right ? 'Right' : 'Wrong'}
                  </Button>
                )}
                {q.answers.length > 2 && (
                  <Button $tone="glass" aria-label={`Remove answer ${i + 1}`} onClick={() => setAnswers(q.answers.filter((_, n) => n !== i), right ? 0 : q.right - (i < q.right ? 1 : 0))}>
                    <Icon name="close" />
                  </Button>
                )}
              </Answer>
            );
          })}
          {q.answers.length < mostAnswers && <Small onClick={() => setAnswers([...q.answers, ''])}>Add an answer</Small>}
        </>
      )}
      <Wrap style={{ marginTop: 22 }}>
        <Act $tone="white" aria-pressed={q.ok} onClick={approve} style={q.ok ? { background: color.money, color: color.ink } : undefined}>
          {q.ok ? 'Approved' : 'Approve it'}
        </Act>
        <Act
          aria-disabled={rewording}
          onClick={async () => {
            if (rewording) return;
            if (!q.text.trim()) return say('Write the question first');
            say('');
            setRewording(true);
            const other = await reword(q.id);
            setRewording(false);
            // Only if they haven't changed it while we were thinking.
            if (latest.current.find((x) => x.id === q.id)?.text !== q.text) return;
            if (other) change({ questions: latest.current.map((x) => (x.id === q.id ? { ...x, text: other, ok: false } : x)) });
            else say('I haven’t got another way to ask that one');
          }}
        >
          {rewording ? 'Thinking' : 'Write it another way'}
        </Act>
        <Act
          onClick={() => {
            if (list.length < 2) return say('Keep at least one question');
            say('');
            change({ questions: list.filter((x) => x !== q) });
            setAt(0);
          }}
        >
          Remove
        </Act>
      </Wrap>
    </>
  );
}

const PayRow = styled.label`
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr) 96px;
  gap: 20px;
  align-items: center;
  min-height: 66px;
  font-size: ${rem(20)};
  font-weight: 700;

  > :last-child { text-align: right; }
  ${narrow} {
    grid-template-columns: minmax(0, 1fr) 100px;
    padding: 8px 0;
    > :nth-child(2) { grid-row: 2; grid-column: 1 / -1; }
  }
`;

const Sum = styled(Head)`
  & + & { margin-top: 6px; }
  b { font-size: ${rem(20)}; }
`;

/** Which ranks see an ad that pays this much. */
function whoCan(total: number) {
  const rank = ranks.find((r) => total <= r.to) ?? ranks[ranks.length - 1]!;
  const at = `At ${shortMoney(total)}, `;
  if (rank === ranks[0]) return `${at}anyone can take part.`;
  return `${at}people at ${rank.name}${rank === ranks.at(-1) ? '' : ' and above'} can take part.`;
}

export function Rewards({ plan, change, fee }: StepProps & { fee: number }) {
  const total = rewardOf(plan.pay);
  const most = Math.max(...plan.pay) > 500 ? 2500 : 500;
  return (
    <>
      {payNames.map((name, i) => (
        <PayRow key={name}>
          <span>{name}</span>
          <Range
            min={0}
            max={most}
            step={25}
            value={plan.pay[i]}
            aria-valuetext={formatMoney(plan.pay[i]!)}
            style={{ '--at': `${(plan.pay[i]! / most) * 100}%` } as React.CSSProperties}
            onChange={(e) => change({ pay: plan.pay.map((p, n) => (n === i ? Number(e.target.value) : p)) as unknown as Pay })}
          />
          <Figure as="span" $size={rem(32)}>
            {formatMoney(plan.pay[i]!)}
          </Figure>
        </PayRow>
      ))}
      <Picks aria-label="Start from" style={{ marginTop: 14 }}>
        {payPresets.map((p) => (
          <button key={p.name} type="button" aria-pressed={p.pay.every((x, i) => x === plan.pay[i])} onClick={() => change({ pay: p.pay })}>
            {p.name}
          </button>
        ))}
      </Picks>
      <Panel style={{ marginTop: 24 }}>
        <Sum>
          One person can earn <b style={{ color: color.moneySoft }}>{shortMoney(total)}</b>
        </Sum>
        <Sum>
          Our {fee}% <b>{shortMoney(feeOn(total, fee))}</b>
        </Sum>
        <Sum>
          You pay, if they do it all <b>{shortMoney(eachCosts(plan.pay, fee))}</b>
        </Sum>
        <Soft style={{ marginTop: 16 }}>{whoCan(total)}</Soft>
      </Panel>
      <Soft style={{ marginTop: 16 }}>Stars never change the pay. One star earns the same as five.</Soft>
    </>
  );
}

const withOwn = (list: number[], own: number) => [...new Set([...list, own])].sort((a, b) => a - b);

type BudgetProps = StepProps & { fee: number; least: number; short: number; now: Date; begun: boolean };

export function Budget({ plan, change, fee, least, short, now, begun }: BudgetProps) {
  // Fixed when the step opens, so the slider's stops don't move while it's being dragged.
  const [stops] = useState(() => withOwn(budgets, plan.budget).filter((x) => x >= least));
  const at = Math.max(0, stops.findIndex((s) => s >= plan.budget));
  const people = mostPeople(plan, fee);
  const wrong = dateProblem(plan, now, begun);
  const slow = !wrong && daysNeeded(plan, fee) > daysLong(plan);
  const limits = withOwn([0, 10_000, 25_000, 50_000], plan.daily);
  const crowds = withOwn([0, 100, 250, 500], plan.most);

  return (
    <>
      <Big>
        The most you’ll spend
        <Figure $size={type(60, 7.4, 100)}>{shortMoney(plan.budget)}</Figure>
        <Range min={0} max={stops.length - 1} value={at} aria-valuetext={shortMoney(plan.budget)} style={{ '--at': `${(at / Math.max(1, stops.length - 1)) * 100}%`, marginTop: 0 } as React.CSSProperties} onChange={(e) => change({ budget: stops[Number(e.target.value)]! })} />
      </Big>
      <p style={{ marginTop: 4, fontSize: rem(20) }}>{people < 1 ? 'That’s not enough for one person yet.' : `That covers ${people.toLocaleString('en-US')} ${people === 1 ? 'person' : 'people'} doing every step.`}</p>
      {short > 0 && (
        <p role="status" style={{ marginTop: 10, color: careful, fontWeight: 600 }}>
          Your wallet’s {shortMoney(short)} short.{' '}
          <Link href="/business/wallet" style={{ textDecoration: 'underline', textUnderlineOffset: 4 }}>
            Add money
          </Link>
          . This draft will wait for you.
        </p>
      )}
      <Half style={{ marginTop: 26 }}>
        <label>
          <b>The most in one day</b>
          <Select value={plan.daily} onChange={(e) => change({ daily: Number(e.target.value) })} style={{ marginTop: 8 }}>
            {limits.map((l) => (
              <option key={l} value={l}>
                {l ? `${shortMoney(l)} a day` : 'No daily limit'}
              </option>
            ))}
          </Select>
        </label>
        <label>
          <b>The most people</b>
          <Select value={plan.most} onChange={(e) => change({ most: Number(e.target.value) })} style={{ marginTop: 8 }}>
            {crowds.map((n) => (
              <option key={n} value={n}>
                {n ? `${n} people` : 'As many as the money allows'}
              </option>
            ))}
          </Select>
        </label>
        <label>
          <b>Starts</b>
          <Input type="date" value={plan.starts} disabled={begun} onChange={(e) => change({ starts: e.target.value })} style={{ marginTop: 8, colorScheme: 'light' }} />
        </label>
        <label>
          <b>Ends</b>
          <Input type="date" value={plan.ends} min={plan.starts} onChange={(e) => change({ ends: e.target.value })} style={{ marginTop: 8, colorScheme: 'light' }} />
        </label>
      </Half>
      <p role="status" style={{ marginTop: 20, color: wrong || slow ? careful : color.moneySoft, fontWeight: 600 }}>
        {wrong
          ? `${wrong}.`
          : slow
            ? `At that daily limit you’d need ${plural(daysNeeded(plan, fee), 'day')}, and you’ve set ${daysLong(plan)}. Raise the limit or end it later.`
            : `It runs for ${plural(daysLong(plan), 'day')}. Anything you don’t spend goes back to your wallet.`}
      </p>
    </>
  );
}

const Line = styled.div`
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) 72px;
  gap: 20px;
  align-items: center;
  min-height: 62px;
  border-top: 1.5px solid ${rule};

  > span { color: ${color.textSoft}; }
  > b { font-size: ${rem(19)}; line-height: 1.25; overflow-wrap: anywhere; }
  > button { justify-content: flex-end; }
  ${narrow} {
    grid-template-columns: minmax(0, 1fr) 60px;
    gap: 2px 14px;
    padding: 12px 0;
    > b { grid-row: 2; grid-column: 1 / -1; }
  }
`;

const Agree = styled.button`
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 48px;
  margin-top: 22px;
  text-align: left;

  > span:first-child {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: 10px;
    color: transparent;
    box-shadow: inset 0 0 0 2px ${color.white};
  }
  &[aria-checked='true'] > span:first-child { background: ${color.money}; color: ${color.ink}; }
`;

type CheckProps = { plan: Plan; fee: number; go: (step: number) => void; agreed: boolean; setAgreed: (on: boolean) => void; children?: ReactNode };

export function CheckOver({ plan, fee, go, agreed, setAgreed, children }: CheckProps) {
  const left = toApprove(plan);
  const questions = plan.questions.length;
  const dated = plan.starts && plan.ends && plan.starts <= plan.ends;
  const lines: [string, string, number][] = [
    ['Showing', `${plan.name || 'No name yet'}, ${plan.kind.toLowerCase()}`, 1],
    ['The ad', plan.file ? `${plan.seconds} seconds${plan.file.video ? (plan.captions ? ', with captions' : ', captions to check') : ''}` : 'No ad yet', 2],
    ['Who', groupWords(plan.audience), 3],
    ['Questions', questions ? `${plural(questions, 'question')}${left ? `, ${left} still to approve` : ', all approved'}` : 'None yet', 4],
    ['Each person', `Earns up to ${shortMoney(rewardOf(plan.pay))}, costs you ${shortMoney(eachCosts(plan.pay, fee))}`, 5],
    ['Budget', `${shortMoney(plan.budget)}, for up to ${plural(mostPeople(plan, fee), 'person', 'people')}`, 6],
    ['Dates', dated ? `${monthAndDay(fromDay(plan.starts))} to ${monthAndDay(fromDay(plan.ends))}` : 'Check the dates', 6],
  ];
  return (
    <>
      {lines.map(([name, value, step]) => (
        <Line key={name}>
          <span>{name}</span>
          <b>{value}</b>
          <Small type="button" aria-label={`Edit ${name.toLowerCase()}`} onClick={() => go(step)}>
            Edit
          </Small>
        </Line>
      ))}
      <Agree type="button" role="checkbox" aria-checked={agreed} onClick={() => setAgreed(!agreed)}>
        <span aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3.5 9.5 L7.5 13.5 L14.5 5" />
          </svg>
        </span>
        <span>What the ad says is true, and I’m allowed to use everything in it.</span>
      </Agree>
      {children}
    </>
  );
}
