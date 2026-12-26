/** Something the person can understand and act on. Anything else that goes wrong is shown as "our side". */
export class Refused extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

const bad = (message = 'Something in that doesn’t look right.') => new Refused(400, message);

export type Body = Record<string, unknown>;

/** Reads text someone sent: trimmed, with a length limit, and no control characters. */
export function text(value: unknown, most: number, message?: string, least = 0): string {
  if (typeof value !== 'string') throw bad(message);
  const clean = value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
  if (clean.length > most || clean.length < least) throw bad(message);
  return clean;
}

export function yes(value: unknown): boolean {
  if (typeof value !== 'boolean') throw bad();
  return value;
}

export function oneOf<T extends string>(value: unknown, all: readonly T[], message?: string): T {
  if (!all.includes(value as T)) throw bad(message);
  return value as T;
}

export function list(value: unknown, most: number): unknown[] {
  if (!Array.isArray(value) || value.length > most) throw bad();
  return value;
}

export const isId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
