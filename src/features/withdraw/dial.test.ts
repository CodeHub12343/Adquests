import { describe, expect, it } from 'vitest';
import { nudge, snap, stepFor } from './dial';

describe('amount dial', () => {
  it('moves in 50 cent marks, as designed', () => {
    expect(snap(10_020, 10_000, 11_250)).toBe(10_000);
    expect(snap(10_030, 10_000, 11_250)).toBe(10_050);
    expect(nudge(10_050, -1, 10_000, 11_250)).toBe(10_000);
  });

  it('can always reach every last cent', () => {
    expect(snap(11_237, 10_000, 11_237)).toBe(11_237);
    expect(snap(11_225, 10_000, 11_237)).toBe(11_237);
    expect(nudge(11_200, 1, 10_000, 11_237)).toBe(11_237);
    expect(nudge(11_237, -1, 10_000, 11_237)).toBe(11_200);
  });

  it('never leaves the range', () => {
    expect([snap(1, 10_000, 11_250), snap(99_999, 10_000, 11_250), nudge(11_250, 1, 10_000, 11_250), nudge(10_000, -1, 10_000, 11_250)]).toEqual([10_000, 11_250, 11_250, 10_000]);
    expect(snap(10_000, 10_000, 10_000)).toBe(10_000);
  });

  it('uses bigger marks for bigger balances', () => {
    expect([1250, 5000, 90_000].map((range) => stepFor(500, 500 + range))).toEqual([50, 100, 500]);
  });

  it('only ever lands on whole cents', () => {
    for (let v = 9_990; v < 11_260; v += 0.7) expect(Number.isInteger(snap(v, 10_000, 11_237))).toBe(true);
  });
});
