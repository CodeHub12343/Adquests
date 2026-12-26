'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { alertNames, type AlertId } from '@/features/business/types';
import { saveCompany, saveSettings, signOut, useBusiness } from '@/features/business/useBusiness';
import { wide } from '@/features/site/size';
import { monthName } from '@/lib/dates';
import { color, rem } from '@/theme';
import { Act, ActLink, Half, Head, Input, Label, Panel, rule, Said, Soft, Subtitle, Title, Wrap } from './parts';

const Alert = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 84px 84px;
  gap: 10px;
  align-items: center;
  min-height: 66px;
  padding: 8px 0;
  border-top: 1.5px solid ${rule};

  > span { font-size: ${rem(18)}; font-weight: 600; line-height: 1.25; }
  > b { font-size: ${rem(15)}; text-align: center; }
  &:first-child { min-height: 44px; border-top: 0; }
  @media (max-width: 400px) { grid-template-columns: minmax(0, 1fr) 56px 56px; }
`;

const Tick = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  justify-self: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.074);
  color: transparent;
  box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.37);
  transition: background-color 0.2s;

  &[aria-checked='true'] { background: ${color.money}; color: ${color.ink}; }
`;

const fields = [
  { id: 'name', label: 'Company name', placeholder: '', auto: 'organization' },
  { id: 'website', label: 'Website', placeholder: 'yourcompany.com', auto: 'url' },
  { id: 'address', label: 'Address', placeholder: 'Street, city, state, ZIP', auto: 'street-address' },
  { id: 'registration', label: 'Registration number', placeholder: 'If your business has one', auto: 'off' },
] as const;

const ways = [
  { id: 'email', name: 'Email' },
  { id: 'text', name: 'Text' },
] as const;

export function SettingsPage() {
  const b = useBusiness();
  const [form, setForm] = useState(b.company);
  const [said, setSaid] = useState({ text: '', bad: false });

  const save = async () => {
    if (!form.name.trim()) return setSaid({ text: 'Add a company name', bad: true });
    const clean = { name: form.name.trim(), website: form.website.trim(), address: form.address.trim(), registration: form.registration.trim() };
    const again = b.checks.passed !== null && (clean.name !== b.company.name || clean.address !== b.company.address);
    const wrong = await saveCompany(clean);
    if (wrong) return setSaid({ text: wrong, bad: true });
    setForm(clean);
    setSaid({ text: again ? 'Saved. We’ll check it again.' : 'Saved', bad: false });
  };

  return (
    <>
      <Head>
        <Title>
          Settings <b>for {b.company.name}</b>
        </Title>
        <Wrap $gap={14}>
          <Art name="shield" alt="" width={74} />
          <div>
            <b style={{ color: b.checks.passed ? color.moneySoft : color.waiting }}>{b.checks.passed ? 'Checked business' : 'Being checked'}</b>
            <Soft $size={16}>{b.checks.passed ? `since ${monthName(new Date(b.checks.passed))}` : 'usually takes a day'}</Soft>
          </div>
        </Wrap>
      </Head>
      <Half $gap={wide(24, 4, 64)} style={{ marginTop: 36, alignItems: 'start' }}>
        <section>
          <Subtitle>
            About <b>the business</b>
          </Subtitle>
          {fields.map((f) => (
            <Label key={f.id} style={{ marginTop: 18 }}>
              {f.label}
              <Input
                value={form[f.id]}
                maxLength={120}
                placeholder={f.placeholder}
                autoComplete={f.auto}
                onChange={(e) => {
                  setForm({ ...form, [f.id]: e.target.value });
                  setSaid({ text: '', bad: false });
                }}
              />
            </Label>
          ))}
          <Soft style={{ marginTop: 14 }}>If you change the name or address, we’ll check it again. Your ads keep running.</Soft>
          <Wrap style={{ marginTop: 18 }}>
            <Act $tone="primary" onClick={save}>
              Save
            </Act>
            <Said as="span" $bad={said.bad}>
              {said.text}
            </Said>
          </Wrap>
        </section>
        <div>
          <section>
            <Alert>
              <Subtitle>
                Tell me <b>when</b>
              </Subtitle>
              {ways.map((w) => (
                <b key={w.id}>{w.name}</b>
              ))}
            </Alert>
            {(Object.keys(alertNames) as AlertId[]).map((id) => (
              <Alert key={id}>
                <span>{alertNames[id]}</span>
                {ways.map((w) => (
                  <Tick key={w.id} type="button" role="switch" aria-checked={b.alerts[id][w.id]} aria-label={`${w.name}: ${alertNames[id]}`} onClick={() => void saveSettings({ alerts: { ...b.alerts, [id]: { ...b.alerts[id], [w.id]: !b.alerts[id][w.id] } } })}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5 L10 17.5 L19 7" />
                    </svg>
                  </Tick>
                ))}
              </Alert>
            ))}
          </section>
          <Panel as="section" style={{ marginTop: 34 }}>
            <b style={{ fontSize: rem(20) }}>Your password</b>
            <Soft style={{ margin: '4px 0 14px' }}>It’s only yours. Everyone on your team has their own, so never share it.</Soft>
            <ActLink href="/change-password" style={{ display: 'inline-flex' }}>
              Change it
            </ActLink>
          </Panel>
        </div>
      </Half>
      <Head as="section" style={{ marginTop: 60, paddingTop: 28, borderTop: `1.5px solid ${rule}` }}>
        <p style={{ maxWidth: 620 }}>Not sure if your ad’s allowed? Things like tobacco, weapons and gambling aren’t, and every claim needs proof.</p>
        <Wrap>
          <ActLink href="/rules#advertisers">Read the rules</ActLink>
          <ActLink href="/contact/business">Ask a person</ActLink>
          <Act onClick={() => void signOut()}>Sign out</Act>
        </Wrap>
      </Head>
    </>
  );
}
