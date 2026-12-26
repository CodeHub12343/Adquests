import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/** Tests only: a small server that behaves like the parts of Stripe we use, over real requests. */

type Thing = { id: string; [k: string]: unknown };
type Form = Record<string, string>;

export type StandIn = Awaited<ReturnType<typeof standIn>>;

export async function standIn() {
  let n = 0;
  const id = (kind: string) => `${kind}_${++n}`;
  const things = new Map<string, Thing>();
  const add = <T extends Thing>(x: T) => (things.set(x.id, x), x);
  const all = (kind: string) => [...things.values()].filter((x) => x.id.startsWith(`${kind}_`)).reverse();
  /** What was already answered, by its own key, the way Stripe does it. */
  const answered = new Map<string, Thing>();
  const calls: { method: string; path: string; form: Form; key?: string; account?: string }[] = [];
  /** Paths whose next answers get lost after the work is done, or that turn us down. */
  const lose = new Map<string, number>();
  const refuse = new Map<string, { code: string; message: string; status?: number }>();
  const state = { balance: 1_000_000, now: () => new Date() };

  const line = (type: string, source: string, amount: number, fee = 0) => add({ id: id('txn'), object: 'balance_transaction', type, source, amount, fee, created: Math.floor(state.now().getTime() / 1000) } as Thing).id;
  const take = (p: Thing, how: 'card' | 'bank') => {
    const amount = Number(p.amount);
    const fee = how === 'card' ? Math.round(amount * 0.029) + 30 : Math.min(500, Math.round(amount * 0.008));
    const charge: Thing = add({ id: id('ch'), object: 'charge', status: 'succeeded', payment_method_details: how === 'card' ? { card: { last4: '4242' } } : { us_bank_account: { last4: '6789' } } });
    charge.balance_transaction = line(how === 'card' ? 'charge' : 'payment', charge.id, amount, fee);
    Object.assign(p, { status: 'succeeded', amount_received: amount, latest_charge: charge.id });
    state.balance += amount - fee;
  };
  const shown = (x: Thing, form: Form): Thing => {
    const wants = Object.entries(form).filter(([k]) => k.startsWith('expand')).map(([, v]) => v);
    const y = { ...x };
    if (wants.some((w) => w.startsWith('latest_charge')) && y.latest_charge) {
      const c = things.get(String(y.latest_charge))!;
      y.latest_charge = { ...c, balance_transaction: things.get(String(c.balance_transaction)) };
    }
    if (wants.includes('data.source')) y.source = things.get(String(y.source)) ?? y.source;
    return y;
  };

  function work(method: string, path: string, f: Form, account?: string): Thing | Thing[] {
    const [kind, one, sub] = path.replace('/v1/', '').replace('checkout/sessions', 'sessions').split('/') as [string, string?, string?];
    const amount = Number(f.amount);
    if (method === 'GET' && one && !sub) return things.get(one) ?? { id: '', missing: true };
    if (method === 'GET') {
      if (kind === 'transfers' && sub) return all('trr').filter((r) => r.transfer === one);
      if (kind === 'transfers') return all('tr').filter((t) => t.transfer_group === f.transfer_group);
      if (kind === 'payouts') return all('po').filter((p) => p.account === account);
      if (kind === 'refunds') return all('re').filter((r) => r.charge === f.charge);
      if (kind === 'payment_intents') return all('pi').filter((p) => p.customer === f.customer);
      if (kind === 'disputes') return all('du');
      if (kind === 'balance_transactions') return all('txn');
    }
    if (kind === 'customers') return add({ id: id('cus'), object: 'customer' });
    if (kind === 'sessions') {
      const pi = add({ id: id('pi'), object: 'payment_intent', status: 'requires_payment_method', amount: Number(f['line_items[0][price_data][unit_amount]']), amount_received: 0, currency: 'usd', livemode: false, customer: f.customer, payment_method: 'pm_1', setup_future_usage: f['payment_intent_data[setup_future_usage]'] ?? null, metadata: { ref: f['payment_intent_data[metadata][ref]'] } });
      const page = add({ id: id('cs'), object: 'checkout.session', status: 'open', payment_intent: pi.id, client_reference_id: f.client_reference_id, how: f['allowed_payment_method_types[0]'] });
      return Object.assign(page, { url: `https://checkout.example/${page.id}` });
    }
    if (kind === 'payment_intents') {
      const p = add({ id: id('pi'), object: 'payment_intent', status: 'processing', amount, amount_received: 0, currency: 'usd', livemode: false, customer: f.customer, payment_method: f.payment_method, metadata: { ref: f['metadata[ref]'] } });
      take(p, 'card');
      return p;
    }
    if (kind === 'refunds') {
      const r = add({ id: id('re'), object: 'refund', status: 'pending', charge: f.charge, amount, metadata: { ref: f['metadata[ref]'] } });
      line('refund', r.id, -amount);
      state.balance -= amount;
      return r;
    }
    if (kind === 'accounts' && sub === 'login_links') return { id: '', url: `https://express.example/${one}` };
    if (kind === 'accounts') return add({ id: id('acct'), object: 'account', payouts_enabled: false, details_submitted: false, capabilities: {}, requirements: { currently_due: ['id'] }, external_accounts: { data: [] } });
    if (kind === 'account_links') return { id: '', url: `https://connect.example/${f.account}` };
    if (kind === 'transfers' && sub === 'reversals') {
      const t = things.get(one!)!;
      t.reversed = true;
      const r = add({ id: id('trr'), object: 'transfer_reversal', transfer: one, amount });
      line('transfer_refund', r.id, amount);
      state.balance += amount;
      return r;
    }
    if (kind === 'transfers') {
      if (amount > state.balance) throw { code: 'balance_insufficient', message: 'You have insufficient funds' };
      const t = add({ id: id('tr'), object: 'transfer', amount, destination: f.destination, transfer_group: f.transfer_group, reversed: false });
      line('transfer', t.id, -amount);
      state.balance -= amount;
      return t;
    }
    if (kind === 'payouts') return add({ id: id('po'), object: 'payout', status: 'pending', amount, account, destination: f.destination, method: f.method, arrival_date: Math.floor(state.now().getTime() / 1000), metadata: { ref: f['metadata[ref]'] } });
    return { id: '', missing: true };
  }

  const read = async (req: IncomingMessage) => {
    let body = '';
    for await (const part of req) body += part;
    return body;
  };
  const server: Server = createServer(async (req, res) => {
    const url = new URL(req.url!, 'http://x');
    const path = url.pathname;
    const form = Object.fromEntries(new URLSearchParams(req.method === 'GET' ? url.search : await read(req)));
    const key = req.headers['idempotency-key'] as string | undefined;
    const account = req.headers['stripe-account'] as string | undefined;
    calls.push({ method: req.method!, path, form, key, account });
    const send = (status: number, body: unknown) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    const name = `${req.method} ${path}`;
    const no = refuse.get(name);
    if (no) {
      refuse.delete(name);
      return send(no.status ?? 400, { error: { type: no.status === 402 ? 'card_error' : no.status === 500 ? 'api_error' : 'invalid_request_error', ...no } });
    }
    try {
      const known = req.method === 'POST' && key ? answered.get(key) : undefined;
      const out = known ?? work(req.method!, path, form, account);
      if (req.method === 'POST' && key) answered.set(key, out as Thing);
      const left = lose.get(name) ?? 0;
      if (left > 0) {
        lose.set(name, left - 1);
        return res.destroy();
      }
      if (Array.isArray(out)) return send(200, { object: 'list', has_more: false, data: out.map((x) => shown(x, form)) });
      if (out.missing) return send(404, { error: { type: 'invalid_request_error', code: 'resource_missing', message: `No such thing: ${path}` } });
      return send(200, shown(out, form));
    } catch (e) {
      return send(400, { error: { type: 'invalid_request_error', ...(e as object) } });
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));

  return {
    host: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    things,
    calls,
    lose,
    refuse,
    /** Stripe forgets keys after a day. */
    forgetKeys: () => answered.clear(),
    state,
    all,
    add,
    id,
    line,
    /** Someone finishes the payment page. */
    pay(session: string, landed = true) {
      const page = things.get(session)!;
      const p = things.get(String(page.payment_intent))!;
      page.status = 'complete';
      if (landed) take(p, page.how === 'card' ? 'card' : 'bank');
      else p.status = 'processing';
      return p;
    },
    land: (p: Thing) => take(p, 'bank'),
    close: () => new Promise((done) => server.close(done)),
  };
}
