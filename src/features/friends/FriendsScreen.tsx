'use client';

import { useEffect, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { Art } from '@/components/Art';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Scene } from '@/components/Scene';
import { friends } from '@/data/friends';
import { useMember } from '@/features/account/useMember';
import { useTerms } from '@/features/pricing/TermsProvider';
import { useWallet } from '@/features/wallet/useWallet';
import { webAddress } from '@/lib/brand';
import { dayName } from '@/lib/dates';
import { formatMoney, sum } from '@/lib/money';
import { color, fit, layer, rem } from '@/theme';
import { copy, inviteCode, share, type Outcome } from './invite';

const round = keyframes`from { offset-distance: 0%; } to { offset-distance: 100%; }`;

const Heading = styled.h1`
  position: absolute;
  inset: 0 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: ${rem(19)};
  font-weight: 700;
  pointer-events: none;
`;

const Sky = styled.div`
  position: absolute;
  inset: 0;

  > svg { position: absolute; inset: 0; fill: none; stroke: ${color.edge}; }
  &:hover > button, &:focus-within > button { animation-play-state: paused; }
`;

const Moon = styled.button<{ $seconds: number; $empty: boolean }>`
  position: absolute;
  left: 0;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  border: ${({ $empty }) => ($empty ? `2.5px dashed ${color.edge}` : 0)};
  border-radius: 50%;
  offset-rotate: 0deg;
  font-size: ${rem(26)};
  font-weight: 800;
  animation: ${round} ${({ $seconds }) => $seconds}s linear infinite;

  &[aria-pressed='true'] { ${({ $empty }) => ($empty ? `border-color: ${color.white};` : `box-shadow: 0 0 0 4px ${color.white};`)} }
  /* Keeps the moon easy to tap when the picture shrinks. */
  &::before { content: ''; position: absolute; inset: -8px; border-radius: 50%; }
  img { position: absolute; inset: 0; }
  span { position: relative; }
`;

const Words = styled.div`
  min-height: ${rem(118)};
  margin: ${fit(4, 12)} 2px ${fit(8, 14)};
  text-align: center;

  h2 { font-size: ${rem(32)}; font-weight: 700; line-height: 1.1; letter-spacing: -0.02em; }
  p { margin-top: 8px; color: ${color.textSoft}; font-size: ${rem(17)}; line-height: 1.4; text-wrap: balance; }
`;

const LinkBox = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 58px;
  margin: auto 0 16px;
  padding: 6px 6px 6px 22px;
  border-radius: 29px;
  background: ${layer.well};
  box-shadow: inset 0 0 0 1.5px ${layer.line};
  font-size: ${rem(17)};
  font-weight: 600;

  > span { min-width: 0; overflow-wrap: break-word; user-select: all; }
`;

const Foot = styled.p`
  margin-top: 14px;
  color: ${color.textDim};
  font-size: ${rem(15)};
  text-align: center;
`;

/** Each orbit is a circle round the planet. The last two share the widest one. */
const spots = [
  { radius: 104, seconds: 60, start: 8 },
  { radius: 138, seconds: 84, start: 62 },
  { radius: 168, seconds: 110, start: 34 },
  { radius: 168, seconds: 110, start: 84 },
] as const;

const circle = (r: number) => `path('M${195 - r} 195 A${r} ${r} 0 1 1 ${195 + r} 195 A${r} ${r} 0 1 1 ${195 - r} 195')`;

const footnotes: Partial<Record<Outcome, string>> = {
  copied: 'Link copied. Paste it to a friend.',
  shared: 'Sent. They land in your orbit when they join.',
  failed: 'Press and hold the link to copy it.',
};

export function FriendsScreen() {
  const member = useMember();
  const { entries } = useWallet().wallet;
  const [now] = useState(() => new Date());
  const [chosen, choose] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [copied, setCopied] = useState(false);
  const code = inviteCode(member.name);
  const link = `${webAddress}/${code}`;
  const bonus = formatMoney(useTerms().bonus);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const joined = friends
    .filter((f) => member.friends.includes(f.id))
    .slice(0, spots.length - 1)
    .map((f) => ({ ...f, paid: entries.find((e) => 'friend' in e.from && e.from.friend === f.id) }));
  const total = sum(entries.filter((e) => 'friend' in e.from).map((e) => e.amount));

  const moons = [
    ...joined.map((f) => {
      const day = f.paid && dayName(new Date(f.paid.at), now);
      return {
        id: f.id,
        name: f.name,
        letter: f.name.slice(0, 1),
        art: f.art,
        head: f.paid ? `${f.name} earned you ${formatMoney(f.paid.amount)}` : `${f.name} has joined`,
        text: day ? `They finished their first ad ${day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : `on ${day}`}.` : `You both get ${bonus} when ${f.name} finishes a first ad.`,
      };
    }),
    { id: 'empty', name: 'Empty spot', letter: '+', art: null, head: 'This spot is free', text: 'Send your link and a friend lands here.' },
  ];
  const moon = moons.find((m) => m.id === chosen);

  const invite = async () => {
    choose('empty');
    setOutcome(await share(link));
  };
  const copyLink = async () => {
    const result = await copy(`https://${link}`);
    setCopied(result === 'copied');
    setOutcome(result === 'copied' ? null : result);
  };

  return (
    <Frame back="/app/rankings" backLabel="Back to ranks" bottom={24} top={<Heading>Your orbit</Heading>}>
      <Scene width={390} height={390} min={0.6}>
        <Sky>
          <svg width="390" height="390" viewBox="0 0 390 390" strokeWidth="1.5" aria-hidden="true">
            <circle cx="195" cy="195" r="104" />
            <circle cx="195" cy="195" r="138" strokeDasharray="1 8" strokeLinecap="round" />
            <circle cx="195" cy="195" r="168" />
          </svg>
          <Art name="planet" alt="" width={144} loading="eager" style={{ position: 'absolute', left: 123, top: 123 }} />
          <Art name="smile" alt="" width={96} loading="eager" style={{ position: 'absolute', left: 147, top: 150 }} />
          {moons.map((m, i) => {
            const spot = m.art ? spots[i]! : spots[3];
            return (
              <Moon
                key={m.id}
                type="button"
                aria-label={m.name}
                aria-pressed={m.id === chosen}
                onClick={() => choose(m.id)}
                $seconds={spot.seconds}
                $empty={!m.art}
                style={{ offsetPath: circle(spot.radius), offsetDistance: `${spot.start}%`, animationDelay: `${((-spot.seconds * spot.start) / 100).toFixed(1)}s` }}
              >
                {m.art && <Art name={m.art} alt="" width={60} loading="eager" />}
                <span>{m.letter}</span>
              </Moon>
            );
          })}
        </Sky>
      </Scene>
      <Words aria-live="polite">
        <h2>{moon ? moon.head : joined.length ? `${formatMoney(total)} from friends` : 'Bring your first friend'}</h2>
        <p>{moon ? moon.text : `You both get ${bonus} when a friend finishes their first ad.${joined.length ? ' Tap a moon to see who’s who.' : ''}`}</p>
      </Words>
      <LinkBox>
        <span>
          {webAddress}/<wbr />
          {code}
        </span>
        <Button $tone="white" $height={46} $size={16} $wide={false} onClick={copyLink}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </LinkBox>
      <Button onClick={invite}>Invite a friend</Button>
      <Foot aria-live="polite">{(outcome && footnotes[outcome]) ?? 'Only for real friends. Second accounts don’t count.'}</Foot>
    </Frame>
  );
}
