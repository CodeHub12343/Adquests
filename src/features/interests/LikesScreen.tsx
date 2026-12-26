'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Scene } from '@/components/Scene';
import { Title } from '@/components/Title';
import { interests, type InterestId } from '@/data/interests';
import { picked, setInterests, useMember } from '@/features/account/useMember';
import { fewestInterests } from '@/features/signup/rules';
import { SignUpStep } from '@/features/signup/SignUpStep';
import { editDraft, useDraft } from '@/features/signup/useDraft';
import { color, fit, layer, rem } from '@/theme';
import { Helix, type Rung } from './Helix';

const Strand = styled.div`
  flex: none;
  margin: ${fit(4, 18)} -22px ${fit(12, 24)};
`;

const Line = styled.p`
  margin: ${fit(4, 8)} 2px ${fit(12, 22)};
  color: ${color.textSoft};
  font-size: ${rem(16)};
  line-height: 1.4;
`;

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${fit(8, 12)} 8px;
  margin: 0 -8px ${fit(14, 24)} -2px;
`;

const Chip = styled.button<{ $color: string }>`
  min-height: ${fit(44, 46)};
  padding: 0 17px;
  border-radius: 23px;
  background: ${layer.fill};
  box-shadow: inset 0 0 0 1.5px ${layer.line};
  font-size: ${rem(16)};
  font-weight: 600;
  transition: transform 0.15s, background-color 0.2s, box-shadow 0.2s;

  &:active { transform: scale(0.94); }
  &[aria-pressed='true'] {
    background: ${({ $color }) => $color};
    box-shadow: 0 6px 20px ${({ $color }) => $color}55;
    color: ${color.ink};
  }
`;

const Go = styled(Button)`
  flex: none;
  margin-top: auto;
`;


/** One lit rung for each interest, with a small pair of beads in between. */
const rungsFor = (chosen: readonly InterestId[]): Rung[] =>
  interests
    .flatMap(({ id, color: tint }): Rung[] => {
      const lit = chosen.includes(id);
      return [
        { bar: lit ? tint : null, thickness: 6, bead: lit ? 20 : 14, lit },
        { bar: undefined, thickness: 0, bead: 8, lit: false },
      ];
    })
    .slice(0, -1);

type PickerProps = { chosen: readonly InterestId[]; onChange: (chosen: InterestId[]) => void; onDone: () => void };

function Picker({ chosen, onChange, onDone }: PickerProps) {
  const count = chosen.length;
  const ready = count >= fewestInterests;

  return (
    <>
      <Strand role="img" aria-label={`Your Interest DNA with ${count} ${count === 1 ? 'interest' : 'interests'} lit`}>
        <Scene width={390} height={176} min={0.55}>
          <Helix rungs={rungsFor(chosen)} axis="X" start={13} gap={13} reach={72} seconds={11} twist={15} />
        </Scene>
      </Strand>
      <Title $size={34} style={{ margin: '0 2px' }}>
        What are <b>you into?</b>
      </Title>
      <Line aria-live="polite">{ready ? 'This is your Interest DNA. It finds your ads.' : `Pick at least ${fewestInterests} and I’ll build your Interest DNA.`}</Line>
      <Chips role="group" aria-label="Your interests">
        {interests.map(({ id, name, color: tint }) => {
          const on = chosen.includes(id);
          return (
            <Chip key={id} type="button" $color={tint} aria-pressed={on} onClick={() => onChange(on ? chosen.filter((x) => x !== id) : [...chosen, id])}>
              {name}
            </Chip>
          );
        })}
      </Chips>
      <Go $tone={ready ? 'primary' : 'waiting'} aria-disabled={!ready} onClick={() => ready && onDone()}>
        {ready ? `Carry on with ${count}` : `Pick ${fewestInterests - count} more`}
      </Go>
    </>
  );
}

export function SignUpLikes() {
  const router = useRouter();
  const chosen = useDraft().interests;
  return (
    <SignUpStep step="/register/interests">
      <Picker chosen={chosen} onChange={(next) => editDraft({ interests: next })} onDone={() => router.push('/register/comfort')} />
    </SignUpStep>
  );
}

/** Picking again later, from the Interest DNA page. Interests that were kept keep their settings. */
export function PickAgain() {
  const router = useRouter();
  const kept = useMember().interests;
  const [chosen, setChosen] = useState<InterestId[]>(() => kept.map((i) => i.id));

  const save = () => {
    setInterests((list) => picked(chosen).map((fresh) => list.find((i) => i.id === fresh.id) ?? fresh));
    router.push('/app/preferences/interests');
  };

  return (
    <Frame back="/app/preferences/interests">
      <Picker chosen={chosen} onChange={setChosen} onDone={save} />
    </Frame>
  );
}
