'use client';

import { useEffect, useState } from 'react';
import styled, { css, keyframes } from 'styled-components';
import { Art } from '@/components/Art';
import { Act, Bob, Head, Label, rule, Tabs, Title, Wrap } from '@/features/portal/parts';
import { narrow, type, wide } from '@/features/site/size';
import { captionAt } from '@/features/business/captions';
import { formatMoney } from '@/lib/money';
import { capital, inWords } from '@/lib/words';
import { color, rem } from '@/theme';
import { judgeAd } from './commands';
import { bad, Dim, fine, look, Mark, Nothing, Status, TextArea } from './parts';
import type { AdCase, Verdict } from './types';
import { useAdmin, useDo, waited } from './useAdmin';

const Columns = styled.div`
  display: grid;
  grid-template-columns: 350px minmax(0, 1fr);
  gap: ${wide(30, 5.4, 90)};
  align-items: start;
  margin-top: 34px;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

const Phone = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 320px;
  max-width: 100%;
  height: 620px;
  margin: 0 auto;
  padding: 32px 28px 44px;
  border-radius: 50px;
  background: ${color.sheet};
  box-shadow: inset 0 0 0 10px ${color.ink};
  text-align: center;
  transform: perspective(1500px) rotateY(13deg) rotateX(4deg);
  transition: transform 0.5s cubic-bezier(0.2, 0.9, 0.3, 1);

  &:hover { transform: none; }
  ${narrow} { transform: none; }
  :root[data-calm] & { transform: none; }
  > div:first-child { display: flex; justify-content: space-between; gap: 12px; width: 100%; font-weight: 700; text-align: left; }
`;

const Track = styled.div`
  width: 100%;
  height: 6px;
  margin-top: 20px;
  border-radius: 3px;
  background: ${color.track};

  span { display: block; height: 6px; border-radius: 3px; background: ${color.money}; }
`;

const thump = keyframes`0% { transform: translate(60px, -150px) rotate(16deg); } 38%, 52% { transform: translate(0, 26px); } 100% { transform: translate(74px, -52px) rotate(12deg); }`;
const ink = keyframes`0%, 40% { transform: rotate(-12deg) scale(1.5); opacity: 0; } 48%, 100% { transform: rotate(-12deg); opacity: 1; }`;

const Stamped = styled.div<{ $fresh: boolean }>`
  position: absolute;
  inset: 0;
  pointer-events: none;

  > span {
    position: absolute;
    left: calc(50% - 115px);
    top: 210px;
    width: 230px;
    padding: 20px 0;
    border: 6px solid;
    border-radius: 26px;
    background: ${color.deep};
    font-size: ${rem(30)};
    font-weight: 800;
    font-style: italic;
    line-height: 1;
    text-align: center;
    transform: rotate(-12deg);
  }
  img { position: absolute; left: calc(50% - 70px); top: 40px; width: 180px; transform: translate(74px, -52px) rotate(12deg); }
  ${({ $fresh }) =>
    $fresh &&
    css`
      > span { animation: ${ink} 0.9s both; }
      img { animation: ${thump} 0.9s cubic-bezier(0.5, 0, 0.3, 1) both; }
    `}
`;

const Claim = styled.li`
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) auto;
  gap: 8px 16px;
  align-items: center;
  min-height: 78px;
  padding: 10px 0;
  border-top: 1.5px solid ${rule};
  line-height: 1.35;

  strong { display: block; font-size: ${rem(19)}; overflow-wrap: anywhere; }
  button[aria-pressed='true'] { background: ${look}; color: ${color.ink}; }
  ${narrow} { button { grid-column: 2; justify-self: start; } }
`;

const Small = styled.h3`
  margin: 28px 0 10px;
  font-size: ${rem(20)};
  font-weight: 700;
`;

const stamps: Record<Verdict, [string, string]> = { yes: ['Approved', fine], more: ['Sent back', look], no: ['Not allowed', bad] };

/** Plays the ad in about six seconds, whatever its length. */
function usePlayer() {
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setAt((t) => Math.min(100, t + 2)), 110);
    return () => clearInterval(timer);
  }, [playing]);
  if (playing && at >= 100) setPlaying(false);
  return {
    at,
    playing,
    toggle: () => {
      if (!playing && at >= 100) setAt(0);
      setPlaying(!playing);
    },
    rewind: () => {
      setAt(0);
      setPlaying(false);
    },
  };
}

const Own = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  margin-top: 18px;

  video, img { flex: 1; width: 100%; min-height: 0; border-radius: 18px; background: ${color.deep}; object-fit: contain; }
  p { min-height: 4em; margin-top: 14px; font-size: ${rem(18)}; font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
`;

/** What the business really uploaded, at its real speed, with the captions people will see. */
function Real({ ad }: { ad: AdCase }) {
  const [now, setNow] = useState(0);
  const { url, video } = ad.file!;
  return (
    <Own>
      {video ? (
        <video src={url} controls playsInline preload="metadata" aria-label={`The ad for ${ad.name}`} onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} />
      ) : (
        // It's private, so Next's image service can't fetch it.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`The ad for ${ad.name}`} />
      )}
      {video && <p>{captionAt(ad.said ?? [], now)}</p>}
    </Own>
  );
}

function CheckAds() {
  const { a } = useAdmin();
  const doing = useDo();
  const player = usePlayer();
  const now = new Date();
  const cases = a.ads;
  const [id, setId] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  /** The last one stamped here. An ad from the business portal leaves the list, so it's kept until they move on. */
  const [stamped, setStamped] = useState<AdCase | null>(null);
  const kept = stamped && stamped.id === id ? stamped : undefined;
  const ad = kept ?? cases.find((x) => x.id === id) ?? cases.find((x) => !x.verdict) ?? cases[0]!;
  const left = cases.filter((x) => !x.verdict);
  const next = left.find((x) => x.id !== ad.id);

  const key = (i: number) => `${ad.id}/${i}`;
  const isWrong = (i: number) => marks[key(i)] ?? !ad.claims[i]!.ok;
  const problems = ad.claims.filter((_, i) => isWrong(i));
  const note = notes[ad.id] ?? problems.map((c) => `${c.name}: ${c.text.charAt(0).toLowerCase()}${c.text.slice(1)}`).join('\n');

  const pick = (next: string) => {
    setId(next);
    player.rewind();
    doing.hush();
  };
  const decide = (verdict: Verdict) => () => {
    if (verdict === 'yes' && problems.length) return doing.say({ text: problems.length === 1 ? 'There’s still a problem marked above.' : `There are still ${inWords(problems.length)} problems marked above.`, bad: true });
    if (verdict === 'more' && !note.trim()) return doing.say({ text: 'Mark what’s wrong first, so they know what to fix.', bad: true });
    const text = { yes: `Approved. ${ad.business} can run it.`, more: `Sent back to ${ad.business} with your note. None of their money’s been spent.`, no: `${ad.business} gets every cent back, and a link to the rules.` }[verdict];
    if (verdict === 'yes' && ad.blocked) return doing.say({ text: 'Check the business first. Its ads can’t run until you’ve let it in.', bad: true });
    const done = doing.run(judgeAd(ad.id, verdict, note, problems.length), text, 'This one’s already decided.');
    if (!done) return;
    setId(ad.id);
    setStamped({ ...ad, verdict });
  };

  return (
    <>
      <Head>
        <Title>
          {left.length ? 'Would you' : 'Every ad’s'} <b>{left.length ? 'show this?' : 'been checked'}</b>
        </Title>
        <Tabs aria-label="Ads waiting">
          {cases.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === ad.id} onClick={() => pick(x.id)}>
              {x.name}
              {x.verdict && <span aria-label=", decided"> ✓</span>}
            </button>
          ))}
        </Tabs>
      </Head>
      <Columns>
        <div style={{ position: 'relative' }}>
          <Phone>
            <div>
              <span style={{ overflowWrap: 'anywhere' }}>{ad.business}</span>
              <span style={{ color: color.moneySoft }}>{formatMoney(ad.pay)}</span>
            </div>
            {ad.file ? (
              <Real key={ad.id} ad={ad} />
            ) : (
              <>
            <Bob name={ad.art} alt="" width={220} style={{ height: 220, marginTop: 34 }} />
            <p style={{ flex: 1, marginTop: 22, fontSize: rem(23), fontWeight: 700, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{ad.captions[Math.min(ad.captions.length - 1, Math.floor((player.at / 100) * ad.captions.length))]}</p>
            <Act $tone="white" onClick={player.toggle}>
              {player.playing ? 'Pause' : player.at >= 100 ? 'Play again' : 'Play the ad'}
            </Act>
            <Track aria-hidden="true">
              <span style={{ width: `${player.at}%` }} />
            </Track>
              </>
            )}
          </Phone>
          {ad.verdict && (
            <Stamped key={ad.id + ad.verdict} $fresh={!!kept} aria-hidden="true">
              <span style={{ color: stamps[ad.verdict][1], borderColor: stamps[ad.verdict][1] }}>{stamps[ad.verdict][0]}</span>
              <Art name="stamp" alt="" width={180} />
            </Stamped>
          )}
        </div>
        <div>
          <Dim as="p">
            {ad.business}. {ad.what}.{!ad.verdict && ` Waiting ${waited(ad.since, now)}.`}
          </Dim>
          <h2 style={{ marginTop: 2, fontSize: type(30, 3.5, 50), fontWeight: 800, fontStyle: 'italic', lineHeight: 1.05, letterSpacing: '-0.035em', overflowWrap: 'anywhere' }}>“{ad.name}”</h2>
          <Small>What it says, and whether it’s true</Small>
          <ul>
            {ad.claims.map((c, i) => (
              <Claim key={c.name}>
                <Mark ok={!isWrong(i)} />
                <span>
                  <strong>{c.name}</strong>
                  <Dim>{c.text}</Dim>
                </span>
                {!ad.verdict && (
                  <Act aria-pressed={isWrong(i)} aria-label={`${c.name}: ${isWrong(i) ? 'problem' : 'fine'}`} onClick={() => { setMarks({ ...marks, [key(i)]: !isWrong(i) }); doing.hush(); }}>
                    {isWrong(i) ? 'Problem' : 'Fine'}
                  </Act>
                )}
              </Claim>
            ))}
          </ul>
          <Small>What we’ll ask people</Small>
          {ad.questions.map((q) => (
            <div key={q.text} style={{ padding: '12px 0', borderTop: `1.5px solid ${rule}` }}>
              <b style={{ fontSize: rem(18) }}>{q.text}</b>
              <Dim as="p">{q.answer}</Dim>
            </div>
          ))}
          {problems.length > 0 && !ad.verdict && (
            <Label style={{ marginTop: 22 }}>
              What they need to change
              <TextArea rows={3} maxLength={1000} value={note} onChange={(e) => { setNotes({ ...notes, [ad.id]: e.target.value }); doing.hush(); }} />
            </Label>
          )}
          <div style={{ margin: '20px 0 14px' }}>
            <Status said={doing.said.text || !ad.verdict ? doing.said : { text: `${capital(stamps[ad.verdict][0].toLowerCase())}.` }} />
          </div>
          <Wrap>
            {!ad.verdict && (
              <>
                <Act $tone="primary" onClick={decide('yes')}>
                  Approve it
                </Act>
                <Act style={{ minHeight: 54 }} onClick={decide('more')}>
                  Send it back
                </Act>
                <Act style={{ minHeight: 54 }} onClick={decide('no')}>
                  Not allowed
                </Act>
              </>
            )}
            {ad.verdict && next && (
              <Act $tone="white" style={{ minHeight: 54 }} onClick={() => pick(next.id)}>
                Next ad
              </Act>
            )}
          </Wrap>
        </div>
      </Columns>
    </>
  );
}

export function CheckAdsPage() {
  const { a } = useAdmin();
  return a.ads.length ? <CheckAds /> : <Nothing first="No ads" second="to check" text="When a business sends one, it waits here for a person." />;
}
