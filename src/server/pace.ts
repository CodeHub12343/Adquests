type Count = { from: number; n: number };
const minute = 60_000;
const kept = globalThis as { paymenowPace?: Map<string, Count> };

/** Counts requests in the last minute, in this copy of the app. False means too many. */
export function slowDown(who: string, most: number, now: number): boolean {
  const all = (kept.paymenowPace ??= new Map());
  const c = all.get(who);
  if (!c || now - c.from >= minute) {
    // Old ones are cleared now and then, so a flood of made-up callers can't fill the memory.
    if (all.size > 10_000) for (const [k, v] of all) if (now - v.from >= minute || all.size > 50_000) all.delete(k);
    all.set(who, { from: now, n: 1 });
    return true;
  }
  c.n += 1;
  return c.n <= most;
}
