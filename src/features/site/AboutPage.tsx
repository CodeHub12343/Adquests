'use client';

import styled from 'styled-components';
import { Robot } from '@/features/robot/Robot';
import { brand } from '@/lib/brand';
import { color, rem } from '@/theme';
import { Heading, Headline, PlanetBehind, Section, Statement, Two } from './parts';
import { SitePage } from './SitePage';
import { narrow, type, wide } from './size';

const Portrait = styled.div`
  position: relative;
  display: flex;
  align-items: end;
  justify-content: center;
  width: min(560px, 100%);
  margin: 0 auto;
  padding-bottom: 2%;
  aspect-ratio: 1;
`;

const Story = styled.div`
  p { font-size: ${type(30, 4.7, 72)}; font-weight: 200; line-height: 1.12; letter-spacing: -0.035em; text-wrap: pretty; }
  p + p { margin-top: 0.9em; }
  b { font-weight: 800; font-style: italic; }
`;

const Team = styled.ul`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${wide(18, 2.4, 36)};

  ${narrow} { grid-template-columns: minmax(0, 1fr); }

  p { margin-top: 18px; font-size: ${rem(24)}; font-weight: 700; }
  p + p { margin-top: 0; color: ${color.textSoft}; font-size: inherit; font-weight: 400; }
`;

const Photo = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 4 / 5;
  border-radius: 44px;
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.25);
  color: ${color.textSoft};
`;

/** NEEDED: names, roles and photos of the people behind it. */
const team = [color.raised, color.brick, color.slate];

export function AboutPage() {
  return (
    <SitePage
      invite={{ first: 'Come and', second: 'see for yourself', label: 'Create my account', href: '/join' }}
    >
      <Section $top={wide(20, 3, 40)}>
        <Two>
          <Headline>
            Ads take
            <br />
            your time.
            <br />
            <b>
              We pay
              <br />
              for it
            </b>
          </Headline>
          <Portrait>
            <PlanetBehind height="100%" preload />
            <Robot mood="wave" greets width={420} style={{ width: '74%' }} preload />
          </Portrait>
        </Two>
      </Section>

      <Section $top={wide(100, 11, 170)}>
        <Story>
          <p>
            Every day you’re shown ads you didn’t ask for. Someone gets paid for that, and <b>it isn’t you.</b>
          </p>
          <p>
            Brands have the opposite problem. They pay for ads and never find out if <b>anyone was listening.</b>
          </p>
          <p>
            So we put the two together. You watch, you say what you think, and <b>you get your share.</b>
          </p>
        </Story>
      </Section>

      <Section $top={wide(110, 12, 190)}>
        <Two $top>
          <Heading>
            Who’s <b>behind it</b>
          </Heading>
          <Statement>{brand} is made by Creative Design Networks. We run the app, look after the money and check every ad before it goes out.</Statement>
        </Two>
      </Section>

      <Section $top={wide(40, 5, 76)}>
        <Team>
          {team.map((fill) => (
            <li key={fill}>
              <Photo role="img" aria-label="Photo of a team member goes here" style={{ background: fill }}>
                Photo
              </Photo>
              <p>[NAME]</p>
              <p>[ROLE]</p>
            </li>
          ))}
        </Team>
      </Section>
    </SitePage>
  );
}
