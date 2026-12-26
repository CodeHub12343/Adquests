'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import styled from 'styled-components';
import { Art } from '@/components/Art';
import { Button } from '@/components/Button';
import { Frame } from '@/components/Frame';
import { Title } from '@/components/Title';
import { useStanding } from '@/features/account/money';
import { useMember } from '@/features/account/useMember';
import { accountPaths } from '@/features/profile/paths';
import { paths } from '@/features/wallet/paths';
import { usableAccounts } from '@/features/wallet/ledger';
import { addBank, lookAtPayee, openPayeePage } from '@/features/wallet/useWallet';
import { color, fit, motion, rem } from '@/theme';
import { editRequest } from './useRequest';

const Top = styled.div`
  position: relative;
  min-height: ${fit(130, 216)};
  padding: ${fit(10, 22)} 2px 0;

  b { display: block; }
  img {
    position: absolute;
    right: -18px;
    top: ${fit(-24, -14)};
    animation: ${motion.hang} 6s ease-in-out infinite;
  }
`;

const Form = styled.form`
  display: flex;
  flex: 1;
  flex-direction: column;
`;

const lines = { good: color.money, bad: color.wrong, idle: color.edge };

const Field = styled.label<{ $state: keyof typeof lines }>`
  display: block;
  margin: 0 2px ${fit(12, 30)};
  color: ${color.textSoft};
  font-size: ${rem(16)};
  font-weight: 500;

  > span { display: flex; justify-content: space-between; gap: 12px; }
  small { color: ${({ $state }) => ({ good: color.moneySoft, bad: color.wrongText, idle: color.textFaint })[$state]}; font-size: ${rem(15)}; }

  input {
    display: block;
    width: 100%;
    height: 50px;
    padding: 0;
    border: 0;
    border-bottom: 2px solid ${({ $state }) => lines[$state]};
    border-radius: 0;
    outline: none;
    background: none;
    color: ${color.white};
    font-size: ${rem(24)};
    font-weight: 300;
    letter-spacing: -0.01em;
  }
  input::placeholder { color: ${color.textMuted}; opacity: 0.75; }
  input:focus { box-shadow: 0 1px 0 ${({ $state }) => lines[$state]}; }
`;

const Why = styled.p`
  margin: 0 2px ${fit(12, 24)};
  color: ${color.textSoft};
  font-size: ${rem(16)};
  line-height: 1.4;
`;

const digits = (value: string, most: number) => value.replace(/\D/g, '').slice(0, most);

const shutWords = 'We’re still setting up payments, so nothing can be taken out yet. Your money’s safe in your wallet.';

/** Their bank and ID go to the payment company, on its own page. We only ever hear the last four digits. */
function TheirPage({ back, then, returned }: { back: string; then: '' | 'closing'; returned: boolean }) {
  const router = useRouter();
  const { pay, wallet, progress } = useStanding();
  const [looking, setLooking] = useState(returned && pay === 'away');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const has = usableAccounts(wallet).length > 0;

  useEffect(() => {
    if (!returned) return;
    void lookAtPayee().then((got) => {
      if (got.ok && got.data.standing.progress.idChecked && usableAccounts(got.data.standing.wallet).length) return router.replace(back);
      setLooking(false);
      setSaid(got.ok ? 'That isn’t finished yet. If you’ve done everything there, checking can take a few minutes.' : got.message);
    });
  }, [returned, back, router]);

  const go = async () => {
    if (busy) return;
    setBusy(true);
    const wrong = await openPayeePage(then);
    if (!wrong) return;
    setBusy(false);
    setSaid(wrong);
  };

  return (
    <Frame back={back}>
      <Top>
        <Title>
          Where’s <b>your bank?</b>
        </Title>
        <Art name="bank" alt="" width={158} preload />
      </Top>
      {pay === 'shut' ? (
        <Why role="status">{shutWords}</Why>
      ) : (
        <>
          <Why>Our payment company looks after this part. On its page you’ll give your bank account and show your ID, once.</Why>
          <Why>We never see your bank number or your ID. We’re only told the last four digits, and whether the check passed.</Why>
          <Why role="status">{looking ? 'Checking how you got on…' : said}</Why>
          <Button aria-disabled={busy || looking} style={{ marginTop: 'auto' }} onClick={() => void go()}>
            {busy ? 'Opening the page…' : has && progress.idChecked ? 'Change my bank details' : returned ? 'Go back and finish' : 'Carry on to their page'}
          </Button>
        </>
      )}
    </Frame>
  );
}

export function BankScreen() {
  const query = useSearchParams();
  const { pay } = useStanding();
  /** People closing their account come here too, so there's somewhere to send the last of their money. */
  const closing = query.get('for') === 'closing';
  const back = closing ? accountPaths.close : paths.amount;
  return pay === 'here' ? <OurPage back={back} /> : <TheirPage back={back} then={closing ? 'closing' : ''} returned={query.get('back') === '1'} />;
}

/** SAMPLE: stands in for the payment company's page while the practice one is used. */
function OurPage({ back }: { back: string }) {
  const router = useRouter();
  const member = useMember();
  const [name, setName] = useState(member.name);
  const [routing, setRouting] = useState('');
  const [account, setAccount] = useState('');
  /** They tried to save too early, so what's missing is pointed out. */
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);

  const fields = [
    { id: 'name', label: 'Name on the account', value: name, set: setName, good: name.trim().length > 1, hint: 'Needed', placeholder: 'Full name', mode: 'text' },
    { id: 'routing', label: 'Routing number', value: routing, set: (v: string) => setRouting(digits(v, 9)), good: routing.length === 9, hint: routing ? `${9 - routing.length} to go` : '9 digits', placeholder: '9 digits', mode: 'numeric' },
    { id: 'account', label: 'Account number', value: account, set: (v: string) => setAccount(digits(v, 17)), good: account.length >= 6, hint: 'At least 6 digits', placeholder: 'From your bank app', mode: 'numeric' },
  ] as const;
  const ready = fields.every((f) => f.good);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const missing = fields.find((f) => !f.good);
    if (missing) {
      setTried(true);
      (e.currentTarget.elements.namedItem(missing.id) as HTMLInputElement).focus();
      return;
    }
    if (saving) return;
    setSaving(true);
    const added = await addBank(account);
    setSaving(false);
    if (!added) return;
    editRequest({ accountId: added.id });
    router.push(back);
  };

  return (
    <Frame back={back}>
      <Top>
        <Title>
          Where’s <b>your bank?</b>
        </Title>
        <Art name="bank" alt="" width={158} preload />
      </Top>
      <Form onSubmit={save} noValidate autoComplete="off">
        {fields.map((f) => (
          <Field key={f.id} $state={f.good ? 'good' : tried ? 'bad' : 'idle'}>
            <span>
              {f.label} <small id={`${f.id}-hint`}>{f.good ? 'Looks right' : f.hint}</small>
            </span>
            <input
              name={f.id}
              value={f.value}
              onChange={(e) => f.set(e.target.value)}
              placeholder={f.placeholder}
              inputMode={f.mode}
              autoComplete="off"
              aria-describedby={`${f.id}-hint`}
              aria-invalid={(tried && !f.good) || undefined}
            />
          </Field>
        ))}
        <Why>The name has to match your ID, so your money can’t go to anyone else.</Why>
        <Button type="submit" $tone={ready ? 'primary' : 'waiting'} style={{ marginTop: 'auto' }}>
          Save this account
        </Button>
      </Form>
    </Frame>
  );
}
