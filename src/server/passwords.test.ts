import { afterEach, expect, it, vi } from 'vitest';
import { hashPassword, isPassword } from './passwords';

afterEach(() => vi.unstubAllEnvs());

it.each(['on', 'off'])('checks passwords the same way whether they take turns or not (test mode %s)', async (mode) => {
  vi.stubEnv('PAYMENOW_DEMO', mode);
  const [a, b] = await Promise.all([hashPassword('green river lamp'), hashPassword('green river lamp')]);
  expect(a).not.toBe(b);
  // One made with settings that can't work fails by itself, and the ones after it still get their turn.
  const answers = await Promise.allSettled([isPassword('green river lamp', a), isPassword('x', 'scrypt$1$0$0$AA==$AA=='), isPassword('green river lamb', a), isPassword('green river lamp', b), isPassword('green river lamp', null)]);
  expect(answers.map((x) => (x.status === 'fulfilled' ? x.value : 'failed'))).toEqual([true, 'failed', false, true, false]);
});
