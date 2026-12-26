'use client';

import styled from 'styled-components';
import { ButtonLink } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Pills } from '@/components/Pills';
import { Title } from '@/components/Title';
import { setLanguages, setRegion, useMember } from '@/features/account/useMember';
import { useAds } from '@/features/ads/useAds';
import { languages, places } from '@/features/business/types';
import { plural } from '@/lib/words';
import { color, fit, rem } from '@/theme';
import { accountPaths } from './paths';

const Part = styled.section`
  margin-top: ${fit(22, 34)};

  h2 { margin-bottom: 12px; font-size: ${rem(20)}; font-weight: 700; }
  p { margin-top: 12px; color: ${color.textSoft}; font-size: ${rem(16)}; line-height: 1.4; }
`;

const Open = styled.p`
  margin: auto 0 14px;
  padding-top: 24px;
  font-size: ${rem(18)};
  font-weight: 700;
  text-align: center;
`;

/** The two things a business can ask for that we'd otherwise have to guess. We never guess. */
export function AboutScreen() {
  const { region, languages: speaks, country } = useMember();
  const count = useAds().length;
  const say = (language: (typeof languages)[number]) => {
    const next = speaks.includes(language) ? speaks.filter((l) => l !== language) : [...speaks, language];
    // With none left there'd be nothing to show.
    if (next.length) setLanguages(next);
  };
  return (
    <Frame back={accountPaths.profile} backLabel="Back to profile">
      <Title $size={36} style={{ marginTop: 14 }}>
        Which ads <b>fit you</b>
      </Title>
      {country === 'United States' && (
        <Part>
          <h2 id="where">Where do you live?</h2>
          <Pills role="group" aria-labelledby="where">
            {places.map((p) => (
              <button key={p} type="button" aria-pressed={p === region} onClick={() => setRegion(p === region ? null : p)}>
                {p}
              </button>
            ))}
          </Pills>
          <p>Some shops only sell in one part of the country. Leave it empty and I’ll skip those ads.</p>
        </Part>
      )}
      <Part>
        <h2 id="speak">Which languages are you happy to watch in?</h2>
        <Pills role="group" aria-labelledby="speak">
          {languages.map((l) => (
            <button key={l} type="button" aria-pressed={speaks.includes(l)} onClick={() => say(l)}>
              {l}
            </button>
          ))}
        </Pills>
      </Part>
      <Part>
        <p>Businesses see totals, like how many people in the South watched. They never see that it’s you.</p>
      </Part>
      <Open aria-live="polite">{plural(count, 'ad')} open for you</Open>
      <ButtonLink href={accountPaths.interests} $tone="glass">
        Change what I like
      </ButtonLink>
    </Frame>
  );
}
