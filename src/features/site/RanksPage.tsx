'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { ranks, type Rank } from '@/data/ranks';
import { useTerms } from '@/features/pricing/TermsProvider';
import { partsWith, type PartId } from '@/features/ranks/score';
import { payRange } from '@/features/ranks/words';
import { color, rem } from '@/theme';
import { Heading, Headline, Lead, Section, Two } from './parts';
import { SitePage } from './SitePage';
import { narrow, type, wide } from './size';

const Badges = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  margin-top: 20px;

  ${narrow} { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 12px; }
`;

const Badge = styled.button<{ $up: number }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin-top: ${({ $up }) => $up}px;
  padding-bottom: 10px;

  ${narrow} { margin-top: 0; }

  img {
    transform: scale(0.82);
    filter: brightness(0.8);
    transition: transform 0.5s cubic-bezier(0.2, 0.9, 0.3, 1), filter 0.3s;
  }
  &:hover img { }
  span { margin-top: 6px; padding: 6px ${wide(8, 1.4, 16)}; border-radius: 20px; font-size: ${type(16, 1.5, 20)}; font-weight: 700; }

  &[aria-pressed='true'] {
    img { transform: scale(1.14) translateY(-8px); }
    span { background: ${color.white}; color: ${color.ink}; }
  }
`;

const Chosen = styled(Two)`
  align-items: end;
  margin-top: ${wide(30, 4, 60)};

  > div:first-child div { font-size: ${type(56, 8, 122)}; font-weight: 200; line-height: 1; letter-spacing: -0.05em; }
  > div:first-child p { margin-top: 8px; color: ${color.textSoft}; }
  > div:last-child p:first-child { font-size: ${type(24, 2.4, 34)}; font-weight: 600; line-height: 1.25; }
`;

const Score = styled.div`
  display: flex;
  gap: 4px;
  height: ${wide(150, 15, 210)};
  margin-top: 44px;

  button {
    display: flex;
    flex: var(--share) 1 0;
    flex-direction: column;
    justify-content: space-between;
    gap: 6px;
    min-width: 0;
    padding: 18px 16px;
    border-radius: 26px;
    background: ${color.card};
    text-align: left;
    transition: background-color 0.2s;
  }
  button:hover { background: ${color.raised}; }
  button[aria-pressed='true'] { background: ${color.money}; color: ${color.ink}; }
  span:first-child { font-size: ${type(28, 3.4, 50)}; font-weight: 200; line-height: 1; letter-spacing: -0.03em; }
  span:last-child { font-size: ${rem(17)}; font-weight: 700; line-height: 1.2; }

  ${narrow} {
    flex-direction: column;
    height: auto;
    button { flex: none; min-height: 66px; }
  }
`;

const Tip = styled.p`
  max-width: 900px;
  min-height: 2.8em;
  margin-top: 26px;
  font-size: ${type(22, 2.2, 32)};
  font-weight: 300;
  line-height: 1.35;
`;

const Never = styled.ul`
  font-size: ${type(24, 2.6, 38)};
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.015em;

  li { padding: 16px 0; }
`;

const needs = (score: number, skills: number) => `You’ll need a score of ${score}${skills ? `, and ${skills === 1 ? 'one skill' : 'two skills'} you’ve proved` : ''}.`;

const howWith = (scores: readonly number[]): Record<Rank, string> => ({
  Explorer: 'This is where everyone starts.',
  Bronze: 'Finish a few ads and get most answers right.',
  Silver: 'Keep showing up and give answers people can use.',
  Gold: needs(scores[3]!, ranks[3].skills),
  Platinum: needs(scores[4]!, ranks[4].skills),
  Diamond: needs(scores[5]!, ranks[5].skills),
});

const words: Record<PartId, { name: string; tip: string }> = {
  finishing: { name: 'Finishing', tip: 'Finish what you start, and come back often.' },
  facts: { name: 'Understanding', tip: 'Remember what the ad said. Another go after a wrong answer is fine.' },
  thought: { name: 'Useful answers', tip: 'A real sentence beats “good”. Say why.' },
  real: { name: 'Being you', tip: 'One person, one account, no bots. A quick ID check settles it.' },
  skills: { name: 'Skills', tip: 'Drive for a living? Work in a kitchen? Prove it and better ads open up. This part’s optional.' },
};

const never = ['Giving a bad review', 'Skipping ads you don’t like', 'Reading slowly, or quickly', 'Using a screen reader or captions', 'Stopping an ad early'];

export function RanksPage() {
  const { scores, weights } = useTerms();
  const [place, setPlace] = useState(3);
  const [part, setPart] = useState<PartId>('finishing');
  const rank = ranks[place]!;

  return (
    <SitePage
      invite={{ first: 'Everyone starts', second: 'as an Explorer', label: 'Create my account', href: '/join' }}
    >
      <Section $top={wide(26, 3.4, 50)}>
        <Headline>
          Good answers
          <br />
          <b>move you up</b>
        </Headline>
        <Badges role="group" aria-label="Ranks">
          {ranks.map((r, i) => (
            <Badge key={r.name} type="button" aria-pressed={i === place} onClick={() => setPlace(i)} $up={(ranks.length - 1 - i) * 26}>
              <Art name={r.art} alt="" width={210} loading="eager" style={{ width: 'min(210px, 100%)', height: 'auto' }} />
              <span>{r.name}</span>
            </Badge>
          ))}
        </Badges>
        <Chosen aria-live="polite">
          <div>
            <div>{payRange(rank)}</div>
            <p>for each ad or task at {rank.name}</p>
          </div>
          <div>
            <p>{rank.what}</p>
            <Lead style={{ marginTop: 12 }}>{howWith(scores)[rank.name]}</Lead>
          </div>
        </Chosen>
      </Section>

      <Section $top={wide(110, 12, 180)}>
        <Heading>
          What makes up <b>your score</b>
        </Heading>
        <Score role="group" aria-label="Parts of your score">
          {partsWith(weights).map(({ id, most }) => (
            <button key={id} type="button" aria-pressed={id === part} onClick={() => setPart(id)} style={{ ['--share' as string]: most }}>
              <span>{most}%</span>
              <span>{words[id].name}</span>
            </button>
          ))}
        </Score>
        <Tip aria-live="polite">{words[part].tip}</Tip>
      </Section>

      <Section $top={wide(100, 11, 170)}>
        <Two $top>
          <Heading>
            What <b>never</b> counts against you
          </Heading>
          <Never>
            {never.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </Never>
        </Two>
      </Section>

      <Section $top={wide(60, 7, 110)}>
        <Lead style={{ maxWidth: 760 }}>Think your score’s wrong? Ask us to look again from My score in the app. A person will check it.</Lead>
      </Section>
    </SitePage>
  );
}
