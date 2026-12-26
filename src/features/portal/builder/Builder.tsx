'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { Art } from '@/components/Art';
import { Redirect } from '@/components/Redirect';
import { WhenReady } from '@/components/WhenReady';
import { canEdit, leastBudget, needsCheck, sendProblem, shortBy, unsent, workingPlan } from '@/features/business/actions';
import { eachCosts } from '@/features/business/money';
import { draftQuestions, mostPeople, problemsWith, stepNames } from '@/features/business/plan';
import type { Campaign, Plan } from '@/features/business/types';
import { discardEdit, editPlan, getBusiness, removeDraft, saved, sendCampaign, useBusiness, useCampaign } from '@/features/business/useBusiness';
import { careful } from '@/features/business/words';
import { narrow, type, wide } from '@/features/site/size';
import { api } from '@/lib/api';
import { shortMoney } from '@/lib/money';
import type { Reworded, Written } from '@/server/ai/writing';
import { color, motion, rem } from '@/theme';
import { builderPage, campaignPage, newCampaign } from '../links';
import { Act, ActLink, Half, Head, Soft, Title, Wrap } from '../parts';
import { BusinessLogo, Page } from '../Portal';
import { Small } from './parts';
import { Preview } from './Preview';
import { Budget, CheckOver, Questions, Rewards, TheAd, WhatAndWhy, WhoSeesIt } from './steps';
import { useUpload } from './useUpload';

const Frame = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  max-width: 1280px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 26px ${wide(20, 3.4, 44)} 34px;

  > header { flex-wrap: nowrap; }
  > main { flex: 1; padding: 34px 0 30px; }
`;

const Steps = styled.nav`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  margin-top: 24px;

  button {
    min-height: 60px;
    color: ${color.textDim};
    font-size: ${rem(15)};
    font-weight: 600;
    text-align: left;
  }
  button[aria-current] { color: ${color.white}; }
  ${narrow} { button > span:last-child { display: none; } }
`;

const Dot = styled.span<{ $at: 'done' | 'now' | 'later'; $last: boolean }>`
  position: relative;
  display: block;
  height: 22px;

  &::before {
    content: '';
    position: absolute;
    inset: 10px 0 auto;
    height: 3px;
    background: ${({ $at, $last }) => ($last ? 'none' : $at === 'done' ? color.money : color.trackIcon)};
  }
  &::after {
    content: '';
    position: absolute;
    left: 0;
    top: ${({ $at }) => ($at === 'now' ? 1 : 5)}px;
    width: ${({ $at }) => ($at === 'now' ? 20 : 12)}px;
    aspect-ratio: 1;
    border-radius: 50%;
    background: ${({ $at }) => ($at === 'later' ? color.edge : color.money)};
    box-shadow: ${({ $at }) => ($at === 'now' ? '' : 'none')};
  }
`;

const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: ${wide(30, 6, 90)};
  align-items: start;

  ${narrow} { grid-template-columns: minmax(0, 1fr); }
  h1 { outline: none; }
`;

const Foot = styled(Head)`
  padding-top: 20px;
  border-top: 1.5px solid rgba(255, 255, 255, 0.19);
`;

const lift = keyframes`
  0% { transform: none; }
  22% { transform: translate(-14px, 16px); }
  100% { transform: translate(120px, -150px); }
`;
const hover = keyframes`0%, 100% { transform: translate(120px, -150px); } 50% { transform: translate(128px, -164px); }`;

const Launch = styled.div`
  position: relative;
  height: 600px;

  > img { position: absolute; max-width: none; }
  > :first-child { left: 6%; top: 250px; animation: ${motion.spin} 240s linear infinite; }
  > :last-child {
    left: 22%;
    top: 150px;
    transform: translate(120px, -150px);
    animation: ${lift} 1.6s cubic-bezier(0.6, 0, 0.2, 1) both, ${hover} 5s 1.6s ease-in-out infinite;
  }
  ${narrow} { display: none; }
`;

const Note = styled.p`
  max-width: 620px;
  margin-top: 16px;
  padding-left: 16px;
  border-left: 4px solid ${careful};
  font-size: ${rem(18)};
  font-weight: 600;
`;

const headings = [
  ['What are you', 'showing people?', 'Tell me a little and I’ll get the rest started.'],
  ['Now,', 'the ad', 'A video or a picture. Longer ads cost more, because people give you more time.'],
  ['Who should', 'see it?', 'Leave it wide if you’re not sure.'],
  ['Ask them', 'something', 'I wrote these from what you told me. Change anything. Nothing goes out until you’ve approved it.'],
  ['What’s it', 'worth?', 'People keep the money for each step they finish, so you only pay for what you get.'],
  ['How much,', 'and when?', 'You can add more or stop at any point.'],
  ['One last', 'look', 'This is what we’ll check. Usually it takes a day.'],
] as const;

const widths = [700, 700, 700, 720, 720, 720, 760];

type Ending = { title: [string, string]; text: string };

const endingFor = (c: Campaign): Ending => {
  const name = workingPlan(c).name;
  if (unsent(c)) return { title: ['It’s on', 'its way'], text: `Someone here will check “${name}”, usually within a day. We’ll email you when it’s ready to run. The money’s set aside, and none of it’s spent until people take part.` };
  if (needsCheck(c)) return { title: ['It’s on', 'its way'], text: `Someone here will check what’s new in “${name}”, usually within a day. Until then the old version carries on. New rewards, dates and money count from now.` };
  return { title: ['That’s', 'changed'], text: `“${name}” is up to date. Anyone who’s already started keeps the deal they were shown.` };
};

function Sent({ ending, again }: { ending: Ending; again: () => void }) {
  return (
    <Half style={{ minHeight: 640, alignItems: 'center' }}>
      <div role="status">
        <Title style={{ fontSize: type(48, 7, 96) }}>
          {ending.title[0]}
          <br />
          <b>{ending.title[1]}</b>
        </Title>
        <Soft $size={21} style={{ maxWidth: 480, marginTop: 24 }}>
          {ending.text}
        </Soft>
        <Wrap style={{ marginTop: 30 }}>
          <ActLink href="/business/campaigns" $tone="primary">
            See my campaigns
          </ActLink>
          <Act onClick={again}>Make another</Act>
        </Wrap>
      </div>
      <Launch aria-hidden="true">
        <Art name="planetBig" alt="" width={640} />
        <Art name="rocket" alt="" width={300} />
      </Launch>
    </Half>
  );
}

function Undo({ c, leave }: { c: Campaign; leave: () => void }) {
  const [sure, setSure] = useState(false);
  const draft = c.status === 'draft';
  if (!draft && !c.edit) return null;
  if (!sure)
    return (
      <Small type="button" onClick={() => setSure(true)} style={{ marginTop: 14 }}>
        {draft ? 'Delete this draft' : 'Undo my changes'}
      </Small>
    );
  return (
    <Wrap style={{ marginTop: 14 }}>
      <Act
        $tone="white"
        onClick={() => {
          leave();
          if (draft) removeDraft(c.id);
          else discardEdit(c.id);
        }}
      >
        {draft ? 'Yes, delete it' : 'Yes, undo them'}
      </Act>
      <Act onClick={() => setSure(false)}>Keep {draft ? 'it' : 'them'}</Act>
    </Wrap>
  );
}

function Making({ c, onSent }: { c: Campaign; onSent: (ending: Ending) => void }) {
  const b = useBusiness();
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(() => Math.max(0, workingPlan(c).questions.findIndex((q) => !q.ok)));
  const [agreed, setAgreed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const plan = workingPlan(c);
  const now = new Date();
  const asked = Number(params.get('step'));
  const step = Number.isInteger(asked) && asked >= 1 && asked <= 7 ? asked : 1;
  const begun = !unsent(c) && c.status !== 'scheduled';
  const last = useRef(step);

  useEffect(() => {
    if (last.current === step) return;
    last.current = step;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  const change = (part: Partial<Plan>) => {
    setError('');
    editPlan(c.id, part);
  };
  const upload = useUpload(plan, change);
  const kept = plan.file?.id ? { url: `/api/media/${plan.file.id}`, video: plan.file.video } : null;
  const [writing, setWriting] = useState(false);
  /** The AI reads the version we've saved. When it can't help, there are three plain questions to start from. */
  const writeQuestions = async () => {
    if (writing) return;
    setWriting(true);
    setError('');
    await saved();
    const got = await api<Written>('POST', '/api/ai/questions', { campaign: c.id });
    setWriting(false);
    const latest = getBusiness().campaigns.find((x) => x.id === c.id);
    // They may have written one themselves in the meantime.
    if (!latest || workingPlan(latest).questions.length) return;
    const drafted = got.ok && 'questions' in got.data ? got.data.questions : null;
    change({ questions: drafted ?? draftQuestions(plan) });
    setAsking(0);
    if (!drafted) setError(`${got.ok && 'why' in got.data && got.data.why === 'often' ? 'That’s a lot of drafts for one hour' : 'I can’t write any right now'}. Here are three plain ones to start from`);
  };
  /** Another way to ask the same thing. */
  const reword = async (id: string): Promise<string | null> => {
    await saved();
    const got = await api<Reworded>('POST', '/api/ai/reword', { campaign: c.id, question: id });
    return got.ok && 'text' in got.data ? got.data.text : null;
  };
  const go = (to: number) => {
    setError('');
    if (to === 4 && !plan.questions.length && plan.name.trim()) void writeQuestions();
    // Next keeps this in step with the address, so the back button moves one step at a time.
    window.history.pushState(null, '', builderPage(c.id, to));
  };

  const next = () => {
    if (upload.going && step === 7) return setError('Your ad’s still being sent. Give it a moment');
    if (step < 7) {
      // They can get on with the rest while a big file goes up.
      const wrong = upload.going && step === 2 ? null : problemsWith(plan, c.fee, now, begun).find((p) => p.step === step);
      return wrong ? setError(wrong.text) : go(step + 1);
    }
    const wrong = sendProblem(b, c, now);
    if (wrong) {
      go(wrong.step);
      return setError(wrong.text);
    }
    if (!agreed) return setError('Tick the box first');
    const ending = endingFor(c);
    if (sendCampaign(c.id)) onSent(ending);
  };

  const [first, second, text] = headings[step - 1]!;
  const people = mostPeople(plan, c.fee);
  const props = { plan, change };
  const close = unsent(c) ? '/business/campaigns' : campaignPage(c.id);

  return (
    <>
      <Steps aria-label="Steps">
        {stepNames.map((name, i) => {
          const at = i + 1 === step ? 'now' : i + 1 < step ? 'done' : 'later';
          return (
            <button key={name} type="button" aria-current={at === 'now' ? 'step' : undefined} aria-label={`Step ${i + 1}, ${name}`} onClick={() => go(i + 1)}>
              <Dot $at={at} $last={i === 6} />
              <span>{name}</span>
            </button>
          );
        })}
      </Steps>
      <main>
        <Columns>
          <div>
            <Title ref={heading} tabIndex={-1}>
              {first} <b>{second}</b>
            </Title>
            <Soft $size={19} style={{ maxWidth: 620, marginTop: 14 }}>
              {text}
            </Soft>
            {c.fix && <Note>We asked you to change this: {c.fix}.</Note>}
            {!unsent(c) && <Note>“{c.plan.name}” is already approved. Nothing here counts until you send it.</Note>}
            <div style={{ maxWidth: widths[step - 1], marginTop: 28 }}>
              {step === 1 && <WhatAndWhy {...props} />}
              {step === 2 && <TheAd {...props} upload={upload} />}
              {step === 3 && <WhoSeesIt {...props} />}
              {step === 4 && <Questions {...props} at={Math.min(asking, Math.max(0, plan.questions.length - 1))} setAt={setAsking} say={setError} write={() => void writeQuestions()} writing={writing} reword={reword} />}
              {step === 5 && <Rewards {...props} fee={c.fee} />}
              {step === 6 && <Budget {...props} fee={c.fee} least={leastBudget(c)} short={shortBy(b, c)} now={now} begun={begun} />}
              {step === 7 && (
                <CheckOver
                  plan={plan}
                  fee={c.fee}
                  go={go}
                  agreed={agreed}
                  setAgreed={(on) => {
                    setAgreed(on);
                    setError('');
                  }}
                >
                  <Undo c={c} leave={() => router.replace(close)} />
                </CheckOver>
              )}
            </div>
          </div>
          <Preview plan={plan} step={step} asked={plan.questions[asking] ?? plan.questions[0]} shown={upload.shown ?? kept} />
        </Columns>
      </main>
      <Foot as="footer">
        <p aria-live="polite" style={{ color: color.textSoft }}>
          <b style={{ color: color.white }}>{shortMoney(eachCosts(plan.pay, c.fee))}</b> a person, for up to <b style={{ color: color.white }}>{people.toLocaleString('en-US')}</b> {people === 1 ? 'person' : 'people'}
        </p>
        <Wrap>
          <span role="alert" style={{ color: careful, fontWeight: 600 }}>
            {error}
          </span>
          {step > 1 && <Act onClick={() => go(step - 1)}>Back</Act>}
          <Act $tone="primary" onClick={next}>
            {step < 7 ? 'Next' : unsent(c) || needsCheck(c) ? 'Send it to be checked' : 'Save my changes'}
          </Act>
        </Wrap>
      </Foot>
    </>
  );
}

function Workshop({ id }: { id: string }) {
  const b = useBusiness();
  const c = useCampaign(id);
  const router = useRouter();
  const [ending, setEnding] = useState<Ending | null>(null);

  if (!b.joined) return <Redirect to="/business/start" />;
  if (!ending && (!c || !canEdit(c))) return <Redirect to={c ? campaignPage(c.id) : '/business/campaigns'} />;

  return (
    <Frame>
      <Head as="header">
        <BusinessLogo />
        <ActLink href={c && !unsent(c) ? campaignPage(id) : '/business/campaigns'}>{ending ? 'Close' : 'Save and close'}</ActLink>
      </Head>
      {ending ? (
        <main>
          <Sent ending={ending} again={() => router.push(newCampaign)} />
        </main>
      ) : (
        c && <Making c={c} onSent={setEnding} />
      )}
    </Frame>
  );
}

/** Seven steps to a campaign. Everything typed is kept as they go, so they can leave and come back. */
export function Builder({ id }: { id: string }) {
  return (
    <Page>
      <WhenReady>
        <Workshop id={id} />
      </WhenReady>
    </Page>
  );
}
