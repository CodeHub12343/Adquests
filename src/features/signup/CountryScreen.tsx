'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import styled, { css } from 'styled-components';
import { Art } from '@/components/Art';
import { BottomPanel } from '@/components/BottomPanel';
import { Button } from '@/components/Button';
import { Title } from '@/components/Title';
import { Pills } from '@/components/Pills';
import { places } from '@/features/business/types';
import { api } from '@/lib/api';
import { useSignUpRules } from './SignUpRules';
import { countryList, inCountry } from '@/data/countries';
import { color, fit, layer, motion, rem } from '@/theme';
import { SignUpStep } from './SignUpStep';
import { editDraft, useDraft } from './useDraft';

const Heading = styled(Title)`
  position: relative;
  margin: ${fit(2, 22)} 2px 0;
`;

const Dock = styled.div`
  position: relative;
  margin-top: auto;
`;

/** Placed from the top edge of the panel, so the pin always stands on the planet above it. */
const World = styled.div`
  position: absolute;
  left: 50%;
  bottom: 100%;
  z-index: -1;
  width: 390px;
  height: 388px;
  margin-left: -195px;
  pointer-events: none;

  /* Keeps the pin clear of the title on short phones. */
  @media (max-height: 740px) { transform: scale(0.7); transform-origin: 60% 100%; }
`;

const Globe = styled(Art)`
  position: absolute;
  left: 92px;
  top: 110px;
  max-width: none;
  transition: transform 1.1s cubic-bezier(0.3, 0.8, 0.2, 1);
`;

const Pool = styled.div<{ $open: boolean }>`
  position: absolute;
  left: 262px;
  top: 330px;
  width: 56px;
  height: 18px;
  border-radius: 28px;
  background: ${({ $open }) => ($open ? color.money : 'rgba(255, 255, 255, 0.31)')};
  transition: background-color 0.3s;
`;

const Pin = styled(Art)<{ $open: boolean; $drops: boolean }>`
  position: absolute;
  left: 252px;
  top: 218px;
  filter: ${({ $open }) => ($open ? 'none' : 'saturate(0.15) brightness(1.25)')};
  ${({ $drops }) =>
    $drops &&
    css`
      animation: ${motion.dropIn} 0.8s ease-in;
    `}
`;

const Panel = styled(BottomPanel)`
  height: ${fit(376, 456)};
  padding-top: 20px;
`;

const Search = styled.input`
  flex: none;
  width: 100%;
  height: 50px;
  padding: 0 20px;
  border: 0;
  border-radius: 25px;
  background: ${layer.well};
  font-size: ${rem(17)};

  &::placeholder { color: ${color.textMuted}; opacity: 1; }
`;

const List = styled.div`
  flex: 1;
  min-height: 0;
  margin: 10px -10px 8px;
  padding: 0 0 30px;
  overflow-y: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar { display: none; }
`;

const Row = styled.label<{ $on: boolean; $open: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 0 16px 0 20px;
  border-radius: 24px;
  background: ${({ $on }) => ($on ? layer.chosen : 'transparent')};
  font-size: ${rem(18)};
  font-weight: ${({ $on }) => ($on ? 700 : 500)};
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover { background: ${({ $on }) => ($on ? layer.chosen : 'rgba(255, 255, 255, 0.14)')}; }
  &:has(:focus-visible) { outline: 2px solid ${color.money}; outline-offset: -2px; }

  input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
  span { color: ${({ $open }) => ($open ? color.white : color.textFaint)}; font-size: ${rem(15)}; font-weight: 600; }
`;

const Nothing = styled.p`
  margin: 14px 20px;
  color: ${color.textSoft};
  font-size: ${rem(17)};
  line-height: 1.4;
`;

const Line = styled.p`
  flex: none;
  margin-bottom: ${fit(8, 12)};
  color: ${color.textSoft};
  font-size: ${rem(16)};
  line-height: 1.35;
  text-align: center;
`;


const Where = styled(Pills)`
  flex: none;
  display: grid;
  grid-template-columns: repeat(4, auto);
  gap: 6px;
  margin-bottom: ${fit(8, 12)};

  button { min-height: 44px; padding: 0 6px; }
`;

export function CountryScreen() {
  const router = useRouter();
  const draft = useDraft();
  const chosen = draft.country;
  const [search, setSearch] = useState('');
  const [picks, setPicks] = useState(0);
  const [turn, setTurn] = useState(0);
  const [told, setTold] = useState(false);
  const [trouble, setTrouble] = useState('');

  const country = countryList.find((c) => c.name === chosen) ?? countryList[0]!;
  const { countries } = useSignUpRules();
  const isOpen = (name: string) => countries.includes(name);
  const open = isOpen(country.name);
  const found = countryList.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()));

  const pick = (name: string) => {
    editDraft({ country: name, ...(name !== 'United States' && { region: null }) });
    setPicks(picks + 1);
    setTurn(turn - 34 - (countryList.findIndex((c) => c.name === name) % 4) * 14);
    setTold(false);
    setTrouble('');
  };

  const wait = async () => {
    const saved = await api('POST', '/api/users/waiting', { country: country.name });
    setTold(saved.ok);
    setTrouble(saved.ok ? '' : saved.message);
  };

  const line = trouble ? trouble : open ? `Ads are running in ${inCountry(country)}.` : told ? 'Done. I’ll message you when we open there.' : `We’re not open in ${inCountry(country)} yet.`;

  return (
    <SignUpStep step="/register/country" bottom={0}>
      <Heading>
        Where on
        <br />
        Earth <b>are you?</b>
      </Heading>
      <Dock>
        <World>
          <Globe name="planetBig" alt="" width={444} preload style={{ transform: `rotate(${turn}deg)` }} />
          <Pool $open={open} />
          <Pin key={picks} name="pin" alt="" width={76} preload $open={open} $drops={picks > 0} />
        </World>
        <Panel>
          <Search type="search" aria-label="Find your country" placeholder="Find your country" value={search} onChange={(e) => setSearch(e.target.value)} />
          <List role="radiogroup" aria-label="Country">
            {found.map((c) => (
              <Row key={c.name} $on={c === country} $open={isOpen(c.name)}>
                <input type="radio" name="country" checked={c === country} onChange={() => pick(c.name)} />
                {c.name}
                <span>{isOpen(c.name) ? 'Open' : 'Not yet'}</span>
              </Row>
            ))}
            {found.length === 0 && <Nothing>No country with that name. Check the spelling.</Nothing>}
          </List>
          {open && country.name === 'United States' && !trouble ? (
            <Where $size={15} role="group" aria-label="Which part? You can skip this.">
              {places.map((p) => (
                <button key={p} type="button" aria-pressed={draft.region === p} onClick={() => editDraft({ region: draft.region === p ? null : p })}>
                  {p}
                </button>
              ))}
            </Where>
          ) : (
            <Line aria-live="polite">{line}</Line>
          )}
          <Button $tone={open ? 'primary' : told ? 'waiting' : 'white'} onClick={() => (open ? router.push('/register/interests') : void wait())}>
            {open ? 'Carry on' : told ? 'You’re on the list' : 'Tell me when you open'}
          </Button>
        </Panel>
      </Dock>
    </SignUpStep>
  );
}
