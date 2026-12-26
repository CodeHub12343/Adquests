'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { Redirect } from '@/components/Redirect';
import { takesMoney, unsent } from '@/features/business/actions';
import { earnedIn, eachCosts, freeIn, leftIn, rewardOf, spentOn, watched } from '@/features/business/money';
import { campaignTable, costPerPerson, funnel, starsOf } from '@/features/business/report';
import type { Campaign } from '@/features/business/types';
import { stopCampaign, useCampaign } from '@/features/business/useBusiness';
import { kindWords, noteOn, paidLabels, statusOf } from '@/features/business/words';
import { narrow, type } from '@/features/site/size';
import { toCsv } from '@/lib/csv';
import { download, fileName } from '@/lib/download';
import { formatMoney, shortMoney } from '@/lib/money';
import { toPdf } from '@/lib/pdf';
import { plural } from '@/lib/words';
import { rem } from '@/theme';
import { builderPage } from './links';
import { give, moveFor, type Outcome } from './moves';
import { Act, ActLink, Back, Bars, Bob, Figure, Head, Main, Panel, rule, Said, Soft, Subtitle, Table, Tabs, Tip, Title, TwoTone, Wrap } from './parts';

const Four = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
  margin-top: 34px;

  ${narrow} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
`;

const Picture = styled(Bob)`
  margin: -20px 0;
  ${narrow} { display: none; }
`;

const KeyNumber = ({ value, text }: { value: string; text: string }) => (
  <div>
    <Figure $size={type(28, 3.9, 56)}>{value}</Figure>
    <Soft style={{ marginTop: 6 }}>{text}</Soft>
  </div>
);

function MoneyTable({ c }: { c: Campaign }) {
  const names = paidLabels(c.plan.kind);
  return (
    <Panel as="section">
      <Subtitle>
        Where the <b>money went</b>
      </Subtitle>
      <Table style={{ marginTop: 20 }}>
        <thead>
          <tr>
            <th scope="col" style={{ width: '34%' }}>
              Step
            </th>
            <th scope="col" className="end">
              People × pay
            </th>
            <th scope="col" className="end">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {c.paid.map((p) => (
            <tr key={`${p.step}-${p.pay}`}>
              <th scope="row">{names[p.step]}</th>
              <td className="end">
                {p.people.toLocaleString('en-US')} × {formatMoney(p.pay)}
              </td>
              <td className="end">{formatMoney(p.people * p.pay)}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">Our {c.fee}%</th>
            <td />
            <td className="end">{formatMoney(spentOn(c) - earnedIn(c))}</td>
          </tr>
          <tr>
            <th scope="row">So far</th>
            <td />
            <td className="end">
              <b>{formatMoney(spentOn(c))}</b>
            </td>
          </tr>
        </tbody>
      </Table>
    </Panel>
  );
}

function Results({ c }: { c: Campaign }) {
  const [part, setPart] = useState(0);
  const [tab, setTab] = useState(0);
  const parts = funnel(c);
  // Who they were matters less than what they said.
  const sets = [...(c.results?.sets ?? [])].sort((a, z) => Number(a.tab === 'Who') - Number(z.tab === 'Who'));
  const [all, setAll] = useState(false);
  const wrote = c.results?.wrote ?? [];
  const set = sets[tab] ?? sets[0];
  const stars = starsOf(c);
  const each = costPerPerson(c);

  return (
    <>
      <Four>
        <KeyNumber value={formatMoney(leftIn(c))} text={`left of ${shortMoney(c.budget)}`} />
        <KeyNumber value={watched(c).toLocaleString('en-US')} text={c.plan.file?.video === false ? 'took part' : 'watched it all'} />
        {each !== null && <KeyNumber value={formatMoney(each)} text="for each of them, fee included" />}
        {stars !== null && <KeyNumber value={stars.toFixed(1)} text="stars out of 5" />}
      </Four>
      <Main style={{ marginTop: 56 }}>
        <section>
          <Subtitle>
            Where people <b>stopped</b>
          </Subtitle>
          <div role="group" aria-label="How far people got" style={{ marginTop: 20 }}>
            <Bars rows={parts.map((p) => ({ name: p.name, value: p.people, label: p.people.toLocaleString('en-US') }))} widest={82} chosen={part} onChoose={setPart} height={42} rowHeight={58} size={18} />
          </div>
          <p aria-live="polite" style={{ marginTop: 16, minHeight: '3em', fontSize: rem(19) }}>
            {parts[part]?.say}
          </p>
        </section>
        <MoneyTable c={c} />
      </Main>
      {set && (
        <section style={{ marginTop: 60 }}>
          <Head>
            <Subtitle>
              What they <b>told you</b>
            </Subtitle>
            <Tabs aria-label="Answers">
              {sets.map((s, i) => (
                <button key={s.tab} type="button" aria-pressed={s === set} onClick={() => setTab(i)}>
                  {s.tab}
                </button>
              ))}
            </Tabs>
          </Head>
          <Main $middle style={{ marginTop: 26 }}>
            <div>
              <p style={{ marginBottom: 18, fontSize: rem(24), fontWeight: 600, lineHeight: 1.25 }}>{set.question}</p>
              <Bars rows={set.answers.map((a) => ({ name: a.text, value: a.people, label: a.people.toLocaleString('en-US'), lit: a.right ?? false }))} />
            </div>
            <Tip>{set.lesson}</Tip>
          </Main>
        </section>
      )}
      {wrote.length > 0 && (
        <section style={{ marginTop: 60 }}>
          <Subtitle>
            In <b>their own words</b>
          </Subtitle>
          <Soft style={{ marginTop: 6 }}>You’ll never see who said it.</Soft>
          <ul style={{ maxWidth: 820, marginTop: 14 }}>
            {(all ? wrote : wrote.slice(0, 6)).map((w, i) => (
              <li key={i} style={{ padding: '14px 0', borderTop: `1.5px solid ${rule}`, overflowWrap: 'anywhere' }}>
                <span style={{ fontSize: rem(20), fontWeight: 600, lineHeight: 1.35 }}>“{w.text}”</span>
                {c.plan.questions.filter((q) => q.kind === 'open').length > 1 && <Soft>{w.question}</Soft>}
              </li>
            ))}
          </ul>
          {wrote.length > 6 && !all && <Act onClick={() => setAll(true)}>Show all {wrote.length}</Act>}
        </section>
      )}
    </>
  );
}

function End({ c, say }: { c: Campaign; say: (o: Outcome) => void }) {
  const [sure, setSure] = useState(false);
  if (!takesMoney(c)) return null;
  const back = shortMoney(freeIn(c));
  if (!sure) return <Act onClick={() => setSure(true)}>End it for good</Act>;
  return (
    <>
      <Act
        $tone="white"
        onClick={() => {
          stopCampaign(c.id);
          say({ text: `“${c.plan.name}” has ended. ${back} went back to your wallet.` });
        }}
      >
        Yes, end it. {back} comes back
      </Act>
      <Act onClick={() => setSure(false)}>Keep it</Act>
    </>
  );
}

/** Everything about one campaign: money, how far people got, and what they said. */
export function CampaignPage({ id }: { id: string }) {
  const c = useCampaign(id);
  const [said, setSaid] = useState<Outcome | null>(null);
  if (!c || c.blank) return <Redirect to="/business/campaigns" />;
  if (unsent(c)) return <Redirect to={builderPage(c.id)} />;

  const { text, color: tint } = statusOf(c);
  const move = moveFor(c);
  const hushed = c.plan.questions.filter((q) => c.quiet?.includes(q.id));
  const about = c.results && c.status === 'running' && !c.halted ? kindWords(c.plan) : noteOn(c, new Date()).replace(/\.$/, '');
  const has = watched(c) > 0;
  const saved = (kind: string) => setSaid({ text: `Saved “${c.plan.name}” as a ${kind}. It has totals only, no names.` });
  const table = () => campaignTable(c);

  return (
    <>
      <Head>
        <div style={{ flex: '1 1 300px' }}>
          <Back href="/business/campaigns">Campaigns</Back>
          <Title>
            <TwoTone text={c.plan.name} />
          </Title>
          <Soft style={{ marginTop: 8 }}>
            <b style={{ color: tint }}>{text}</b>. {about}, up to {formatMoney(rewardOf(c.plan.pay))} a person
          </Soft>
        </div>
        <Picture name={c.art} alt="" width={250} style={{ height: 190 }} />
        <Wrap>
          {takesMoney(c) && (
            <Act $tone="primary" onClick={() => setSaid(give(c))}>
              Add $100
            </Act>
          )}
          {move && c.status !== 'empty' && <Act onClick={() => setSaid(move.run())}>{move.label}</Act>}
        </Wrap>
      </Head>
      <Said $bad={said?.bad ?? false} style={{ marginTop: 10 }}>
        {said?.text}
      </Said>
      {hushed.length > 0 && (
        <p style={{ marginTop: 10, maxWidth: 640 }}>
          We’ve paused {hushed.map((q) => `“${q.text}”`).join(' and ')}, because hardly anyone was getting it right. People get that money for watching instead. Change the question to bring it back.
        </p>
      )}
      {has ? (
        <Results c={c} />
      ) : (
        <>
          <Four>
            <KeyNumber value={shortMoney(leftIn(c))} text={`left of ${shortMoney(c.budget)}`} />
            <KeyNumber value={formatMoney(eachCosts(c.plan.pay, c.fee))} text="for each person, fee included" />
          </Four>
          <p style={{ marginTop: 44, maxWidth: 640, fontSize: rem(22), fontWeight: 300, lineHeight: 1.4 }}>
            {c.status === 'cancelled' ? 'This one never ran, so there’s nothing to show.' : 'Nobody’s taken part yet. Once they do, you’ll see how far they got, what they said and where the money went.'}
          </p>
        </>
      )}
      <Head as="section" style={{ marginTop: 60, paddingTop: 28, borderTop: `1.5px solid ${rule}` }}>
        <div style={{ maxWidth: 620 }}>
          {c.held.people > 0 && (
            <p style={{ marginBottom: 8 }}>
              {formatMoney(c.held.amount)} is set aside for {plural(c.held.people, 'person', 'people')} who {c.held.people === 1 ? 'is' : 'are'} halfway through.
            </p>
          )}
          <p>
            {takesMoney(c) ? 'You can change the ad, questions or reward. Anyone who’s already started keeps the deal they were shown.' : 'Keep a copy of what happened.'}
            {c.edit && ' You’ve got changes you haven’t sent yet.'}
          </p>
        </div>
        <Wrap>
          {takesMoney(c) && <ActLink href={builderPage(c.id, 5)}>{c.edit ? 'Finish your changes' : 'Change it'}</ActLink>}
          {has && (
            <>
              <Act
                onClick={() => {
                  const notes = [`${statusOf(c).text}. ${kindWords(c.plan)}.`, `Spent ${formatMoney(spentOn(c))} of ${formatMoney(c.budget)}, fee included.`, 'Totals only. No names.'];
                  download(`${fileName(c.plan.name)}.pdf`, 'application/pdf', toPdf({ title: c.plan.name, notes, table: table(), columns: [56, 200, 390, 440, 500] }));
                  saved('PDF');
                }}
              >
                Save as PDF
              </Act>
              <Act
                onClick={() => {
                  download(`${fileName(c.plan.name)}.csv`, 'text/csv', toCsv(table()));
                  saved('spreadsheet');
                }}
              >
                Save as CSV
              </Act>
            </>
          )}
          <End c={c} say={setSaid} />
        </Wrap>
      </Head>
    </>
  );
}

