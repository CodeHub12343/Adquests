'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import styled from 'styled-components';
import { Redirect } from '@/components/Redirect';
import { WhenReady } from '@/components/WhenReady';
import type { ArtName } from '@/components/Art';
import { contactProblem } from '@/features/account/contact';
import { askToConfirm } from '@/features/account/signIn';
import { looksLikeSite } from '@/features/business/access';
import { saveCompany, saveOwner, sendProof, useBusiness } from '@/features/business/useBusiness';
import { careful } from '@/features/business/words';
import { Robot } from '@/features/robot/Robot';
import { Floating, PlanetBehind } from '@/features/site/parts';
import { narrow, type, wide } from '@/features/site/size';
import { color, rem } from '@/theme';
import { newCampaign } from './links';
import { Act, ActLink, Head, Input, Label, rule, Soft, Title, Wrap } from './parts';
import { BusinessLogo, Page } from './Portal';

const Inside = styled.div`
  position: relative;
  max-width: 1280px;
  margin: 0 auto;
  padding: 26px ${wide(20, 3.4, 44)} 40px;
`;

const Columns = styled.main`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${wide(30, 6, 100)};
  align-items: center;
  min-height: 720px;
  padding-top: 20px;

  h1 { font-size: ${type(42, 5.6, 78)}; outline: none; }
  ${narrow} { grid-template-columns: minmax(0, 1fr); min-height: 0; }
`;

const Picture = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 600px;

  ${narrow} { display: none; }
`;

const Check = styled.li`
  display: flex;
  align-items: center;
  gap: 18px;
  min-height: 84px;
  padding: 12px 0;
  border-top: 1.5px solid ${rule};

  > span {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    color: transparent;
    box-shadow: inset 0 0 0 2px ${color.edge};
  }
  > span[data-done='true'] { background: ${color.money}; color: ${color.ink}; box-shadow: none; }
  > div { flex: 1; color: ${color.textSoft}; }
  strong { display: block; color: ${color.white}; font-size: ${rem(20)}; line-height: 1.2; }
`;

const company = [
  { id: 'name', label: 'Company name', placeholder: '', auto: 'organization' },
  { id: 'website', label: 'Website', placeholder: 'yourcompany.com', auto: 'url' },
  { id: 'address', label: 'Business address', placeholder: 'Street, city, state, ZIP', auto: 'street-address' },
  { id: 'registration', label: 'Registration number', placeholder: 'Leave empty if you don’t have one', auto: 'off' },
] as const;

const owner = [
  { id: 'name', label: 'Your full name', placeholder: '', auto: 'name', input: 'text' },
  { id: 'job', label: 'What you do there', placeholder: 'Owner, marketing lead…', auto: 'organization-title', input: 'text' },
  { id: 'email', label: 'Work email', placeholder: '', auto: 'email', input: 'email' },
  { id: 'phone', label: 'Phone', placeholder: '', auto: 'tel', input: 'tel' },
] as const;

const trimmed = <T extends Record<string, string>>(form: T) => Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as T;

function Setup() {
  const b = useBusiness();
  const [step, setStep] = useState<'company' | 'owner'>('company');
  const [about, setAbout] = useState(b.company);
  const [you, setYou] = useState(b.owner);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (work: Promise<string | null>, then?: () => void) => {
    setBusy(true);
    const wrong = await work;
    setBusy(false);
    setProblem(wrong ?? '');
    if (!wrong) then?.();
  };
  const heading = useRef<HTMLHeadingElement>(null);
  const [link, setLink] = useState<{ shown?: string } | null>(null);
  const { email, website, id } = b.checks;
  const done = email && website && id;

  const askAboutEmail = async () => {
    const sent = await askToConfirm();
    if (sent.ok) setLink(sent.data);
    setProblem(sent.ok ? '' : sent.message);
  };
  const stage = b.joined ? 'checks' : step;
  const seen = useRef(stage);

  useEffect(() => {
    if (seen.current === stage) return;
    seen.current = stage;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [stage]);

  if (b.checks.passed) return <Redirect to="/business/dashboard" />;

  const next = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (step === 'company') {
      const missing = company.find((f) => f.id !== 'registration' && !about[f.id].trim());
      if (missing) return setProblem(`Fill in “${missing.label}”`);
      if (!looksLikeSite(about.website)) return setProblem('That website doesn’t look right');
      return save(saveCompany(trimmed(about)), () => setStep('owner'));
    }
    const missing = owner.find((f) => !you[f.id].trim());
    if (missing) return setProblem(`Fill in “${missing.label}”`);
    if (contactProblem({ kind: 'email', value: you.email })) return setProblem('That email doesn’t look right');
    if (contactProblem({ kind: 'phone', value: you.phone })) return setProblem('That phone number doesn’t look right');
    await save(saveOwner(trimmed(you)));
  };

  const [first, second, text] = {
    company: ['Tell us about', 'your business', 'We check every business, so people know who’s behind the ads they watch.'],
    owner: ['And', 'who are you?', 'This is who we’ll call if there’s ever a question about money.'],
    checks: b.checks.refused ? ['We can’t', 'let you in', `${b.checks.note} If you think that’s wrong, tell us and a different person will look.`] : b.checks.note && !done ? ['One more', 'thing', b.checks.note] : done ? ['You’re', 'all set', 'We’ll look it over, usually within a day. You can build your first campaign while you wait.'] : ['Nearly', 'there', 'A few quick things, then you’re done.'],
  }[stage] as [string, string, string];
  const picture: ArtName = stage === 'company' ? 'target' : stage === 'owner' ? 'wave' : done ? 'rocket' : 'shield';

  const checks = [
    {
      name: 'Your email works',
      text: email ? 'Done, thanks' : link ? (link.shown ? 'This is a test copy, so the link is here' : 'Open the link we sent, in this browser') : 'We’ll send you a link to open',
      done: email,
      label: link?.shown ? 'Open the link' : link ? 'Send it again' : 'Send link',
      run: () => (link?.shown ? window.location.assign(link.shown) : void askAboutEmail()),
    },
    { name: 'We’ve got your details', text: 'A person will look them up', done: true },
    { name: 'Prove it’s your website', text: website ? 'Done, thanks' : 'We’ll email someone at that address', done: website, label: 'Send email', run: () => void sendProof('website') },
    { name: 'Show us your ID', text: id ? 'Got it, thanks' : 'A photo of your passport or license', done: id, label: 'Add photo', run: () => void sendProof('id') },
  ];

  const inputs = stage === 'company' ? company.map((f) => ({ ...f, input: 'text', value: about[f.id], set: (v: string) => setAbout({ ...about, [f.id]: v }) })) : owner.map((f) => ({ ...f, value: you[f.id], set: (v: string) => setYou({ ...you, [f.id]: v }) }));

  return (
    <Columns>
      <div>
        <Title ref={heading} tabIndex={-1}>
          {first}
          <br />
          <b>{second}</b>
        </Title>
        <Soft $size={19} style={{ maxWidth: 520, marginTop: 18 }}>
          {text}
        </Soft>
        {stage === 'checks' ? (
          <div style={{ maxWidth: 580, marginTop: 26 }}>
            <ul>
              {checks.map((c) => (
                <Check key={c.name}>
                  <span data-done={c.done} aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12.5 L10 17.5 L19 7" />
                    </svg>
                  </span>
                  <div role={c.run && 'status'}>
                    <strong>{c.name}</strong>
                    {c.text}
                  </div>
                  {c.run && !c.done && (
                    <Act $tone="white" onClick={c.run}>
                      {c.label}
                    </Act>
                  )}
                </Check>
              ))}
            </ul>
            <p role="alert" style={{ color: careful, fontWeight: 600 }}>
              {problem}
            </p>
            <ActLink $tone="primary" href={b.checks.refused ? '/contact/business' : done ? newCampaign : '/business/dashboard'} style={{ display: 'inline-flex', marginTop: 28 }}>
              {b.checks.refused ? 'Ask someone to look again' : done ? 'Build my first campaign' : 'Look around while I wait'}
            </ActLink>
          </div>
        ) : (
          <form noValidate onSubmit={next} style={{ maxWidth: 560, marginTop: 14 }}>
            {inputs.map((f) => (
              <Label key={`${stage}-${f.id}`} style={{ marginTop: 16 }}>
                {f.label}
                <Input
                  type={f.input}
                  value={f.value}
                  maxLength={120}
                  placeholder={f.placeholder}
                  autoComplete={f.auto}
                  aria-describedby="start-problem"
                  onChange={(e) => {
                    f.set(e.target.value);
                    setProblem('');
                  }}
                />
              </Label>
            ))}
            <p id="start-problem" role="alert" style={{ minHeight: '1.5em', margin: '14px 0', color: careful, fontWeight: 600 }}>
              {problem}
            </p>
            <Wrap>
              <Act type="submit" $tone="primary">
                {stage === 'company' ? 'Next' : 'Check my business'}
              </Act>
              {stage === 'owner' && (
                <Act
                  onClick={() => {
                    setStep('company');
                    setProblem('');
                  }}
                >
                  Back
                </Act>
              )}
            </Wrap>
          </form>
        )}
      </div>
      <Picture>
        <PlanetBehind height="100%" preload />
        {picture === 'wave' ? (
          <Robot mood="wave" greets width={430} style={{ width: 'min(430px, 84%)' }} preload />
        ) : (
          <Floating key={picture} name={picture} width={370} size="min(370px, 74%)" preload />
        )}
      </Picture>
    </Columns>
  );
}

/** Two short forms about the business and its owner, then the checks we need before their ads can run. */
export function StartPage() {
  return (
    <Page>
      <Inside>
        <Head as="header">
          <BusinessLogo href="/advertisers" />
          <ActLink href="/contact/business">Get help</ActLink>
        </Head>
        <WhenReady>
          <Setup />
        </WhenReady>
      </Inside>
    </Page>
  );
}
