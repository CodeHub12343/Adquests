'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import styled from 'styled-components';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Title } from '@/components/Title';
import { accountPaths } from '@/features/profile/paths';
import { color, fit, layer, rem } from '@/theme';
import { QuietRing } from './QuietRing';
import { channels, toggle, topics } from './settings';
import { saveSettings, useSettings } from './useSettings';

const Grid = styled.div`
  margin: ${fit(2, 10)} -8px 0 2px;
`;

const Row = styled.div`
  display: grid;
  grid-template-columns: 1fr repeat(3, 56px);
  align-items: center;
  min-height: ${fit(46, 50)};
  font-size: ${rem(18)};
  font-weight: 600;
`;

const Names = styled(Row)`
  min-height: 30px;
  color: ${color.textDim};
  font-size: ${rem(14)};
  font-weight: 400;
  text-align: center;
`;

const Tick = styled.button<{ $locked: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: ${fit(46, 50)};
  border-radius: 20px;

  span {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border: 2px solid ${color.edge};
    border-radius: 50%;
    background: ${layer.well};
    transform: scale(0.86);
    transition: background-color 0.2s, transform 0.2s cubic-bezier(0.3, 1.6, 0.5, 1);
  }
  svg { opacity: 0; }

  &[aria-checked='true'] span { border: 0; background: ${({ $locked }) => ($locked ? color.sky : color.money)}; transform: none; }
  &[aria-checked='true'] svg { opacity: 1; }
`;

const Note = styled.p`
  min-height: ${rem(42)};
  margin: ${fit(2, 10)} 2px ${fit(6, 18)};
  color: ${color.textDim};
  font-size: ${rem(15)};
  line-height: 1.4;
`;

export function ChoicesScreen() {
  const router = useRouter();
  const back = useSearchParams().get('from') === 'news' ? accountPaths.news : accountPaths.profile;
  /** Changes wait here until they're saved. */
  const [settings, setSettings] = useState(useSettings());
  const [triedSecurity, setTriedSecurity] = useState(false);

  return (
    <Frame back={back} bottom={30}>
      <Title $size={34} style={{ margin: `${fit(0, 6)} 2px 0` }}>
        Tell me <b>about</b>
      </Title>
      <Grid>
        <Names aria-hidden="true">
          <span />
          {channels.map((c) => (
            <span key={c.id}>{c.name}</span>
          ))}
        </Names>
        {topics.map((t) => (
          <Row key={t.id}>
            {t.name}
            {channels.map((c) => (
              <Tick
                key={c.id}
                type="button"
                role="switch"
                aria-checked={settings.hear[t.id].includes(c.id)}
                aria-disabled={t.id === 'security' || undefined}
                aria-label={`${t.name} by ${c.name.toLowerCase()}`}
                $locked={t.id === 'security'}
                onClick={() => {
                  setTriedSecurity(t.id === 'security');
                  setSettings(toggle(settings, t.id, c.id));
                }}
              >
                <span>
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke={color.ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4.5 9.5 L8 13 L13.5 5.5" />
                  </svg>
                </span>
              </Tick>
            ))}
          </Row>
        ))}
      </Grid>
      <Note aria-live="polite">{triedSecurity ? 'Security stays on everywhere, so nobody can get in quietly.' : 'Security messages always get through, even in quiet hours.'}</Note>
      <QuietRing quiet={settings.quiet} onChange={(quiet) => setSettings({ ...settings, quiet })} />
      <Button
        style={{ flex: 'none', marginTop: 'auto' }}
        onClick={() => {
          saveSettings(settings);
          router.push(back);
        }}
      >
        Save
      </Button>
    </Frame>
  );
}
