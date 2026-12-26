'use client';

import Link from 'next/link';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { BackLink } from '@/components/BackLink';
import { RowLink } from '@/components/Rows';
import { Column, Screen, TopBar } from '@/components/Screen';
import { planetById, planets } from '@/data/planets';
import { ranks } from '@/data/ranks';
import { setPlanet, signOut, useMember } from '@/features/account/useMember';
import { languages, useComfort } from '@/features/comfort/useComfort';
import { hourName } from '@/features/news/settings';
import { useSettings } from '@/features/news/useSettings';
import { Robot } from '@/features/robot/Robot';
import { useSecurity } from '@/features/security/useSecurity';
import { useSupport } from '@/features/support/useSupport';
import { earned } from '@/features/wallet/ledger';
import { receiptsOf } from '@/features/wallet/receipts';
import { useWallet } from '@/features/wallet/useWallet';
import { monthName } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { plural } from '@/lib/words';
import { color, fit, motion, rem } from '@/theme';
import { accountPaths } from './paths';

const Head = styled.div`
  position: relative;
  flex: none;
  min-height: ${fit(164, 226)};
  padding-top: ${fit(2, 22)};
`;

const World = styled.div`
  position: absolute;
  right: -80px;
  top: ${fit(-70, -56)};
  width: ${fit(210, 268)};
  height: ${fit(210, 268)};
  border-radius: 50%;
  pointer-events: none;

  img { position: absolute; left: -3%; top: -3%; animation: ${motion.spin} 200s linear infinite; }
`;

const Standing = styled(Robot)`
  position: absolute;
  right: -14px;
  top: ${fit(-26, 4)};
`;

const Name = styled.h1<{ $letters: number }>`
  position: relative;
  width: fit-content;
  max-width: 100%;
  overflow-wrap: anywhere;
  font-size: ${({ $letters }) => {
    const size = Math.max(26, Math.min(66, Math.round(430 / Math.max(6.5, $letters))));
    return `clamp(${rem(Math.min(26, size))}, ${(size / 3.9).toFixed(1)}vw, ${rem(size)})`;
  }};
  font-weight: 800;
  font-style: italic;
  line-height: 0.95;
  letter-spacing: -0.04em;
`;

const RankLink = styled(Link)`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  margin: 6px 0 0 -4px;
  padding-right: 10px;
  border-radius: 22px;
  font-size: ${rem(17)};
  font-weight: 600;
`;

const Dyes = styled.div`
  width: fit-content;
  position: relative;
  display: flex;
  margin: 6px 0 0 -10px;

  button { width: 40px; height: 44px; border-radius: 20px; }
  span { display: block; width: 22px; height: 22px; margin: 0 auto; border-radius: 50%; transition: box-shadow 0.2s; }
  [aria-pressed='true'] span { box-shadow: 0 0 0 3px ${color.deep}, 0 0 0 5px ${color.white}; }
`;

const Facts = styled.dl`
  display: flex;
  flex: none;
  justify-content: space-between;
  gap: 12px;
  margin: 0 2px ${fit(6, 20)};

  div { display: flex; flex-direction: column-reverse; justify-content: flex-end; }
  dt { margin-top: 5px; color: ${color.textDim}; font-size: ${rem(15)}; }
  dd { font-size: clamp(${rem(26)}, 8.7vw, ${rem(34)}); font-weight: 200; line-height: 1; letter-spacing: -0.04em; }
`;

const Rows = styled.nav`
  margin: 0 -12px ${fit(2, 12)};

  a { font-size: ${rem(19)}; }
`;

const Out = styled.button`
  display: flex;
  align-items: center;
  align-self: flex-start;
  min-height: 46px;
  margin-top: auto;
  padding: 0 2px;
  color: ${color.textDim};
  font-size: ${rem(17)};
  font-weight: 600;

  &:hover { color: ${color.white}; }
`;

const warn = color.careful;

export function ProfileScreen() {
  const member = useMember();
  const { entries } = useWallet().wallet;
  const { quiet } = useSettings();
  const { others } = useSecurity();
  const { language } = useComfort();
  const threads = useSupport();

  const world = planetById(member.planet);
  const rank = ranks.find((r) => r.name === member.rank)!;
  const finished = receiptsOf(entries).filter((r) => !r.bonus && !r.fixed && !r.checking && r.lines.at(-1)?.amount !== null).length;
  const joined = member.reached.Explorer;
  const replies = threads.filter((t) => t.unread).length;
  const strangers = others.some((d) => d.unknown);

  const facts = [
    ['Earned so far', formatMoney(earned(entries))],
    [finished === 1 ? 'Ad finished' : 'Ads finished', String(finished)],
    ['Joined', joined ? monthName(new Date(joined)) : 'Today'],
  ] as const;

  return (
    <Screen>
      <Column $top={46} $bottom={26}>
        <TopBar style={{ zIndex: 1 }}>
          <BackLink href="/app/dashboard" label="Back to Orbit" />
        </TopBar>
        <Head>
          <World>
            <Art name={world.art} alt="" width={284} preload style={{ width: '106%', height: '106%' }} />
          </World>
          <Standing mood="happy" width={190} preload style={{ width: fit(132, 190) }} />
          <Name $letters={member.name.length}>{member.name}</Name>
          <RankLink href="/app/rankings">
            <Art name={rank.art} alt="" width={38} loading="eager" />
            {member.rank}
          </RankLink>
          <Dyes role="group" aria-label="Your planet’s colour">
            {planets.map((p) => (
              <button key={p.id} type="button" aria-label={p.name} aria-pressed={p.id === member.planet} onClick={() => setPlanet(p.id)}>
                <span style={{ background: p.dot }} />
              </button>
            ))}
          </Dyes>
        </Head>
        <Facts>
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </Facts>
        <Rows aria-label="Your account">
          <RowLink href={accountPaths.interests} name="Interest DNA" note={plural(member.interests.length, 'interest')} />
          <RowLink href={accountPaths.about} name="Which ads fit you" note={member.region ?? 'Tell me'} />
          <RowLink href={accountPaths.friends} name="Friends" note={member.friends.length ? String(member.friends.length) : 'Bring one'} />
          <RowLink href={accountPaths.hearAbout} name="Notifications" note={`Quiet from ${hourName(quiet.from)}`} />
          <RowLink href={accountPaths.comfort} name="Language and comfort" note={languages[language]} />
          <RowLink href={accountPaths.security} name="Security" note={strangers ? 'Check a sign-in' : ''} tone={strangers ? warn : undefined} />
          <RowLink href={accountPaths.information} name="Your information" />
          <RowLink href={accountPaths.help} name="Help" note={replies ? plural(replies, 'reply', 'replies') : ''} />
        </Rows>
        <Out type="button" onClick={() => void signOut()}>
          Sign out
        </Out>
      </Column>
    </Screen>
  );
}
