'use client';

import { useState } from 'react';
import styled from 'styled-components';
import { readContact } from '@/features/account/contact';
import { billTotal } from '@/features/business/money';
import type { Bill } from '@/features/business/types';
import { setBillTo, useBusiness } from '@/features/business/useBusiness';
import { narrow, type, wide } from '@/features/site/size';
import { brand } from '@/lib/brand';
import { fromDay, monthAndDay, monthName, toMonth } from '@/lib/dates';
import { download } from '@/lib/download';
import { formatMoney, shortMoney } from '@/lib/money';
import { toPdf } from '@/lib/pdf';
import { color, rem } from '@/theme';
import { Small } from './builder/parts';
import { Act, Figure, Head, Input, Label, Main, Said, Soft, Subtitle, Table, Title, Wrap } from './parts';

const List = styled(Table)`
  ${narrow} { .extra { display: none; } }
`;

const Paper = styled.div`
  padding: ${wide(26, 2.8, 42)};
  border-radius: 34px;
  background: ${color.shell};
  color: ${color.ink};
  overflow-wrap: anywhere;
  transform: perspective(1500px) rotateY(-9deg) rotateX(3deg);
  transition: transform 0.5s cubic-bezier(0.2, 0.9, 0.3, 1);

  &:hover, &:focus-within { transform: none; }
  ${narrow} { transform: none; }
  small { display: block; font-size: ${rem(16)}; font-weight: 400; }
  button { width: 100%; margin-top: 20px; background: ${color.ink}; color: ${color.white}; }
`;

const Line = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-top: 1.5px solid rgba(0, 0, 0, 0.099);
  font-weight: 700;

  > :last-child { flex: none; }
`;

const lineWords = ({ people, earned }: Bill['lines'][number]) => {
  const n = people.toLocaleString('en-US');
  return earned % people === 0 ? `${n} people × ${shortMoney(earned / people)}` : `What ${n} people earned`;
};

const month = (bill: Bill) => fromDay(`${bill.month}-01`);

export function InvoicesPage() {
  const b = useBusiness();
  const now = new Date();
  const current = toMonth(now);
  const [chosen, setChosen] = useState(b.bills[0]?.number);
  const [form, setForm] = useState(b.billTo);
  const [said, setSaid] = useState({ text: '', bad: false });
  const [saved, setSaved] = useState('');
  const bill = b.bills.find((x) => x.number === chosen) ?? b.bills[0];
  const receipts = b.entries.filter((e) => ['added', 'topped-up'].includes(e.kind) && !e.coming && !e.failed).reverse();

  const when = (x: Bill) => (x.month === current ? `${monthName(month(x))} 1 to ${now.getDate()}, still open` : `${monthName(month(x))}, paid`);
  const put = (part: Partial<typeof form>) => {
    setForm({ ...form, ...part });
    setSaid({ text: '', bad: false });
  };

  const save = () => {
    if (!form.name.trim()) return setSaid({ text: 'Add a company name', bad: true });
    const email = readContact(form.email);
    if (email?.kind !== 'email') return setSaid({ text: 'Check that email', bad: true });
    const clean = { name: form.name.trim(), tax: form.tax.trim(), email: form.email.trim() };
    setBillTo(clean);
    setForm(clean);
    setSaid({ text: 'Saved', bad: false });
  };

  const saveBill = (x: Bill) => {
    const { fee, total } = billTotal(x);
    const table = [
      ['What', 'How', 'Amount'],
      ...x.lines.map((l) => [l.name, lineWords(l), formatMoney(l.earned)]),
      [`${brand} fee`, `${x.fee}% of what people earned`, formatMoney(fee)],
      ['Total', '', formatMoney(total)],
    ];
    const notes = [`Invoice ${x.number}. ${when(x)}.`, `For ${b.billTo.name}${b.billTo.tax ? `, tax number ${b.billTo.tax}` : ''}`, 'From Creative Design Networks'];
    download(`${x.number}.pdf`, 'application/pdf', toPdf({ title: `${brand} invoice`, notes, table, columns: [56, 230, 460] }));
    setSaved(x.number);
  };

  return (
    <>
      <Title>
        Every bill, <b>line by line</b>
      </Title>
      <Main style={{ marginTop: 34, alignItems: 'start' }}>
        <div>
          {b.bills.length > 0 && (
            <List>
              <thead>
                <tr>
                  <th scope="col" style={{ width: '34%' }}>
                    Month
                  </th>
                  <th scope="col" className="extra">
                    Number
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col" className="end">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {b.bills.map((x) => (
                  <tr key={x.number}>
                    <th scope="row">
                      <Small type="button" aria-pressed={x === bill} style={x === bill ? { color: color.moneySoft } : undefined} onClick={() => setChosen(x.number)}>
                        {monthName(month(x))}
                        {x.month === current && ', so far'}
                      </Small>
                    </th>
                    <td className="extra">{x.number}</td>
                    <td>{x.month === current ? 'Open' : 'Paid'}</td>
                    <td className="end">{formatMoney(billTotal(x).total)}</td>
                  </tr>
                ))}
              </tbody>
            </List>
          )}
          <Soft style={{ maxWidth: 560, marginTop: 20 }}>{b.bills.length ? 'Bills come out of money you’ve already added, so there’s never a surprise payment.' : 'Your first bill starts when someone takes part in a campaign. It comes out of money you’ve already added.'}</Soft>
          <section style={{ maxWidth: 560, marginTop: 50 }}>
            <Subtitle>
              Who it’s <b>made out to</b>
            </Subtitle>
            <Label style={{ marginTop: 18 }}>
              Company name
              <Input value={form.name} maxLength={80} autoComplete="organization" onChange={(e) => put({ name: e.target.value })} />
            </Label>
            <Label style={{ marginTop: 18 }}>
              Tax number
              <Input value={form.tax} maxLength={40} autoComplete="off" placeholder="If you have one" onChange={(e) => put({ tax: e.target.value })} />
            </Label>
            <Label style={{ marginTop: 18 }}>
              Send copies to
              <Input type="email" value={form.email} maxLength={120} autoComplete="email" onChange={(e) => put({ email: e.target.value })} />
            </Label>
            <Wrap style={{ marginTop: 20 }}>
              <Act $tone="primary" onClick={save}>
                Save
              </Act>
              <Said as="span" $bad={said.bad}>
                {said.text}
              </Said>
            </Wrap>
          </section>
        </div>
        {bill && (
          <Paper aria-live="polite">
            <Head style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: rem(21), fontWeight: 800, fontStyle: 'italic' }}>{brand}</div>
                <small>Creative Design Networks</small>
              </div>
              <b style={{ whiteSpace: 'nowrap' }}>{bill.number}</b>
            </Head>
            <small style={{ marginTop: 26 }}>For {form.name || '…'}</small>
            <Figure $size={type(48, 5.4, 76)} style={{ marginTop: 4, fontWeight: 300 }}>
              {formatMoney(billTotal(bill).total)}
            </Figure>
            <p style={{ margin: '8px 0 22px', fontWeight: 600 }}>{when(bill)}</p>
            {bill.lines.map((l) => (
              <Line key={l.campaign}>
                <span>
                  {l.name}
                  <small>{lineWords(l)}</small>
                </span>
                <span>{formatMoney(l.earned)}</span>
              </Line>
            ))}
            <Line>
              <span>
                {brand} fee
                <small>{bill.fee}% of what people earned</small>
              </span>
              <span>{formatMoney(billTotal(bill).fee)}</span>
            </Line>
            <Line style={{ fontSize: rem(20) }}>
              <span>Total</span>
              <span>{formatMoney(billTotal(bill).total)}</span>
            </Line>
            <Act $height={56} $size={18} onClick={() => saveBill(bill)}>
              {saved === bill.number ? 'Saved as a PDF' : 'Save as PDF'}
            </Act>
          </Paper>
        )}
      </Main>
      {receipts.length > 0 && (
        <section style={{ marginTop: 60 }}>
          <Subtitle>
            Receipts for <b>money you’ve added</b>
          </Subtitle>
          <List style={{ marginTop: 20 }}>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col" className="extra">
                  Paid by
                </th>
                <th scope="col" className="end">
                  Amount
                </th>
                <th scope="col" className="end">
                  Receipt
                </th>
              </tr>
            </thead>
            <tbody>
              {receipts.map((e) => {
                const date = monthAndDay(new Date(e.at));
                const number = `R-${e.id.replace(/\W/g, '').slice(-8).toUpperCase()}`;
                return (
                  <tr key={e.id}>
                    <th scope="row">{date}</th>
                    <td className="extra">{e.by === 'bank' ? 'Bank' : 'Card'}</td>
                    <td className="end">{formatMoney(e.amount)}</td>
                    <td className="end">
                      <Small
                        type="button"
                        aria-label={`Save the receipt for ${formatMoney(e.amount)}, ${date}`}
                        onClick={() =>
                          download(
                            `${number}.pdf`,
                            'application/pdf',
                            toPdf({ title: `${brand} receipt`, notes: [`Receipt ${number}`, `For ${b.billTo.name}`, 'From Creative Design Networks'], table: [['Date', 'Paid by', 'Amount'], [date, e.by === 'bank' ? 'Bank' : 'Card', formatMoney(e.amount)]], columns: [56, 230, 460] }),
                          )
                        }
                      >
                        Save
                      </Small>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </List>
        </section>
      )}
    </>
  );
}
