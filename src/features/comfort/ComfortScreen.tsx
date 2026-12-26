'use client';

import { useRouter } from 'next/navigation';
import styled, { css } from 'styled-components';
import { Art } from '@/components/Art';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Icon } from '@/components/Icon';
import { Switch } from '@/components/Switch';
import { Title } from '@/components/Title';
import { accountPaths } from '@/features/profile/paths';
import { Glass, Lines, night, Road, Tilt } from '@/features/session/AdPlayer';
import { SignUpStep } from '@/features/signup/SignUpStep';
import { color, fit, layer, motion, rem } from '@/theme';
import { languages, setComfort, useComfort, type Comfort, type Language } from './useComfort';
import { useReadAloud } from './useReadAloud';

const Preview = styled(Tilt)`
  height: ${fit(130, 206)};
  margin: ${fit(10, 18)} 0 ${fit(14, 36)};
`;

const Car = styled(Art)`
  position: absolute;
  left: 50%;
  top: 10%;
  margin-left: -30.5%;
  animation: ${motion.drift} 4s ease-in-out infinite;
`;

const Caption = styled.p`
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 12px;
  text-align: center;

  span {
    display: inline-block;
    padding: 5px 12px;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.78);
    font-size: ${rem(16)};
    font-weight: 600;
    line-height: 1.25;
  }
  :root[data-contrast] & span { background: #000; }
`;

const Sound = styled.div`
  position: absolute;
  right: 16px;
  top: 14px;
  display: flex;
  align-items: center;
  gap: 4px;
  height: 26px;

  span {
    width: 4px;
    height: 24px;
    border-radius: 2px;
    background: ${color.money};
    ${css`
      animation: ${motion.soundBar} 0.8s ease-in-out infinite;
    `}
  }
`;

const Settings = styled.div`
  margin: 0 2px ${fit(10, 14)};
  font-size: ${rem(17)};
  font-weight: 500;
`;

const LanguageRow = styled.label`
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: ${fit(46, 56)};
`;

const Choose = styled.span`
  position: relative;

  select {
    height: 44px;
    padding: 0 38px 0 18px;
    border: 0;
    border-radius: 22px;
    background: ${layer.fill};
    box-shadow: inset 0 0 0 1.5px ${layer.line};
    font-size: ${rem(16)};
    font-weight: 600;
    appearance: none;
  }
  option { color: ${color.ink}; }

  svg {
    position: absolute;
    right: 13px;
    top: 13px;
    transform: rotate(-90deg);
    pointer-events: none;
  }
`;

const Go = styled(Button)`
  flex: none;
  margin-top: auto;
`;

const captions: Record<Language, string> = {
  en: 'Up to 300 miles on one charge',
  es: 'Hasta 300 millas con una sola carga',
  fr: 'Jusqu’à 300 miles en une seule charge',
  pt: 'Até 300 milhas com uma única carga',
};

const switches: [keyof Omit<Comfort, 'language' | 'answersAloud'>, string][] = [
  ['captions', 'Captions on every ad'],
  ['bigText', 'Bigger text'],
  ['contrast', 'Stronger contrast'],
  ['calm', 'Less movement'],
  ['readAloud', 'Read things out to me'],
];

/** Every switch here changes the real app straight away, so the whole screen is the preview. Used in sign-up and in settings. */
export function ComfortScreen({ settings = false }: { settings?: boolean }) {
  const router = useRouter();
  const comfort = useComfort();
  useReadAloud(comfort.readAloud ? 'I’ll read things out like this.' : '');

  const content = (
    <>
      <Title $size={34} style={{ margin: `${fit(2, 14)} 2px 0` }}>
        Set it up <b>your way</b>
      </Title>
      <Preview>
        <Glass $background={night.sky} role="img" aria-label="A preview ad that changes with your settings">
          <Road>
            <Lines $playing />
          </Road>
          <Car name="car" alt="" width={210} preload style={{ width: '61%', height: 'auto' }} />
          {comfort.readAloud && (
            <Sound>
              {[0, 0.3, 0.55, 0.15, 0.4].map((delay) => (
                <span key={delay} style={{ animationDelay: `-${delay}s` }} />
              ))}
            </Sound>
          )}
          {comfort.captions && (
            <Caption lang={comfort.language}>
              <span>{captions[comfort.language]}</span>
            </Caption>
          )}
        </Glass>
      </Preview>
      <Settings>
        <LanguageRow>
          Language
          <Choose>
            <select value={comfort.language} onChange={(e) => setComfort({ language: e.target.value as Language })}>
              {Object.entries(languages).map(([code, name]) => (
                <option key={code} value={code} lang={code}>
                  {name}
                </option>
              ))}
            </select>
            <Icon name="back" />
          </Choose>
        </LanguageRow>
        {switches.map(([key, label]) => (
          <Switch key={key} on={comfort[key]} onChange={(on) => setComfort({ [key]: on })}>
            {label}
          </Switch>
        ))}
      </Settings>
      <Go onClick={() => router.push(settings ? accountPaths.profile : '/register/pay')}>{settings ? 'Done' : 'Looks good'}</Go>
    </>
  );

  return settings ? (
    <Frame back={accountPaths.profile} backLabel="Back to profile">
      {content}
    </Frame>
  ) : (
    <SignUpStep step="/register/comfort">
      {content}
    </SignUpStep>
  );
}
