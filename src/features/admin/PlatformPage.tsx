'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { countryList } from '@/data/countries';
import { Act, BigSwitch, Input, Label, Main, Panel, rule, Soft, Subtitle, Tabs, Title, Wrap } from '@/features/portal/parts';
import { narrow } from '@/features/site/size';
import { capital } from '@/lib/words';
import { color, rem } from '@/theme';
import { addStaff, flipSwitch, removeStaff, setRole } from './commands';
import { switches } from './jobs';
import { bad, Dim, Face, look, SecondYes, Select, Status, Stepper, useDraft } from './parts';
import { roles } from './staff';
import type { Role, SwitchId } from './types';
import { useDo } from './useAdmin';

const Switch = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px;
  align-items: center;
  min-height: 92px;
  border-top: 1.5px solid ${rule};

  strong { font-size: ${rem(20)}; }
`;

const Member = styled.div`
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) auto;
  gap: 16px;
  align-items: center;
  min-height: 84px;
  padding: 10px 0;
  border-top: 1.5px solid ${rule};

  strong { font-size: ${rem(20)}; }
  ${narrow} { grid-template-columns: 50px minmax(0, 1fr); > *:last-child { grid-column: 1 / -1; } }
`;

/** The menu gives way to "Take out", so both stay on one line down to the smallest phones. */
const Job = styled.div`
  display: flex;
  gap: 10px;
  align-items: center;

  select { flex: 1 1 0; width: 240px; min-width: 0; }
  button { flex: none; }
`;

const Newcomer = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
  gap: 16px;
  margin-top: 18px;
`;

/** A pilot is 100 to 500 people. */
const rooms = [100, 250, 500, null] as const;

const noOne = { name: '', email: '', phone: '' };
const newcomerFields = [
  { id: 'name', label: 'First name', type: 'text', most: 40 },
  { id: 'email', label: 'Work email', type: 'email', most: 120 },
  { id: 'phone', label: 'Mobile number', type: 'tel', most: 40 },
] as const;

export function PlatformPage() {
  const d = useDraft('platform');
  const { a, me, draft } = d;
  const doing = useDo();
  const staffing = useDo();
  const [asking, setAsking] = useState<SwitchId | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [tooLow, setTooLow] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [newcomer, setNewcomer] = useState(noOne);
  const ask = switches.find((s) => s.id === asking);

  return (
    <>
      <Title>
        The <b>big switches</b>
      </Title>
      <Main style={{ marginTop: 36 }}>
        <section>
          <Subtitle style={{ marginBottom: 14 }}>
            If something goes <b>wrong</b>
          </Subtitle>
          {switches.map((s) => {
            const off = !!a.off[s.id];
            return (
              <Switch key={s.id}>
                <span>
                  <strong>{s.name}</strong>
                  <span style={{ display: 'block', color: off ? bad : color.textSoft }}>{off ? s.off : s.on}</span>
                </span>
                <BigSwitch
                  on={!off}
                  label={s.name}
                  onChange={(on) => {
                    doing.hush();
                    if (!on) return setAsking(s.id);
                    setAsking(null);
                    doing.run(flipSwitch(s.id, true), `${s.name}: on again.`);
                  }}
                />
              </Switch>
            );
          })}
          {ask && (
            <Panel role="alert" $fill={color.brick} style={{ marginTop: 20 }}>
              <b style={{ fontSize: rem(20) }}>Stop this for everyone? {ask.name}</b>
              <p style={{ margin: '6px 0 16px' }}>{ask.off}</p>
              <Wrap>
                <Act
                  $tone="white"
                  onClick={() => {
                    doing.run(flipSwitch(ask.id, false), `${ask.name}: stopped.`);
                    setAsking(null);
                  }}
                >
                  Yes, stop it
                </Act>
                <Act onClick={() => setAsking(null)}>Leave it on</Act>
              </Wrap>
            </Panel>
          )}
          <Status said={doing.said} />
        </section>
        <section>
          <Subtitle>
            Where we’re <b>open</b>
          </Subtitle>
          <Tabs aria-label="Countries" style={{ marginTop: 18 }}>
            {countryList.map(({ name }) => (
              <button
                key={name}
                type="button"
                aria-pressed={draft.countries.includes(name)}
                onClick={() => {
                  const on = draft.countries.includes(name);
                  setAdded(on ? null : name);
                  // Kept in the list's own order, so ticking and unticking leaves no change behind.
                  d.change({ countries: countryList.map((c) => c.name).filter((c) => (c === name ? !on : draft.countries.includes(c))) });
                }}
              >
                {name}
              </button>
            ))}
          </Tabs>
          <p role="status" style={{ minHeight: '3em', marginTop: 14 }}>
            {!draft.countries.length ? 'You’d be closed everywhere.' : added && !d.live.countries.includes(added) ? `${added} needs a yes from your lawyer and a way to pay people there.` : 'One country’s enough to start. Add the next when payouts there are ready.'}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 18 }}>
            <b style={{ fontSize: rem(20) }}>Youngest age</b>
            <Stepper
              name="Youngest age"
              value={String(draft.age)}
              onLess={() => {
                setTooLow(draft.age === 18);
                d.change({ age: Math.max(18, draft.age - 1) });
              }}
              onMore={() => {
                setTooLow(false);
                d.change({ age: Math.min(25, draft.age + 1) });
              }}
            />
          </div>
          <p role="status" style={{ minHeight: '1.5em', marginTop: 6, color: look }}>
            {tooLow ? 'It can’t go below 18.' : ''}
          </p>
          <b style={{ display: 'block', marginTop: 10, fontSize: rem(20) }}>How many can join</b>
          <Tabs aria-label="How many can join" style={{ marginTop: 12 }}>
            {rooms.map((n) => (
              <button key={n} type="button" aria-pressed={draft.room === n} onClick={() => d.change({ room: n })}>
                {n ?? 'No limit'}
              </button>
            ))}
          </Tabs>
          <p style={{ marginTop: 10 }}>{draft.room === null ? 'Anyone who’s allowed can join.' : `Sign-ups close by themselves at ${draft.room} people. Good for a pilot.`}</p>
        </section>
      </Main>
      <SecondYes part="platform" draft={d}>
        The name, the countries, the age and the limit change together, on the day you pick. The switches above work straight away.
      </SecondYes>

      <section style={{ marginTop: 56 }}>
        <Subtitle style={{ marginBottom: 14 }}>
          Who can <b>get in here</b>
        </Subtitle>
        {a.staff.map((s) => (
          <Member key={s.id}>
            <Face name={s.name.slice(0, s.name.startsWith('J') ? 2 : 1)} art={s.art} />
            <span>
              <strong>{s.name}</strong>
              <Dim style={{ display: 'block' }}>{capital(roles[s.role].about)}</Dim>
            </span>
            <Job>
              <Select
                aria-label={`What ${s.name} can do`}
                value={s.role}
                disabled={me.role !== 'owner'}
                onChange={(e) => staffing.run(setRole(s.id, e.target.value as Role), `Changed for ${s.name}, and written in the log.`, 'Someone has to be the owner. Pick a new one first.')}
              >
                {(Object.keys(roles) as Role[]).map((r) => (
                  <option key={r} value={r}>
                    {roles[r].name}
                  </option>
                ))}
              </Select>
              {me.role === 'owner' && s.role !== 'owner' && (
                <Act
                  aria-label={leaving === s.id ? `Yes, take ${s.name} out` : `Take ${s.name} out`}
                  $tone={leaving === s.id ? 'white' : 'glass'}
                  onClick={() => {
                    if (leaving !== s.id) return setLeaving(s.id);
                    setLeaving(null);
                    staffing.run(removeStaff(s.id), `${s.name} is signed out and can’t get back in.`);
                  }}
                >
                  {leaving === s.id ? 'Yes, take out' : 'Take out'}
                </Act>
              )}
            </Job>
          </Member>
        ))}
        <Status said={staffing.said} />
        {me.role === 'owner' ? (
          <Panel
            as="form"
            noValidate
            style={{ marginTop: 24 }}
            onSubmit={(e: React.FormEvent) => {
              e.preventDefault();
              if (staffing.run(addStaff(newcomer.name, newcomer.email, newcomer.phone, 'look'), `${newcomer.name.trim()} can sign in now. Pick what they can do above.`, 'Check the name, the email and the phone number. The email can’t be one that’s already here.')) setNewcomer(noOne);
            }}
          >
            <Subtitle>
              Let <b>someone in</b>
            </Subtitle>
            <Newcomer>
              {newcomerFields.map((f) => (
                <Label key={f.id}>
                  {f.label}
                  <Input type={f.type} value={newcomer[f.id]} maxLength={f.most} autoComplete="off" onChange={(e) => { setNewcomer({ ...newcomer, [f.id]: e.target.value }); staffing.hush(); }} />
                </Label>
              ))}
            </Newcomer>
            <p style={{ margin: '14px 0' }}>Their sign-in codes go to that phone. They can only look until you pick a job for them.</p>
            <Act type="submit" $tone="primary">
              Let them in
            </Act>
          </Panel>
        ) : (
          <Soft>Only the owner can change these.</Soft>
        )}
      </section>
    </>
  );
}
