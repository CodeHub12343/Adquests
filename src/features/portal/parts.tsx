'use client';

import Link from 'next/link';
import styled, { css } from 'styled-components';
import { Art } from '@/components/Art';
import { Button, ButtonLink } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Choices, field } from '@/features/site/parts';
import { narrow, type, wide } from '@/features/site/size';
import { color, motion, rem } from '@/theme';

export const rule = 'rgba(255, 255, 255, 0.16)';

/** Bars on a chart, and the one that's chosen or right. */
export const bar = color.bar;
export const barChosen = color.money;

const heading = css`
  text-wrap: balance;
  overflow-wrap: anywhere;
  b { font-weight: 800; font-style: italic; }
`;

export const Title = styled.h1`
  ${heading}
  font-size: ${type(36, 4.3, 60)};
  font-weight: 200;
  line-height: 1.02;
  letter-spacing: -0.04em;
`;

export const Subtitle = styled.h2`
  ${heading}
  font-size: ${type(25, 2.4, 34)};
  font-weight: 300;
  line-height: 1.08;
  letter-spacing: -0.03em;
`;

export const Soft = styled.p<{ $size?: number }>`
  color: ${color.textSoft};
  ${({ $size }) => $size && `font-size: ${rem($size)};`}
`;

/** A big thin number. */
export const Figure = styled.div<{ $size: string }>`
  font-size: ${({ $size }) => $size};
  font-weight: 200;
  line-height: 1;
  letter-spacing: -0.045em;
`;

export const Panel = styled.div<{ $fill?: string }>`
  padding: ${wide(20, 2.2, 32)};
  border-radius: 34px;
  background: ${({ $fill = color.card }) => $fill};
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.21);

  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;

export const Head = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
`;

export const Wrap = styled.div<{ $gap?: number }>`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ $gap = 10 }) => $gap}px;
`;

export const Half = styled.div<{ $gap?: string }>`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ $gap = wide(20, 2.4, 36) }) => $gap};

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

/** A wide column and a narrower one beside it. */
export const Main = styled.div<{ $middle?: boolean }>`
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: ${wide(20, 2.6, 40)};
  align-items: ${({ $middle }) => ($middle ? 'center' : 'stretch')};

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
`;

type Tone = 'primary' | 'glass' | 'white';
const compact = ({ $tone = 'glass' }: { $tone?: Tone }) => ({ $tone, $wide: false, $height: $tone === 'primary' ? 54 : 48, $size: $tone === 'primary' ? 18 : 16 });
const compactPadding = css<{ $tone?: Tone }>`
  padding: 0 ${({ $tone }) => ($tone === 'primary' ? 28 : 22)}px;
  ${({ $tone }) => $tone === 'primary' && 'box-shadow: none;'}
`;

/** glass unless told otherwise. */
export const Act = styled(Button).attrs<{ $tone?: Tone }>(compact)`${compactPadding}`;
export const ActLink = styled(ButtonLink).attrs<{ $tone?: Tone }>(compact)`${compactPadding}`;

export const Input = styled.input`
  ${field}
  height: 56px;
  padding: 0 22px;
  border-radius: 28px;
  font-size: ${rem(18)};
`;

export const Label = styled.label`
  display: block;
  font-weight: 700;

  > input, > textarea, > select { margin-top: 8px; }
`;

export const Tabs = styled(Choices).attrs({ role: 'group', $height: 48, $size: 17, $pad: '20px', $gap: 10 })``;

/** Says what just happened, on screen and out loud. */
export const Said = styled.p.attrs({ role: 'status' })<{ $bad?: boolean }>`
  min-height: 1.5em;
  color: ${({ $bad }) => ($bad ? color.careful : color.moneySoft)};
  font-weight: 600;

  a { text-decoration: underline; text-underline-offset: 4px; }
`;

export const Table = styled.table`
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  text-align: left;
  font-variant-numeric: tabular-nums;

  th, td {
    padding: 15px 14px 15px 0;
    border-top: 1.5px solid ${rule};
    font-weight: 400;
    vertical-align: middle;
  }
  thead th {
    padding-top: 0;
    border-top: 0;
    color: ${color.textDim};
    font-size: ${rem(15)};
    font-weight: 600;
  }
  tbody th { font-weight: 700; overflow-wrap: break-word; }
  tr > *:last-child { padding-right: 0; }
  .end { text-align: right; }
  .end:last-child { white-space: nowrap; }
  ${narrow} { th, td { padding-right: 8px; } }
`;

export const Bob = styled(Art)`
  max-width: 100%;
  object-fit: contain;
  animation: ${motion.bobSmall} 6s ease-in-out infinite;
`;

const BackLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  color: ${color.textSoft};
  font-weight: 600;

  &:hover { color: ${color.white}; }
`;

export const Back = ({ href, children }: { href: string; children: string }) => (
  <BackLink href={href}>
    <Icon name="back" />
    {children}
  </BackLink>
);

const Grid = styled.div<{ $first: number; $stack: boolean }>`
  display: grid;
  gap: 2px 18px;

  > * {
    display: grid;
    grid-template-columns: ${({ $first }) => $first}px minmax(0, 1fr);
    gap: 18px;
    align-items: center;
    text-align: left;
    line-height: 1.2;
    font-weight: 600;
  }
  ${narrow} { > * { ${({ $stack }) => ($stack ? 'grid-template-columns: minmax(0, 1fr); gap: 4px; padding: 8px 0;' : 'grid-template-columns: 104px minmax(0, 1fr);')} } }
`;

const Bar = styled.span`
  display: flex;
  align-items: center;
  gap: 12px;

  span {
    flex: none;
    min-width: 3px;
    border-radius: 0 6px 6px 0;
    transition: width 0.5s cubic-bezier(0.2, 0.9, 0.3, 1), background-color 0.2s;
  }
  b { font-weight: 700; }
  :root[data-contrast] & span { box-shadow: inset 0 0 0 1.5px #fff; }
`;

type BarRow = { name: string; value: number; label: string; lit?: boolean };
type BarsProps = { rows: BarRow[]; /** The widest bar, as a share of the space. */ widest?: number; /** Chosen row, for charts people can tap. */ chosen?: number; onChoose?: (i: number) => void; height?: number; rowHeight?: number; first?: number; size?: number; /** On phones, names go above the bars. */ stack?: boolean };

/** Bars that lie on their side, with the number at the end of each. */
export function Bars({ rows, widest = 78, chosen, onChoose, height = 32, rowHeight = 48, first = 150, size = 17, stack = false }: BarsProps) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  const style = { minHeight: rowHeight, fontSize: rem(size) };
  return (
    <Grid $first={first} $stack={stack}>
      {rows.map((r, i) => {
        const inside = (
          <>
            <span>{r.name}</span>
            <Bar>
              <span style={{ width: `calc(min(${widest}%, 100% - 4.4rem) * ${r.value / top})`, height, background: r.lit || chosen === i ? barChosen : bar }} />
              <b>{r.label}</b>
            </Bar>
          </>
        );
        return onChoose ? (
          <button key={r.name} type="button" aria-pressed={chosen === i} style={style} onClick={() => onChoose(i)}>
            {inside}
          </button>
        ) : (
          <div key={r.name} style={style}>
            {inside}
          </div>
        );
      })}
    </Grid>
  );
}

const Track = styled.button`
  flex: none;
  width: 76px;
  height: 46px;
  padding: 5px;
  border-radius: 23px;
  background: ${color.trackIcon};
  transition: background-color 0.2s;

  span { display: block; width: 36px; height: 36px; border-radius: 50%; background: ${color.white}; transition: transform 0.2s; }
  &[aria-checked='true'] { background: ${color.money}; }
  &[aria-checked='true'] span { transform: translateX(30px); }
  :root[data-contrast] & { box-shadow: inset 0 0 0 1.5px #fff; }
`;

export const BigSwitch = ({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) => (
  <Track type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}>
    <span />
  </Track>
);

const Advice = styled.div`
  display: flex;
  gap: 20px;
  align-items: flex-start;

  p {
    font-size: ${type(20, 1.9, 26)};
    font-weight: 300;
    line-height: 1.35;
  }
`;

/** What the robot makes of the numbers. */
export const Tip = ({ children }: { children: string }) => (
  <Advice>
    <Art name="smile" alt="" width={80} style={{ flex: 'none' }} />
    <p aria-live="polite">{children}</p>
  </Advice>
);

/** For pages with nothing to show yet. */
const Nothing = styled.div`
  display: grid;
  justify-items: start;
  gap: 14px;
  max-width: 560px;
  margin-top: 40px;
  font-size: ${rem(20)};
  line-height: 1.4;
`;

export const Empty = ({ text, href, label }: { text: string; href?: string; label?: string }) => (
  <Nothing>
    <Bob name="rocket" alt="" width={200} />
    <p>{text}</p>
    {href && label && (
      <ActLink href={href} $tone="primary">
        {label}
      </ActLink>
    )}
  </Nothing>
);

/** The first word light, the rest heavy, like every other heading. */
export const TwoTone = ({ text }: { text: string }) => {
  const [first = '', ...rest] = text.split(' ');
  return rest.length ? (
    <>
      {first} <b>{rest.join(' ')}</b>
    </>
  ) : (
    <b>{first}</b>
  );
};
