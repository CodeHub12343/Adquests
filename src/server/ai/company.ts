import Anthropic from '@anthropic-ai/sdk';
import { isDemo } from '../demo';
import { pretend } from './pretend';

/** Millionths of a dollar. One answer often costs less than a cent. */
export type Micros = number;

export type Ask = {
  /** Our own instructions. Nothing anyone else wrote goes in here. */
  system: string;
  /** What it's about, with other people's words in tags. */
  words: string;
  /** The shape of the answer, as a JSON schema. */
  shape: Record<string, unknown>;
  /** The most it may write, thinking included. */
  most: number;
  effort: 'low' | 'medium';
  /** How many seconds we'll wait. */
  wait: number;
  /** SAMPLE: the answer on a computer with no AI company connected. */
  pretend: () => unknown;
};

/** `cost` is null when we can't tell what we were charged, so it counts as the most it could have been. */
export type Reply = { ok: true; data: unknown; cost: Micros | null } | { ok: false; why: string; cost: Micros | null };

export type Company = { name: string; model: string; /** Nobody real is being asked. */ acted: boolean; worst: (q: Ask) => Micros; ask: (q: Ask) => Promise<Reply> };

type Price = { in: number; out: number };
/** Dollars for a million tokens, which is the same as millionths of a dollar for one. From Claude's pricing page in December 2026. */
const prices: Record<string, Price> = {
  'claude-opus-5-6': { in: 4, out: 20 },
  'claude-opus-5-5': { in: 4, out: 20 },
  'claude-opus-5': { in: 5, out: 25 },
  'claude-opus-4-8': { in: 5, out: 25 },
  'claude-sonnet-5-6': { in: 2, out: 10 },
  'claude-sonnet-5-5': { in: 2, out: 10 },
  'claude-sonnet-5': { in: 2, out: 10 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5 },
};
/** One we haven't got a price for counts as the dearest there is. */
const dearest: Price = { in: 10, out: 50 };
const priceOf = (model: string | null) => (model ? (prices[model] ?? dearest) : dearest);

/** No token is shorter than a byte, so this can only guess too high. The extra is what the company adds around our words. */
const mostTokens = (text: string) => Buffer.byteLength(text) + 1500;

export function worstCost(model: string, q: Ask, tries: number): Micros {
  const tokens = mostTokens(q.system + q.words + JSON.stringify(q.shape));
  const once = (p: Price) => tokens * p.in * 1.25 + q.most * p.out;
  // If the first model won't answer, another one is asked, and both are charged.
  return Math.ceil((once(priceOf(model)) + (canFallBack(model) ? once({ in: 5, out: 25 }) : 0)) * tries);
}

type Used = { input_tokens: number; output_tokens: number; cache_creation_input_tokens: number | null; cache_read_input_tokens: number | null };
const costOf = (u: Used, model: string | null): Micros => {
  const p = priceOf(model);
  return (u.input_tokens + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0)) * p.in + u.output_tokens * p.out;
};

/** What a reply really cost. When a second model stepped in, each one is charged at its own price. */
function chargeFor(m: Anthropic.Beta.BetaMessage): Micros {
  const each = (m.usage.iterations ?? []).flatMap((i) => (i.type === 'message' || i.type === 'fallback_message' ? [costOf(i, i.model)] : []));
  return Math.ceil(each.length ? each.reduce((a, b) => a + b, 0) : costOf(m.usage, m.model));
}

const firstModel = 'claude-opus-5-6';
/** The small models have nobody to pass a question on to. */
const canFallBack = (model: string) => !model.includes('haiku');

const tries = 2;

function claude(): Company {
  const model = process.env.PAYMENOW_AI_MODEL?.trim() || firstModel;
  // We count tries ourselves, so each one is in the limit.
  const client = new Anthropic({ maxRetries: 0 });

  const once = async (q: Ask): Promise<Reply> => {
    const m = await client.beta.messages.create(
      {
        model,
        max_tokens: q.most,
        system: q.system,
        messages: [{ role: 'user', content: q.words }],
        output_config: { effort: q.effort, format: { type: 'json_schema', schema: q.shape } },
        ...(canFallBack(model) && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
      },
      { timeout: q.wait * 1000 },
    );
    const cost = chargeFor(m);
    // Anything else means the answer is missing, cut short or the wrong shape, and none of it can be trusted.
    if (m.stop_reason !== 'end_turn') return { ok: false, why: m.stop_reason ?? 'no answer', cost };
    const text = m.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    try {
      return { ok: true, data: JSON.parse(text), cost };
    } catch {
      return { ok: false, why: 'not readable', cost };
    }
  };

  return {
    name: 'Claude',
    model,
    acted: false,
    worst: (q) => worstCost(model, q, tries),
    async ask(q) {
      for (let n = 1; ; n++) {
        try {
          return await once(q);
        } catch (e) {
          // A reply with an error in it isn't charged for. A line that went dead might have been.
          const status = e instanceof Anthropic.APIError ? e.status : undefined;
          const busy = status === 429 || (status !== undefined && status >= 500);
          if (busy && n < tries) {
            await new Promise((r) => setTimeout(r, 600));
            continue;
          }
          console.error(`The AI company said no: ${status ?? (e instanceof Error ? e.name : 'unknown')}`);
          return { ok: false, why: status ? `error ${status}` : 'no connection', cost: status ? 0 : null };
        }
      }
    },
  };
}

let real: { key: string; company: Company } | null = null;

/**
 * Who answers. Asking for a real company takes a clear "yes" in the settings, because every answer costs money.
 * Without one, this computer acts it out, and a hosted copy has no AI and says so.
 */
export function company(): Company | null {
  if (process.env.PAYMENOW_AI !== 'claude') return isDemo() ? pretend : null;
  const key = [process.env.PAYMENOW_AI_MODEL, process.env.ANTHROPIC_API_KEY, process.env.ANTHROPIC_BASE_URL].join('|');
  if (real?.key !== key) real = { key, company: claude() };
  return real.company;
}
