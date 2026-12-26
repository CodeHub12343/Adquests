'use client';

import styled from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { useTerms } from '@/features/pricing/TermsProvider';
import { shortMoney } from '@/lib/money';
import { color } from '@/theme';
import { Tilt } from './depth';
import { narrow, type, wide } from './size';

/** Two by two at every size, with the wide card changing sides. Each one leans towards the mouse. */
const Grid = styled.ul`
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  gap: ${wide(10, 1.4, 18)};

  li { grid-column: span 10; }
  li:nth-child(4n + 1), li:nth-child(4n) { grid-column: span 14; }
  /* Both sides need room for words on a phone. */
  ${narrow} {
    li { grid-column: span 11; }
    li:nth-child(4n + 1), li:nth-child(4n) { grid-column: span 13; }
  }
  /* Neighbours are the same height, through the layers that tilt. */
  li, li > div, li > div > div { display: grid; grid-template-columns: minmax(0, 1fr); }
`;

const Card = styled.div<{ $fill: string }>`
  display: flex;
  flex-direction: column;
  padding: ${wide(12, 2.4, 36)} ${wide(14, 2.6, 40)} ${wide(16, 2.4, 36)};
  border-radius: ${wide(24, 3, 48)};
  background: ${({ $fill }) => $fill};
  color: ${color.ink};
  transform-style: preserve-3d;

  img { align-self: flex-end; margin-bottom: auto; transform: translateZ(60px); pointer-events: none; }
  h3 { font-size: ${type(34, 6.2, 96)}; font-weight: 800; font-style: italic; line-height: 1; letter-spacing: -0.05em; }
  p { max-width: 400px; margin-top: ${wide(4, 0.7, 10)}; font-size: ${type(16, 1.6, 23)}; line-height: 1.32; text-wrap: pretty; }

  /* As big as the longest word allows. Bigger text grows the sentence, not this. */
  ${narrow} { h3 { font-size: min(9cqw, 64px); } }

  :root[data-contrast] & { background: #000; color: #fff; box-shadow: inset 0 0 0 1.5px #fff; }
`;

const facts: { word: string | null; text: string; fill: string; art: ArtName }[] = [
  { /** What they need to take money out the first time. */ word: null, text: 'What you need to take money out the first time. After that, smaller amounts are fine.', fill: color.money, art: 'bank' },
  { word: 'Honest', text: 'A bad review pays the same as a good one.', fill: color.coral, art: 'smile' },
  { word: 'Private', text: 'Brands see group totals, never your name.', fill: color.sky, art: 'lock' },
  { word: 'Free', text: 'You’ll never pay to join, or to unlock money you’ve earned.', fill: color.lilac, art: 'gem' },
];

export function Facts() {
  const { first } = useTerms();
  return (
    <Grid>
      {facts.map(({ word, text, fill, art }) => (
        <li key={art}>
          <Tilt most={6}>
            <Card $fill={fill}>
              <Art name={art} alt="" width={220} style={{ width: 'clamp(74px, 15cqw, 210px)', height: 'auto' }} />
              <h3>{word ?? shortMoney(first)}</h3>
              <p>{text}</p>
            </Card>
          </Tilt>
        </li>
      ))}
    </Grid>
  );
}
