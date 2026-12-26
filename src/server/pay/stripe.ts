import Stripe from 'stripe';
import { CompanySaid, type Hint, type In, type PayCompany, type PlaceToPay, type Seen } from './company';

/**
 * Stripe. Businesses pay on its own page. Each person has an account there, on Stripe's pages, where it checks who they
 * are and keeps their bank number. We move money from ours to theirs, then on to their bank.
 */

type Settings = { key: string; live: boolean; secrets: string[]; /** Tests only: somewhere pretending to be Stripe. */ host?: string };

const idOf = (x: string | { id: string } | null | undefined) => (typeof x === 'string' ? x : (x?.id ?? null));

/** Turns what went wrong into something we can act on. When we can't be sure nothing happened, it's always `later`. */
function said(e: unknown): CompanySaid {
  if (e instanceof CompanySaid) return e;
  if (e instanceof Stripe.errors.StripeError) {
    if (e.code === 'balance_insufficient' || e.code === 'insufficient_funds') return new CompanySaid('short', e.message);
    if (e instanceof Stripe.errors.StripeCardError || e instanceof Stripe.errors.StripeInvalidRequestError) return new CompanySaid('no', e.message);
    return new CompanySaid('later', e.message);
  }
  return new CompanySaid('later', e instanceof Error ? e.message : 'Something went wrong');
}
const asked = async <T>(work: () => Promise<T>): Promise<T> => {
  try {
    return await work();
  } catch (e) {
    throw said(e);
  }
};

const cannotPay: Partial<Record<string, string>> = {
  account_closed: 'That bank account has been closed.',
  no_account: 'The account number didn’t match.',
  incorrect_account_holder_name: 'The name on the account didn’t match.',
  debit_not_authorized: 'That account can’t take this kind of payment.',
  could_not_process: 'The bank couldn’t take it.',
};

function connect({ key, host }: Settings) {
  const url = host ? new URL(host) : null;
  return new Stripe(key, { maxNetworkRetries: 1, timeout: 20_000, telemetry: false, ...(url && { host: url.hostname, port: url.port, protocol: 'http' as const }) });
}

export function stripe(settings: Settings): PayCompany {
  const api = connect(settings);

  /** Reads a payment from top to bottom. Money only counts when Stripe has taken all of it, in dollars. */
  const readPayment = (p: Stripe.PaymentIntent): In => {
    const charge = p.latest_charge && typeof p.latest_charge === 'object' ? p.latest_charge : null;
    if (p.status === 'processing') return { state: 'coming' };
    if (p.status === 'canceled' || p.status === 'requires_payment_method') return { state: 'failed', why: p.last_payment_error?.message ?? 'It didn’t go through.' };
    if (p.status !== 'succeeded') return { state: 'open' };
    if (!charge || p.currency !== 'usd' || p.livemode !== settings.live) throw new CompanySaid('later', `Payment ${p.id} isn’t what we asked for`);
    const how = charge.payment_method_details;
    const line = charge.balance_transaction && typeof charge.balance_transaction === 'object' ? charge.balance_transaction : null;
    return {
      state: 'paid',
      charge: charge.id,
      amount: p.amount_received,
      fee: line?.fee ?? 0,
      last4: how?.card?.last4 ?? how?.us_bank_account?.last4 ?? null,
      ...(how?.card && p.setup_future_usage === 'off_session' && { card: idOf(p.payment_method) ?? undefined }),
    };
  };
  const whole = ['latest_charge.balance_transaction'];

  return {
    name: settings.live ? 'stripe-live' : 'stripe-test',
    shown: 'Stripe',
    acted: false,
    settles: 120,

    startIn: ({ ref, amount, by, business, customer, back }) =>
      asked(async () => {
        const who = customer ?? (await api.customers.create({ name: business.name, email: business.email, metadata: { business: business.id } }, { idempotencyKey: `customer:${business.id}` })).id;
        const page = await api.checkout.sessions.create(
          {
            mode: 'payment',
            customer: who,
            client_reference_id: ref,
            allowed_payment_method_types: [by === 'card' ? 'card' : 'us_bank_account'],
            line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: amount, product_data: { name: 'Money for your campaigns' } } }],
            // Their page tells the business its card is being kept, and what for.
            payment_intent_data: { metadata: { ref }, ...(by === 'card' && { setup_future_usage: 'off_session' as const }) },
            metadata: { ref },
            success_url: back,
            cancel_url: back,
          },
          { idempotencyKey: `in:${ref}` },
        );
        if (!page.url) throw new CompanySaid('later', 'Stripe didn’t give us a page');
        return { id: page.id, url: page.url, customer: who };
      }),

    charge: ({ ref, amount, customer, card }) =>
      asked(async () => {
        // One we lost sight of is found again here, so the card's never charged twice.
        const known = (await api.paymentIntents.list({ customer, limit: 50 })).data.find((p) => p.metadata.ref === ref);
        return { id: (known ?? (await api.paymentIntents.create({ amount, currency: 'usd', customer, payment_method: card, allowed_payment_method_types: ['card'], off_session: true, confirm: true, metadata: { ref } }, { idempotencyKey: `in:${ref}` }))).id };
      }),

    seeIn: (id) =>
      asked(async () => {
        if (id.startsWith('pi_')) return readPayment(await api.paymentIntents.retrieve(id, { expand: whole }));
        const page = await api.checkout.sessions.retrieve(id);
        if (page.status === 'expired') return { state: 'failed', why: 'The payment page was left open too long.' };
        if (page.status === 'open') return { state: 'open' };
        const payment = idOf(page.payment_intent);
        return payment ? readPayment(await api.paymentIntents.retrieve(payment, { expand: whole })) : { state: 'open' };
      }),

    startBack: ({ ref, turn, charge, amount }) =>
      asked(async () => {
        const known = (await api.refunds.list({ charge, limit: 100 })).data.find((r) => r.metadata?.ref === ref);
        return { id: (known ?? (await api.refunds.create({ charge, amount, metadata: { ref } }, { idempotencyKey: `back:${ref}:${turn}` }))).id };
      }),

    seeBack: (id) =>
      asked(async () => {
        const r = await api.refunds.retrieve(id);
        if (r.status === 'succeeded') return { state: 'done' };
        return r.status === 'failed' || r.status === 'canceled' ? { state: 'failed', why: 'The bank couldn’t take it back.' } : { state: 'coming' };
      }),

    seeQuestion: (id) =>
      asked(async () => {
        const d = await api.disputes.retrieve(id);
        // They're the company's own lines for this one: money taken, its charge for asking, and money given back.
        const lines = d.balance_transactions;
        return {
          charge: idOf(d.charge)!,
          amount: d.amount,
          fee: lines.reduce((t, l) => t + l.fee, 0),
          state: d.status === 'won' || d.status === 'prevented' ? 'won' : d.status === 'lost' ? 'lost' : 'open',
          taken: lines.some((l) => l.amount < 0),
        };
      }),

    openPayee: ({ ref }) =>
      asked(async () => ({
        account: (
          await api.accounts.create(
            {
              country: 'US',
              business_type: 'individual',
              controller: { losses: { payments: 'application' }, fees: { payer: 'application' }, requirement_collection: 'stripe', stripe_dashboard: { type: 'express' } },
              capabilities: { transfers: { requested: true } },
              // Nothing leaves for their bank until we say so.
              settings: { payouts: { schedule: { interval: 'manual' } } },
              metadata: { ref },
            },
            { idempotencyKey: `account:${ref}` },
          )
        ).id,
      })),

    payeePage: (account, back) =>
      asked(async () => {
        const a = await api.accounts.retrieve(account);
        if (a.details_submitted && !a.requirements?.currently_due?.length) return { url: (await api.accounts.createLoginLink(account)).url };
        return { url: (await api.accountLinks.create({ account, type: 'account_onboarding', return_url: back, refresh_url: back, collection_options: { fields: 'eventually_due' } })).url };
      }),

    seePayee: (account) =>
      asked(async () => {
        const a = await api.accounts.retrieve(account);
        const places = (a.external_accounts?.data ?? []).flatMap((x): PlaceToPay[] => {
          if (x.object === 'card') return x.available_payout_methods?.includes('instant') ? [{ id: x.id, kind: 'card', last4: x.last4, print: x.fingerprint ?? null }] : [];
          return x.status === 'errored' ? [] : [{ id: x.id, kind: 'bank', last4: x.last4, print: x.fingerprint ?? null }];
        });
        return { ready: a.payouts_enabled && a.capabilities?.transfers === 'active' && !a.requirements?.currently_due?.length, places };
      }),

    startOut: ({ ref, turn, amount, to, account, place }) =>
      asked(async () => {
        if (!account || !place) throw new CompanySaid('no', 'They haven’t finished with Stripe yet.');
        const there = { stripeAccount: account };
        // Stripe forgets our keys after a day, so we look for what's already been done before doing anything.
        const moved = (await api.transfers.list({ transfer_group: ref, limit: 10 })).data.find((t) => !t.reversed);
        const sent = moved && (await api.payouts.list({ limit: 100 }, there)).data.find((p) => p.metadata?.ref === ref && p.status !== 'failed' && p.status !== 'canceled');
        if (moved && sent) return { moved: moved.id, id: sent.id };
        const transfer = moved ?? (await api.transfers.create({ amount, currency: 'usd', destination: account, transfer_group: ref, metadata: { ref } }, { idempotencyKey: `move:${ref}:${turn}` }));
        try {
          const payout = await api.payouts.create({ amount, currency: 'usd', destination: place, method: to.kind === 'card' ? 'instant' : 'standard', metadata: { ref } }, { ...there, idempotencyKey: `out:${ref}:${turn}` });
          return { moved: transfer.id, id: payout.id };
        } catch (e) {
          const why = said(e);
          // It reached their account there but can't go on to the bank, so it comes back to ours before we say no.
          if (why.kind === 'no') {
            const undone = await api.transfers.createReversal(transfer.id, { amount, metadata: { ref } }, { idempotencyKey: `unmove:${ref}:${turn}` }).catch((x: unknown) => { throw new CompanySaid('later', said(x).message); });
            const code = e instanceof Stripe.errors.StripeError ? (e.code ?? '') : '';
            throw new CompanySaid('no', cannotPay[code] ?? 'The bank couldn’t take it.', { moved: transfer.id, undone: undone.id });
          }
          // Short here only means their account hasn't got it yet, not that we've run out.
          throw why.kind === 'short' ? new CompanySaid('later', why.message) : why;
        }
      }),

    seeOut: (id, account) =>
      asked(async () => {
        const p = await api.payouts.retrieve(id, {}, account ? { stripeAccount: account } : undefined);
        if (p.status === 'paid') return { state: 'arrived', at: new Date(p.arrival_date * 1000) };
        if (p.status === 'failed' || p.status === 'canceled') return { state: 'returned', at: new Date(), why: cannotPay[p.failure_code ?? ''] ?? 'The bank said no.' };
        return { state: 'moving' };
      }),

    undoOut: ({ ref, moved, amount }) =>
      asked(async () => {
        const known = (await api.transfers.listReversals(moved, { limit: 10 })).data[0];
        return { id: (known ?? (await api.transfers.createReversal(moved, { amount, metadata: { ref } }, { idempotencyKey: `undo:${ref}` }))).id };
      }),

    seen: (since) =>
      asked(async () => {
        const kinds: Partial<Record<string, Seen['kind']>> = { charge: 'in', payment: 'in', refund: 'back', payment_refund: 'back', transfer: 'out', transfer_refund: 'undo' };
        const lines = await api.balanceTransactions.list({ created: { gte: Math.floor(since.getTime() / 1000) }, limit: 100, expand: ['data.source'] }).autoPagingToArray({ limit: 10_000 });
        // Bank money can be listed while it's still on its way, or after it failed. It only counts once it's really here.
        const landed = (l: Stripe.BalanceTransaction) => !(typeof l.source === 'object' && l.source?.object === 'charge' && l.source.status !== 'succeeded');
        return lines.filter(landed).map((l) => ({ id: idOf(l.source) ?? l.id, kind: kinds[l.type] ?? 'other', amount: Math.abs(l.amount), at: new Date(l.created * 1000) }));
      }),

    questions: (since) => asked(async () => (await api.disputes.list({ created: { gte: Math.floor(since.getTime() / 1000) }, limit: 100 }).autoPagingToArray({ limit: 1000 })).map((d) => d.id)),

    read(raw, signature) {
      let event: Stripe.Event | undefined;
      let wrong: unknown = new Error('STRIPE_WEBHOOK_SECRET isn’t set');
      for (const secret of settings.secrets) {
        try {
          event = api.webhooks.constructEvent(raw, signature, secret);
          break;
        } catch (e) {
          wrong = e;
        }
      }
      if (!event) throw wrong;
      if (event.livemode !== settings.live) return [];
      return hints(event);
    },
  };
}

/** What each message makes us look at. Anything else is none of our business. */
function hints(e: Stripe.Event): Hint[] {
  switch (e.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired':
      return e.data.object.client_reference_id ? [{ what: 'in', id: e.data.object.client_reference_id, theirs: e.data.object.id }] : [];
    case 'payment_intent.payment_failed':
      // Their page may still be open, and the next card might work. So we look, but don't take this for the answer.
      return e.data.object.metadata.ref ? [{ what: 'in', id: e.data.object.metadata.ref }] : [];
    case 'payment_intent.processing':
    case 'payment_intent.succeeded':
      return e.data.object.metadata.ref ? [{ what: 'in', id: e.data.object.metadata.ref, theirs: e.data.object.id }] : [];
    case 'refund.updated':
    case 'refund.failed':
      return [{ what: 'back', id: e.data.object.id }];
    case 'charge.dispute.created':
    case 'charge.dispute.updated':
    case 'charge.dispute.closed':
    case 'charge.dispute.funds_withdrawn':
    case 'charge.dispute.funds_reinstated':
      return [{ what: 'question', id: e.data.object.id }];
    case 'account.updated':
      return [{ what: 'payee', account: e.data.object.id }];
    case 'payout.paid':
    case 'payout.failed':
    case 'payout.canceled':
      return [{ what: 'out', id: e.data.object.id }];
    default:
      return [];
  }
}
