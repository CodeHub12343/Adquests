'use client';

import styled from 'styled-components';
import { useTerms } from '@/features/pricing/TermsProvider';
import { useDraft } from '@/features/signup/useDraft';
import { shortMoney } from '@/lib/money';
import { color, layer } from '@/theme';
import { Actions, BigLink, Floating, Heading, Headline, Lead, line, Section, Two } from './parts';
import { rulesWith } from './rules';
import { SitePage } from './SitePage';
import { type, wide } from './size';

const Top = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
`;

const Rule = styled(Two)`
  padding-top: 40px;
  border-top: 1.5px solid ${line};

  li { padding-bottom: 20px; font-size: ${type(20, 1.9, 27)}; line-height: 1.38; }
`;

const Full = styled.details`
  margin-top: 14px;

  summary {
    display: inline-flex;
    align-items: center;
    min-height: 58px;
    padding: 0 30px;
    border-radius: 29px;
    background: ${layer.fill};
    box-shadow: inset 0 0 0 1.5px ${layer.line};
    font-weight: 600;
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker { display: none; }
  p { margin-top: 20px; padding: 26px 28px; border-radius: 28px; background: ${color.card}; font-weight: 600; }
`;

/** Someone halfway through signing up came here to read, so they get a way straight back. */
const Return = styled(BigLink)`
  position: sticky;
  bottom: calc(16px + env(safe-area-inset-bottom));
  z-index: 4;
  display: flex;
  width: fit-content;
  margin: 40px auto 0;
`;

export function RulesPage() {
  const joining = useDraft().joined;
  const rules = rulesWith(shortMoney(useTerms().first));
  return (
    <SitePage
      invite={{ first: 'Happy with that?', second: 'Let’s get you started', label: 'Create my account', href: '/join' }}
    >
      <Section $top={wide(26, 4, 60)}>
        <Top>
          <Headline>
            The rules,
            <br />
            <b>in plain words</b>
          </Headline>
          <Floating name="shield" width={300} size={wide(150, 21, 300)} preload />
        </Top>
        <Lead style={{ marginTop: 26, maxWidth: 620 }}>These are the short versions. The full legal text sits underneath each one, and that’s the version that counts.</Lead>
        <Actions as="nav" aria-label="On this page" style={{ marginTop: 34, gap: 12 }}>
          {rules.map(({ id, name }) => (
            <BigLink key={id} href={`#${id}`} $tone="glass">
              {name}
            </BigLink>
          ))}
        </Actions>
      </Section>

      {rules.map(({ id, name, points, full }) => (
        <Section key={id} id={id} $top={wide(90, 10, 150)}>
          <Rule $top>
            <Heading>
              <b>{name}</b>
            </Heading>
            <div>
              <ul>
                {points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <Full>
                <summary>Read all of it</summary>
                <p>{full}</p>
              </Full>
            </div>
          </Rule>
        </Section>
      ))}
      {joining && <Return href="/register/agree">Back to sign-up</Return>}
    </SitePage>
  );
}
