'use client';

import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import styled from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { Act, Head, Input, Label, Panel, rule, Said as Saying, Soft, Title } from '@/features/portal/parts';
import { field, Range } from '@/features/site/parts';
import { narrow, wide } from '@/features/site/size';
import { fromDay, monthAndDay, toDay } from '@/lib/dates';
import { prefersReducedMotion } from '@/lib/reducedMotion';
import { color, rem } from '@/theme';
import { inPlainWords } from './actions';
import { agree, dropProposal, proposeRules } from './commands';
import { ranks } from '@/data/ranks';
import { changesIn, comingUp, nextMonday, ruleProblem, rulesOn, waitingOn } from './rules';
import { agreer, mayAgree, staffNamed } from './staff';
import type { Proposal, RulePart, Rules, Staff } from './types';
import { useAdmin, useDo, type Said } from './useAdmin';

/** Something that's fine, and something to look at. Always beside a word or an icon. */
export const fine = '#BDE3D4';
export const look = color.careful;
export const bad = color.wrong;

/** Two equal columns that start at the same height. */
export const Pair = styled.div<{ $middle?: boolean }>`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${wide(28, 3.6, 60)};
  align-items: ${({ $middle }) => ($middle ? 'center' : 'start')};

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

/** A full-width button that reads as one row of a list. */
export const Row = styled.button`
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  min-height: 80px;
  padding: 10px 0;
  border-top: 1.5px solid ${rule};
  text-align: left;
  line-height: 1.3;
  overflow-wrap: anywhere;

  > span:not([aria-hidden]) { flex: 1; min-width: 0; }
  strong { display: block; font-size: ${rem(20)}; }
  &[aria-pressed='true'] strong { color: ${color.moneySoft}; }
  &:hover strong { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 5px; }
`;

/** On a phone the details sit under the list. Choosing something else brings them into view. */
export function useIntoView<T extends HTMLElement>(chosen: string) {
  const box = useRef<T>(null);
  const last = useRef(chosen);
  useEffect(() => {
    if (last.current === chosen) return;
    last.current = chosen;
    const { top, bottom } = box.current!.getBoundingClientRect();
    if (top > window.innerHeight * 0.6 || bottom < 80) box.current!.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [chosen]);
  return box;
}

/** The same, for rows that hold their own buttons. */
export const Line = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  min-height: 80px;
  padding: 12px 0;
  border-top: 1.5px solid ${rule};
  line-height: 1.35;

  strong { display: block; font-size: ${rem(19)}; }
  > .words { flex: 1 1 220px; min-width: 0; overflow-wrap: anywhere; }
`;

export const Dim = styled.span`
  color: ${color.textDim};
`;

const Disc = styled.span<{ $size: number }>`
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  font-size: ${({ $size }) => $size * 0.4}px;
  font-weight: 700;

  img { position: absolute; inset: 0; }
  b { position: relative; }
`;

/** A person's planet, with the start of their name on it. */
export const Face = ({ name, art, size = 50 }: { name: string; art: ArtName; size?: number }) => (
  <Disc $size={size} aria-hidden="true">
    <Art name={art} alt="" width={size} style={{ width: '100%', height: '100%' }} />
    <b>{name}</b>
  </Disc>
);

const Tile = styled.span<{ $size: number }>`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  border-radius: ${({ $size }) => $size * 0.36}px;
  color: ${color.ink};
  font-size: ${({ $size }) => $size * 0.46}px;
  font-weight: 800;
  font-style: italic;
`;

const tints = [color.coral, color.money, color.sky, color.lilac, color.shell];
/** A business's square badge. The same name always gets the same colour. */
export const Badge = ({ name, size = 52 }: { name: string; size?: number }) => (
  <Tile $size={size} aria-hidden="true" style={{ background: tints[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % tints.length] }}>
    {name[0]?.toUpperCase()}
  </Tile>
);

/** A tick, or an exclamation mark for something to look at. */
export const Mark = ({ ok, size = 28, tint, label }: { ok: boolean; size?: number; tint?: string; label?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tint ?? (ok ? fine : look)} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
    <path d={ok ? 'M4 12.5 L10 18 L20 6' : 'M12 5 V13 M12 18.4 V18.6'} />
  </svg>
);

export const TextArea = styled.textarea`
  ${field}
  padding: 16px 22px;
  border-radius: 28px;
  font-size: ${rem(18)};
  line-height: 1.4;
  resize: vertical;
  /* Grows with the words, where the browser can. */
  field-sizing: content;
  min-height: 120px;
`;

export const Select = styled.select`
  ${field}
  height: 56px;
  padding: 0 48px 0 20px;
  border-radius: 28px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='9' fill='none' stroke='%2309150f' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 2l5 5 5-5'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 20px center;
  font-size: ${rem(17)};
  text-overflow: ellipsis;
  appearance: none;
`;

export const Status = ({ said }: { said: Said }) => (
  <Saying $bad={said.bad ?? false} style={{ fontSize: rem(18) }}>
    {said.text}
  </Saying>
);

type SlideProps = Omit<ComponentProps<typeof Range>, 'onChange' | 'value' | 'min' | 'max' | 'style'> & { value: number; min: number; max: number; onChange: (value: number) => void; /** Once they let go. */ onDone?: (value: number) => void };

/** A slider that fills up as it moves. */
export function Slide({ value, min, max, onChange, onDone, ...rest }: SlideProps) {
  const done = () => onDone?.(value);
  return (
    <Range
      value={value}
      min={min}
      max={max}
      onChange={(e) => onChange(Number(e.target.value))}
      onPointerUp={done}
      onKeyUp={done}
      onBlur={done}
      style={{ '--at': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
      {...rest}
    />
  );
}

const Steps = styled.span`
  display: flex;
  align-items: center;
  gap: 8px;

  button { width: 48px; padding: 0; font-size: ${rem(24)}; }
  b { min-width: 72px; font-size: ${rem(24)}; text-align: center; }
`;

export const Stepper = ({ name, value, onLess, onMore }: { name: string; value: string; onLess: () => void; onMore: () => void }) => (
  <Steps>
    <Act aria-label={`Less: ${name}`} onClick={onLess}>
      −
    </Act>
    <b aria-live="polite">{value}</b>
    <Act aria-label={`More: ${name}`} onClick={onMore}>
      +
    </Act>
  </Steps>
);

export const Search = styled(Input).attrs({ type: 'search' })`
  max-width: 420px;
  ${narrow} { max-width: none; }
`;

/** Someone asked for something that needs a second yes. */
export function Waiting({ p, me, onSay }: { p: Proposal; me: Staff; onSay: ReturnType<typeof useDo> }) {
  const { a } = useAdmin();
  const mine = p.by === me.id;
  const asked = mine ? 'You' : (staffNamed(a, p.by)?.name ?? 'Someone');
  const yes = mayAgree(a, p, me);
  const who = agreer(a, p.kind, p.by)?.name ?? 'someone else';
  return (
    <Line style={{ minHeight: 0 }}>
      <span className="words">
        <strong>{p.what}</strong>
        <Dim>
          {asked} asked{p.kind === 'rules' ? `. It would start on ${monthAndDay(fromDay(p.starts))}.` : `: “${p.why}”`} {yes ? 'It needs your yes.' : `Waiting for ${who}.`}
        </Dim>
      </span>
      {yes && (
        <Act $tone="primary" onClick={() => onSay.run(agree(p.id), p.kind === 'rules' ? 'Agreed. Everyone will be told before it starts.' : 'Agreed. There’s a new entry in the books.')}>
          I agree
        </Act>
      )}
      {(yes || mine) && <Act onClick={() => onSay.run(dropProposal(p.id), mine ? 'Taken back. Nothing changed.' : 'Turned down. Nothing changed.')}>{mine ? 'Take it back' : 'Say no'}</Act>}
    </Line>
  );
}

const rankNames = ranks.map((r) => r.name);

/** The rules as they are, and the version being tried out. Nothing counts until someone else agrees. */
export function useDraft(part: RulePart) {
  const { a, me } = useAdmin();
  const now = new Date();
  const live = rulesOn(a, now);
  const [changed, setChanged] = useState<Partial<Rules>>({});
  const waiting = waitingOn(a, part);
  const draft: Rules = { ...live, ...(waiting ? waiting.set : changed) };
  const set = changesIn(part, draft, live);
  return { a, me, live, draft, waiting, dirty: !waiting && Object.keys(set).length > 0, what: inPlainWords(set, live, rankNames), problem: ruleProblem(draft), change: (c: Partial<Rules>) => !waiting && setChanged((was) => ({ ...was, ...c })), undo: () => setChanged({}) };
}

/** The bar at the end of a rules page: what's changed, when it starts, and who has to agree. */
export function SecondYes({ part, draft: d, children }: { part: RulePart; draft: ReturnType<typeof useDraft>; children: ReactNode }) {
  const doing = useDo();
  const now = new Date();
  const [starts, setStarts] = useState(() => nextMonday(now));
  const who = agreer(d.a, 'rules', d.me.id)?.name ?? 'someone';
  const coming = comingUp(d.a, part, now);
  return (
    <Panel as="section" style={{ marginTop: 56 }}>
      {d.waiting ? (
        <Waiting p={d.waiting} me={d.me} onSay={doing} />
      ) : (
        <Head>
          <div style={{ flex: '1 1 380px' }}>
            <p style={{ fontSize: rem(20), fontWeight: 700, color: d.problem ? look : undefined }}>{d.problem ?? (d.dirty ? `${d.what}. Not live yet.` : 'Nothing’s changed.')}</p>
            <Soft style={{ marginTop: 6 }}>{children}</Soft>
          </div>
          <Label style={{ width: 200 }}>
            Starts
            <Input type="date" value={starts} min={toDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))} onChange={(e) => setStarts(e.target.value)} />
          </Label>
          {d.dirty && (
            <Act
              onClick={() => {
                d.undo();
                doing.hush();
              }}
            >
              Put it back
            </Act>
          )}
          <Act
            $tone="primary"
            aria-disabled={!d.dirty || !!d.problem}
            onClick={() => {
              if (d.problem) return doing.say({ text: d.problem, bad: true });
              if (!d.dirty) return doing.say({ text: 'Change something first.', bad: true });
              if (doing.run(proposeRules(part, d.draft, starts, rankNames), `Sent to ${who}. Nothing changes without a yes.`, 'Pick a day after today, within a year.')) d.undo();
            }}
          >
            Ask {who} to agree
          </Act>
        </Head>
      )}
      <Status said={doing.said} />
      {coming && (
        <Soft>
          Already agreed: {coming.what.charAt(0).toLowerCase() + coming.what.slice(1)}. It starts on {monthAndDay(fromDay(coming.starts))}.
        </Soft>
      )}
    </Panel>
  );
}

/** What a page says before there's anything on it. */
export const Nothing = ({ first, second, text }: { first: string; second: string; text: string }) => (
  <div style={{ maxWidth: 640 }}>
    <Title>
      {first} <b>{second}</b>
    </Title>
    <Soft $size={20} style={{ marginTop: 18 }}>
      {text}
    </Soft>
  </div>
);
