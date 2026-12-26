'use client';

import Link from 'next/link';
import { useState } from 'react';
import styled from 'styled-components';
import { Column, Screen } from '@/components/Screen';
import { Title } from '@/components/Title';
import type { Profile } from '@/features/account/profile';
import { showSample } from '@/features/account/useMember';
import { builderPage } from '@/features/portal/links';
import { clearDraft } from '@/features/signup/useDraft';
import { api } from '@/lib/api';
import { color, layer, rem } from '@/theme';

const Text = styled.p`
  margin: 10px 2px 22px;
  color: ${color.textSoft};
  font-size: ${rem(17)};
  line-height: 1.4;

  &:empty { display: none; }
`;

const Row = styled.button`
  display: block;
  width: 100%;
  margin-bottom: 10px;
  padding: 16px 20px;
  border-radius: 24px;
  background: ${layer.fill};
  color: ${color.textDim};
  font-size: ${rem(15)};
  line-height: 1.35;
  text-align: left;

  &:hover { background: ${layer.chosen}; }
  b { display: block; margin-bottom: 2px; color: ${color.white}; font-size: ${rem(19)}; }
`;

type Name = 'person' | 'strido' | 'new-business' | 'ella' | 'helen';
type Answer = { profile: Profile | null; draft: string | null };

/** Signs in as someone made up, with their wallet or campaigns on the server, then says which page to open. */
type Sample = { name: string; text: string; as?: Name; wallet?: 'ready' | 'gold'; draft?: boolean; fresh?: boolean; open: (a: Answer) => string };

const people: Sample[] = [
  { name: 'Someone new', text: 'Starts at sign-up with $0.00.', open: () => '/register' },
  {
    name: 'Nearly at $100',
    text: 'Ella, with $64.50 and $35.50 to go.',
    as: 'person',
    open: (a) => {
      showSample(a.profile!);
      return '/app/wallet';
    },
  },
  {
    name: 'Past $100',
    text: 'Ella, with $112.50 and a first withdrawal open.',
    as: 'person',
    wallet: 'ready',
    open: (a) => {
      showSample(a.profile!);
      return '/app/wallet';
    },
  },
  {
    name: 'One point from Gold',
    text: 'Ella, at 79 points. Finish any ad to reach Gold.',
    as: 'person',
    wallet: 'gold',
    open: (a) => {
      showSample(a.profile!);
      return '/app/dashboard';
    },
  },
  { name: 'A business', text: 'Strido, a shoe company with eleven campaigns.', as: 'strido', open: () => '/business/dashboard' },
  {
    name: 'A campaign to send',
    text: 'All seven steps filled in for you. Look it over and send it.',
    as: 'strido',
    draft: true,
    open: (a) => builderPage(a.draft!),
  },
  {
    name: 'A new business',
    text: 'Starts at the business check, with nothing set up.',
    as: 'new-business',
    open: () => '/business/start',
  },
  { name: 'The admin center', text: 'Ella runs the day. Starts a fresh morning with everything still to do.', as: 'ella', fresh: true, open: () => '/admin' },
  { name: 'The admin center, as the owner', text: 'Helen. Keeps what Ella did, so you can say yes to changes.', as: 'helen', open: () => '/admin' },
];

/** SAMPLE: jumps to different people, for showing the app to others. It only works in a test copy. */
export function SamplesScreen() {
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async (p: Sample) => {
    if (busy) return;
    if (!p.as) {
      // Someone new shouldn't start out signed in as the last person.
      await api('POST', '/api/auth/sign-out');
      clearDraft();
      return window.location.assign(p.open({ profile: null, draft: null }));
    }
    setBusy(true);
    const done = await api<Answer>('POST', '/api/samples', { as: p.as, fresh: p.fresh === true, wallet: p.wallet, draft: p.draft });
    if (done.ok) return window.location.assign(p.open(done.data));
    setBusy(false);
    setProblem(done.message);
  };

  return (
    <Screen>
      <Column>
        <Title $size={38}>
          Try it <b>as…</b>
        </Title>
        <Text>For showing the app. Picking one signs you in as them and puts them back the way they were.</Text>
        <Text role="alert">{problem}</Text>
        {people.map((p) => (
          <Row key={p.name} type="button" onClick={() => void go(p)}>
            <b>{p.name}</b>
            {p.text}
          </Row>
        ))}
        <Row as={Link} href="/practice">
          <b>The payment company</b>
          Choose what banks do: money that fails, comes back or gets questioned.
        </Row>
        <Text>To see money come back, take money out to a new bank account with a number ending in 0000.</Text>
      </Column>
    </Screen>
  );
}
