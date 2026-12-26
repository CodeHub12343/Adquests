'use client';

import { useState } from 'react';
import styled, { css } from 'styled-components';
import { Art } from '@/components/Art';
import { BackLink } from '@/components/BackLink';
import { Button, ButtonLink } from '@/components/Button';
import { Column, Screen, TopBar } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { Title } from '@/components/Title';
import { interestById, type InterestId } from '@/data/interests';
import { setInterests, useMember, type HowOften } from '@/features/account/useMember';
import { color, fit, layer, rem } from '@/theme';
import { Helix, type Rung } from './Helix';

const rowHeight = 70;

const Wipe = styled.button`
  min-height: 44px;
  color: ${color.textDim};
  font-size: ${rem(16)};
  font-weight: 600;
`;

const Intro = styled.p`
  margin: ${fit(2, 7)} 10px ${fit(8, 20)};
  color: ${color.textSoft};
  font-size: ${rem(16)};
  line-height: 1.4;
`;

const Body = styled.div`
  position: relative;
  flex: 1 0 auto;
  padding-left: 122px;
`;

const Strand = styled.div`
  position: absolute;
  left: 0;
  top: 0;
  width: 116px;
`;

const Row = styled.button`
  display: block;
  width: 100%;
  height: ${rowHeight - 8}px;
  margin-bottom: 8px;
  padding: 0 16px;
  overflow: hidden;
  border-radius: 22px;
  text-align: left;
  transition: background-color 0.25s;

  &:hover { background: rgba(255, 255, 255, 0.099); }
  &[aria-pressed='true'] { background: ${layer.chosen}; }

  b { display: block; font-size: ${rem(20)}; font-weight: 700; line-height: 1.15; }
  span { display: block; margin-top: 2px; color: ${color.textSoft}; font-size: ${rem(14)}; }
`;

const Card = styled.section`
  position: sticky;
  bottom: calc(14px + env(safe-area-inset-bottom));
  z-index: 1;
  flex: none;
  margin-top: 12px;
  padding: 18px 18px 6px;
  border-radius: 30px;
  background: ${color.raised};
  box-shadow: inset 0 0 0 1.5px ${layer.line};

  h2 { font-size: ${rem(18)}; font-weight: 600; }
  h2 b { font-weight: 800; font-style: italic; }

  :root[data-contrast] & { background: #000; }
`;

const Often = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 14px 0 8px;
`;

const Level = styled(Button)`
  padding: 0 4px;
  font-size: min(${rem(16)}, 4.4vw);
  ${({ 'aria-pressed': on }) =>
    !on &&
    css`
      background: ${layer.well};
      color: ${color.white};
    `}
`;

const Question = styled.p`
  margin: 4px 2px 18px;
  font-size: ${rem(20)};
  font-weight: 600;
  line-height: 1.32;
`;

const Pair = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
`;

const Forget = styled(Button)`
  background: rgba(255, 110, 150, 0.24);
  box-shadow: inset 0 0 0 1.5px ${color.wrong};
  color: ${color.white};
`;

const Empty = styled.div`
  padding: ${fit(20, 92)} 12px 24px 0;
  font-size: ${rem(20)};
  font-weight: 600;
  line-height: 1.32;

  p { margin-top: 8px; }
`;

const thickness = [2, 6, 11] as const;
const levels = ['Hardly', 'Sometimes', 'Often'] as const;
const dim = color.edge;
/** With nothing chosen, the DNA is still there, just unlit. */
const emptyRows = 6;

export function InterestDnaScreen() {
  const list = useMember().interests;
  const [chosen, setChosen] = useState<InterestId | null>(list[0]?.id ?? null);
  const [asking, setAsking] = useState(false);

  const current = list.find((i) => i.id === chosen) ?? list[0];
  const about = current && interestById(current.id);
  const rows = list.length || emptyRows;

  const rungs: Rung[] = Array.from({ length: rows * 3 + 1 }, (_, i) => {
    if (i % 3 !== 1) return { bar: undefined, thickness: 0, bead: 9, lit: false };
    const interest = list[(i - 1) / 3];
    if (!interest) return { bar: null, thickness: 3, bead: 12, lit: false };
    const isChosen = interest === current;
    const lit = interest.often > 0;
    return { bar: lit ? interestById(interest.id).color : dim, thickness: thickness[interest.often], bead: isChosen ? 24 : 18, lit };
  });

  const setOften = (often: HowOften) => setInterests((all) => all.map((i) => (i.id === current?.id ? { ...i, often } : i)));

  return (
    <Screen style={{ overflow: 'clip' }}>
      <Column $side={12} $top={46} $bottom={14}>
        <TopBar style={{ padding: '0 10px' }}>
          <BackLink href="/app/profile" label="Back to profile" />
          {list.length > 0 && (
            <Wipe type="button" aria-haspopup="dialog" onClick={() => setAsking(true)}>
              Forget all
            </Wipe>
          )}
        </TopBar>
        <Title $size={36} style={{ margin: `${fit(0, 8)} 10px 0` }}>
          Your <b>Interest DNA</b>
        </Title>
        <Intro>{list.length ? 'This decides which ads I find. Change anything.' : 'There’s nothing here right now.'}</Intro>
        <Body>
          <Strand style={{ height: rows * rowHeight }}>
            <Helix rungs={rungs} axis="Y" start={8} gap={rowHeight / 3} reach={46} seconds={9} twist={21} />
          </Strand>
          {list.map((i) => (
            <Row key={i.id} type="button" aria-pressed={i === current} onClick={() => setChosen(i.id)}>
              <b>{interestById(i.id).name}</b>
              <span>{i.why}</span>
            </Row>
          ))}
          {!list.length && (
            <Empty>
              <Art name="head" alt="" width={130} />
              <p>All forgotten. You’ll see a mix of everything until you pick again.</p>
            </Empty>
          )}
        </Body>
        {current && about ? (
          <Card>
            <h2 aria-live="polite">
              How often should I show you <b>{about.name.toLowerCase()}</b>?
            </h2>
            <Often role="group" aria-label="How often">
              {levels.map((name, i) => (
                <Level key={name} $tone="white" $height={50} $size={16} aria-pressed={current.often === i} onClick={() => setOften(i as HowOften)}>
                  {name}
                </Level>
              ))}
            </Often>
            <Button $tone="quiet" $height={48} $size={16} style={{ color: color.white }} onClick={() => setInterests((all) => all.filter((i) => i.id !== current.id))}>
              Forget {about.name.toLowerCase()}
            </Button>
          </Card>
        ) : (
          <ButtonLink href="/app/preferences/interests/pick" style={{ margin: '12px 10px 20px', width: 'auto' }}>
            Pick my interests
          </ButtonLink>
        )}
      </Column>
      <Sheet open={asking} onClose={() => setAsking(false)} label="Forget everything">
        <Question>Forget all your interests? Your money and rank stay as they are.</Question>
        <Pair>
          <Button $tone="white" $height={54} $size={17} onClick={() => setAsking(false)}>
            Keep them
          </Button>
          <Forget
            $tone="glass"
            $height={54}
            $size={17}
            onClick={() => {
              setInterests(() => []);
              setAsking(false);
            }}
          >
            Forget all
          </Forget>
        </Pair>
      </Sheet>
    </Screen>
  );
}
