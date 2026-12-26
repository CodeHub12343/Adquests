'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art, type ArtName } from '@/components/Art';
import { readContact } from '@/features/account/contact';
import { abilities, jobs as roles, mayDo, roleIds } from '@/features/business/team';
import type { Member, Role } from '@/features/business/types';
import { invite as sendInvite, removeMember, setJob, useBusiness, useMay } from '@/features/business/useBusiness';
import { narrow } from '@/features/site/size';
import { color, rem } from '@/theme';
import { Select } from './builder/parts';
import { Act, Input, Label, Main, Panel, rule, Said, Soft, Subtitle, Title } from './parts';

const Crew = styled.div`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 24px 12px;
  align-items: start;
  margin-top: 34px;

  ${narrow} { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  strong { display: block; margin-top: 8px; font-size: ${rem(19)}; line-height: 1.2; overflow-wrap: anywhere; }
  small { color: ${color.textSoft}; font-size: ${rem(15)}; }
`;

const Face = styled.span<{ $on: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 150px;
  aspect-ratio: 1;
  margin: 0 auto;
  font-size: ${rem(42)};
  font-weight: 300;
  transform: scale(${({ $on }) => ($on ? 1.06 : 0.76)});
  transition: transform 0.45s cubic-bezier(0.2, 0.9, 0.3, 1);
  ${({ $on }) => $on && 'filter: none;'}

  img { position: absolute; inset: 0; }
  span { position: relative; }
`;

const Can = styled.li`
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 58px;
  border-top: 1.5px solid ${rule};
  font-size: ${rem(19)};

  span { flex: 1; }
  small { font-size: ${rem(16)}; }
`;

const moons: ArtName[] = ['moonGreen', 'moonViolet', 'moonTeal', 'moonAmber', 'moonPink'];

export function TeamPage() {
  const b = useBusiness();
  const mine = useMay()('team');
  const crew: Member[] = [{ id: 'owner', name: b.owner.name.split(' ')[0] || 'You', email: b.owner.email, role: 'owner' }, ...b.team];
  const [chosen, setChosen] = useState(b.team[0]?.id ?? 'owner');
  const [sure, setSure] = useState(false);
  const [email, setEmail] = useState('');
  const [said, setSaid] = useState({ text: '', bad: false });
  const person = crew.find((m) => m.id === chosen || m.email === chosen) ?? crew[0]!;
  const owner = person.role === 'owner';

  const choose = (id: string) => {
    setChosen(id);
    setSure(false);
  };

  const invite = async () => {
    const address = email.trim();
    if (readContact(address)?.kind !== 'email') return setSaid({ text: 'That email doesn’t look right.', bad: true });
    if (crew.some((m) => m.email.toLowerCase() === address.toLowerCase())) return setSaid({ text: 'They’re already in your crew.', bad: true });
    const wrong = await sendInvite(address);
    if (wrong) return setSaid({ text: wrong, bad: true });
    setChosen(address.toLowerCase());
    setSure(false);
    setEmail('');
    // Our email service arrives with hosting. Until then the invite waits for them on the sign-in page.
    setSaid({ text: `Done. ${address} will see your invite when they sign in on our website.`, bad: false });
  };

  return (
    <>
      <Title>
        Your <b>crew</b>
      </Title>
      <Crew role="group" aria-label="People">
        {crew.map((m, i) => (
          <button key={m.id} type="button" aria-pressed={m === person} onClick={() => choose(m.id)}>
            <Face $on={m === person}>
              <Art name={moons[i % moons.length]!} alt="" width={150} style={{ width: '100%', height: '100%' }} />
              <span aria-hidden="true">{m.name[0]?.toUpperCase()}</span>
            </Face>
            <strong>{m.name}</strong>
            <small>{m.invited ? 'Invited' : roles[m.role].name}</small>
          </button>
        ))}
      </Crew>
      <Main style={{ marginTop: 50, alignItems: 'start' }}>
        <section>
          <Subtitle>
            What <b>{person.name}</b> can do
          </Subtitle>
          <ul style={{ marginTop: 16 }}>
            {abilities.map((a) => {
              const yes = mayDo(person.role, a.id);
              return (
                <Can key={a.name} style={yes ? undefined : { color: color.textDim }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={yes ? color.money : color.edge} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={yes ? 'M4 12.5 L10 18 L20 6' : 'M6 12 H18'} />
                  </svg>
                  <span>{a.name}</span>
                  <small>{yes ? 'Yes' : 'No'}</small>
                </Can>
              );
            })}
          </ul>
        </section>
        <div>
          <Panel as="section">
            <Label>
              {person.name}’s job here
              <Select value={person.role} disabled={owner || !mine} onChange={(e) => void setJob(person.id, e.target.value as Role)}>
                {roleIds
                  .filter((r) => owner || r !== 'owner')
                  .map((r) => (
                    <option key={r} value={r}>
                      {roles[r].name}
                    </option>
                  ))}
              </Select>
            </Label>
            <Soft style={{ marginTop: 12 }}>
              {roles[person.role].about}
              {person.invited && ' They haven’t said yes yet.'}
            </Soft>
            {!owner && mine && (
              <Act
                $tone={sure ? 'white' : 'glass'}
                style={{ marginTop: 16 }}
                onClick={async () => {
                  if (!sure) return setSure(true);
                  const wrong = await removeMember(person.id);
                  if (wrong) return setSaid({ text: wrong, bad: true });
                  choose('owner');
                  setSaid({ text: `${person.name} can’t get in any more.`, bad: false });
                }}
              >
                {sure ? `Yes, remove ${person.name}` : `Remove ${person.name}`}
              </Act>
            )}
          </Panel>
          {mine ? (
            <Panel
              as="form"
              noValidate
              $fill={color.raised}
              style={{ marginTop: 24 }}
              onSubmit={(e: React.FormEvent) => {
                e.preventDefault();
                invite();
              }}
            >
              <Subtitle>
                Bring <b>someone in</b>
              </Subtitle>
              <Label style={{ marginTop: 16 }}>
                Their work email
                <Input
                  type="email"
                  value={email}
                  maxLength={120}
                  autoComplete="off"
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setSaid({ text: '', bad: false });
                  }}
                />
              </Label>
              <p style={{ margin: '12px 0' }}>They’ll start with reports only. You can change that here.</p>
              <Act type="submit" $tone="primary">
                Send invite
              </Act>
              <Said $bad={said.bad} style={{ marginTop: 12, overflowWrap: 'anywhere' }}>
                {said.text}
              </Said>
            </Panel>
          ) : (
            <Soft style={{ marginTop: 24 }}>Only {b.owner.name || 'the owner'} can bring people in or change what they do.</Soft>
          )}
        </div>
      </Main>
    </>
  );
}
