'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button, ButtonLink } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Scene, sceneText } from '@/components/Scene';
import { rankAfter } from '@/data/ranks';
import { useMember } from '@/features/account/useMember';
import { useTerms } from '@/features/pricing/TermsProvider';
import { report, useReported } from '@/features/support/useSupport';
import { color, fit, layer, rem } from '@/theme';
import { pointsPerSkill, type PartId } from './score';
import { ScoreRing } from './ScoreRing';
import { SkillsSheet } from './SkillsSheet';
import { useScore } from './useScore';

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

const Total = styled.div`
  font-size: 96px;
  font-weight: 200;
  line-height: 0.95;
  letter-spacing: -0.05em;
`;

const Small = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  color: ${color.textSoft};
  font-size: ${sceneText(16)};

  & + & { margin-top: 8px; color: ${color.white}; font-weight: 700; }
`;

const Rows = styled.div`
  margin: ${fit(2, 8)} -10px 0;

  button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    min-height: 44px;
    padding: 0 14px;
    border-radius: 22px;
    font-size: ${rem(17)};
    font-weight: 500;
    text-align: left;
    transition: background-color 0.2s;
  }
  button:hover { background: rgba(255, 255, 255, 0.087); }
  button[aria-pressed='true'] { background: ${layer.chosen}; font-weight: 700; }
  span + span { flex: none; font-variant-numeric: tabular-nums; }
`;

const Tip = styled.p`
  min-height: 2.8em;
  margin: ${fit(8, 14)} 4px ${fit(10, 20)};
  color: ${color.textSoft};
  font-size: ${rem(17)};
  line-height: 1.4;
`;

export function ScoreScreen() {
  const { rank, idChecked, skills: added } = useMember();
  const { parts, total } = useScore();
  const [chosen, choose] = useState<PartId>('skills');
  const [adding, setAdding] = useState(false);
  const asked = useReported('score');
  const next = rankAfter(rank, useTerms().scores);
  const quizzes = added.length > 0;

  const tips: Record<PartId, string> = {
    finishing: 'Every ad you finish adds a point. Stopping early still pays and won’t cost you points.',
    facts: 'Every right answer adds a point, even on a second try.',
    thought: 'Say why, not just what. Harsh opinions count as much as kind ones.',
    real: idChecked ? 'One account, one person. Your ID is checked, so this one is full.' : 'One account, one person. Checking your ID adds the last point.',
    skills: quizzes ? 'Your quizzes are ready. We’ll add the points when you pass.' : `${next ? `Your quickest way to ${next.name}.` : 'Brands look for these.'} Each skill you prove adds ${pointsPerSkill} points.`,
  };
  const goal = next ? `${next.name} at ${next.score}` : 'You’re at the top';

  return (
    <Frame back="/app/rankings" backLabel="Back to ranks" bottom={18} top={<Heading>My score</Heading>}>
      <Scene width={390} height={302} min={0.66}>
        <ScoreRing parts={parts} chosen={chosen} onChoose={choose} label={`Score ${total} of 100. ${goal}.`}>
          <Total>{total}</Total>
          <Small>out of 100</Small>
          <Small>
            {next && <Art name={next.art} alt="" width={30} loading="eager" />}
            {goal}
          </Small>
        </ScoreRing>
      </Scene>
      <Rows role="group" aria-label="What makes up your score">
        {parts.map((p) => (
          <button key={p.id} type="button" aria-pressed={p.id === chosen} onClick={() => choose(p.id)}>
            <span>{p.name}</span>
            <span>
              {p.points} of {p.most}
            </span>
          </button>
        ))}
      </Rows>
      <Tip aria-live="polite">{tips[chosen]}</Tip>
      <div style={{ marginTop: 'auto' }}>
        {chosen === 'skills' && !quizzes ? (
          <Button $tone="white" $height={56} $size={18} onClick={() => setAdding(true)}>
            Add a skill
          </Button>
        ) : (
          <ButtonLink href="/app/dashboard" $tone="white" $height={56} $size={18}>
            Find an ad
          </ButtonLink>
        )}
        <Button $tone="quiet" $height={46} $size={16} aria-disabled={asked} onClick={() => void (asked || report('score', 'I think my score is wrong. Can a person check it?'))} style={{ marginTop: 6 }}>
          {asked ? 'A person will take a look' : 'This score seems wrong'}
        </Button>
      </div>
      <SkillsSheet open={adding} onClose={() => setAdding(false)} />
    </Frame>
  );
}
