'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Frame } from '@/components/Frame';
import { RowButton, RowLink } from '@/components/Rows';
import { Switch } from '@/components/Switch';
import { Title } from '@/components/Title';
import { setLearn, useMember, type Member } from '@/features/account/useMember';
import { useSettings } from '@/features/news/useSettings';
import { useSecurity } from '@/features/security/useSecurity';
import { useSupport } from '@/features/support/useSupport';
import { accountName, usableAccounts } from '@/features/wallet/ledger';
import { useWallet } from '@/features/wallet/useWallet';
import { birthdayWords } from '@/lib/dates';
import { plural } from '@/lib/words';
import { color, fit, layer, rem } from '@/theme';
import { accountPaths } from './paths';
import { saveFile } from './saveFile';

const Views = styled.div`
  display: grid;
  flex: none;
  grid-template-columns: 1fr 1fr;
  margin: ${fit(8, 16)} 2px ${fit(10, 22)};
  padding: 4px;
  border-radius: 26px;
  background: ${layer.well};

  button { min-height: 44px; border-radius: 22px; font-size: ${rem(16)}; font-weight: 700; transition: background-color 0.2s; }
  [aria-pressed='true'] { background: ${color.white}; color: ${color.ink}; }
  :root[data-contrast] & { box-shadow: inset 0 0 0 1.5px #fff; }
`;

const Space = styled.div`
  flex: none;
  margin: 0 2px;
  perspective: 1100px;
`;

/** Both sides share one grid cell, so the card is as tall as its taller side. */
const Flip = styled.div`
  display: grid;
  transform-style: preserve-3d;
  transition: transform 0.7s cubic-bezier(0.3, 0.9, 0.3, 1);
`;

const Face = styled.div`
  position: relative;
  grid-area: 1 / 1;
  min-height: ${fit(196, 242)};
  padding: ${fit(16, 24)} 24px;
  border-radius: 30px;
  backface-visibility: hidden;

  h2 { max-width: 72%; overflow-wrap: anywhere; font-size: ${rem(30)}; font-weight: 800; font-style: italic; line-height: 1; }
  dl div { display: flex; justify-content: space-between; gap: 12px; margin-top: ${fit(8, 14)}; font-size: ${rem(17)}; }
  dd { font-weight: 700; text-align: right; overflow-wrap: anywhere; }
`;

const Mine = styled(Face)`
  background: ${color.shell};
  color: ${color.ink};

  dt { flex: none; color: #47594F; }
  img { position: absolute; right: 12px; top: -34px; }
`;

const Theirs = styled(Face)`
  background: ${color.raised};
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.37);
  transform: rotateY(180deg);

  dt { color: ${color.textDim}; }
  :root[data-contrast] & { background: #000; }
`;

const Note = styled.p`
  min-height: ${rem(45)};
  margin: ${fit(10, 20)} 2px ${fit(4, 18)};
  color: ${color.textSoft};
  font-size: ${rem(16)};
  line-height: 1.4;
`;

const Rows = styled.div`
  margin: auto -10px 0;

  > a, > button { min-height: ${fit(48, 60)}; }
  > a:last-child { color: ${color.wrongText}; }
  > button[role='switch'] { padding: 0 12px; font-size: ${rem(18)}; font-weight: 600; }
`;

const contactName = { phone: 'Phone', email: 'Email' } as const;

/** SAMPLE: a group like the ones brands see. Real groups are always big enough that nobody can be picked out. */
const group = {
  name: '1,204 people',
  facts: [
    ['Aged 25 to 34', '41%'],
    ['In the United States', '100%'],
    ['Like cars', '78%'],
    ['Remembered the ad', '3 in 4'],
  ],
} as const;

const contactOf = ({ contact }: Member): [string, string] => (contact ? [contactName[contact.kind], contact.value || 'Connected'] : ['Phone', '(555) 010-0142']);

export function InformationScreen() {
  const member = useMember();
  const { wallet } = useWallet();
  const security = useSecurity();
  const settings = useSettings();
  const support = useSupport();
  const [asBrand, setAsBrand] = useState(true);
  const [copied, setCopied] = useState(false);

  const account = usableAccounts(wallet)[0];
  const mine: [string, string][] = [
    contactOf(member),
    ['Birthday', member.birthday ? birthdayWords(member.birthday) : 'Not given'],
    account ? [account.kind === 'card' ? 'Card' : 'Bank', accountName(account).replace(/^\w+ e/, 'E')] : ['Bank', 'Not added yet'],
    ['ID', member.idChecked ? 'Checked' : 'Not checked yet'],
  ];

  const copy = () => {
    saveFile('adquests-my-information.json', { savedAt: new Date().toISOString(), profile: member, wallet, security, notifications: settings, messages: support });
    setCopied(true);
  };

  return (
    <Frame back={accountPaths.profile} backLabel="Back to profile" bottom={26}>
      <Title $size={34} style={{ margin: `${fit(0, 6)} 2px 0` }}>
        What brands <b>see</b>
      </Title>
      <Views role="group" aria-label="Whose view">
        {([['A brand sees', true], ['You see', false]] as const).map(([name, brand]) => (
          <button key={name} type="button" aria-pressed={asBrand === brand} onClick={() => setAsBrand(brand)}>
            {name}
          </button>
        ))}
      </Views>
      <Space>
        <Flip style={{ transform: `rotateY(${asBrand ? 180 : 0}deg)` }}>
          <Mine aria-hidden={asBrand}>
            <h2>{member.name}</h2>
            <dl>
              {mine.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <Art name="smile" alt="" width={104} loading="eager" />
          </Mine>
          <Theirs aria-hidden={!asBrand}>
            <h2>{group.name}</h2>
            <dl>
              {group.facts.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Theirs>
        </Flip>
      </Space>
      <Note aria-live="polite">{asBrand ? 'You’re in there somewhere, but never by name. No phone, bank or ID either.' : 'Only you and our support team can see this.'}</Note>
      <Rows>
        <Switch on={member.learn} onChange={setLearn}>
          Learn from what I watch
        </Switch>
        <RowButton type="button" onClick={copy}>
          Get a copy of everything
          <span role="status" style={{ color: color.moneySoft }}>
            {copied && 'In your downloads'}
          </span>
        </RowButton>
        <RowLink href={accountPaths.interests} name="Edit my interests" note={plural(member.interests.length, 'interest')} arrow={false} />
        <RowLink href={accountPaths.close} name="Close my account" arrow={false} />
      </Rows>
    </Frame>
  );
}
