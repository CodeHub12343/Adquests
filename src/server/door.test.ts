import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { atTheDoor, backTo } from './door';
import { visitorIp } from './visitor';

const site = 'https://test.example';
let now = 0;
const ask = (path: string, headers: Record<string, string> = {}) => atTheDoor(new Request(site + path, { headers }), now);
const knock = (password: string, to = '/samples', headers: Record<string, string> = {}) =>
  atTheDoor(new Request(`${site}/enter`, { method: 'POST', body: new URLSearchParams({ password, to }), headers }), now);
const kept = (r: Response | null) => r!.headers.get('set-cookie')!.split(';')[0]!;

beforeEach(() => {
  now += 10 * 60_000;
  vi.stubEnv('PAYMENOW_SITE_PASSWORD', 'open sesame');
  vi.stubEnv('RENDER', '');
  vi.stubEnv('DATABASE_URL', '');
});
afterEach(() => vi.unstubAllEnvs());

describe('one password for the whole site', () => {
  it('is off when no password is set', async () => {
    vi.stubEnv('PAYMENOW_SITE_PASSWORD', '');
    expect(await ask('/admin')).toBeNull();
  });
  it('stays shut on Render when a test copy has no password', async () => {
    vi.stubEnv('PAYMENOW_SITE_PASSWORD', ' ');
    vi.stubEnv('RENDER', 'true');
    expect((await ask('/samples'))!.status).toBe(503);
    expect((await ask('/api/samples'))!.status).toBe(503);
    expect(await ask('/api/health')).toBeNull();
    vi.stubEnv('DATABASE_URL', 'postgres://real');
    expect(await ask('/')).toBeNull();
  });
  it('stops pages and the API, but not the health check or the payment company', async () => {
    const page = await ask('/admin?a=1');
    expect(page!.status).toBe(401);
    expect(await page!.text()).toContain('value="/admin?a=1"');
    expect((await ask('/api/samples'))!.status).toBe(401);
    expect(await ask('/api/health')).toBeNull();
    expect(await ask('/api/webhooks/payments')).toBeNull();
    expect((await ask('/api/healthy'))!.status).toBe(401);
  });
  it('lets the right password in and sends them where they were going', async () => {
    const r = await knock(' open sesame ');
    expect([r!.status, r!.headers.get('location')]).toEqual([303, `${site}/samples`]);
    expect(r!.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Lax; Secure/);
    expect(await ask('/admin', { cookie: `other=1; ${kept(r)}` })).toBeNull();
  });
  it('refuses a wrong password, a made-up cookie, an old one and one from before the password changed', async () => {
    expect((await knock('open sesam'))!.status).toBe(401);
    expect((await knock(''))!.status).toBe(401);
    const good = kept(await knock('open sesame'));
    const later = good.replace(/=(\d+)/, (_, n: string) => `=${Number(n) + 1}`);
    for (const cookie of [later, 'paymenow-door=', 'paymenow-door=9999999999999.abc', 'paymenow-door=x']) expect((await ask('/', { cookie }))!.status).toBe(401);
    now += 15 * 86_400_000;
    expect((await ask('/', { cookie: good }))!.status).toBe(401);
    now -= 15 * 86_400_000;
    vi.stubEnv('PAYMENOW_SITE_PASSWORD', 'another');
    expect((await ask('/', { cookie: good }))!.status).toBe(401);
  });
  it('slows guessing down, from one address and from many', async () => {
    const from = (n: number) => ({ 'x-forwarded-for': `10.0.0.${n}` });
    for (let i = 0; i < 10; i++) expect((await knock('no', '/', from(1)))!.status).toBe(401);
    expect((await knock('open sesame', '/', from(1)))!.status).toBe(429);
    expect((await knock('open sesame', '/', from(2)))!.status).toBe(303);
    for (let i = 0; i < 60; i++) await knock('no', '/', from(3 + i));
    expect((await knock('open sesame', '/', from(99)))!.status).toBe(429);
  });
  it('never sends anyone to another site or puts their words on the page', async () => {
    for (const to of ['https://bad.example', '//bad.example', '/\\bad.example', 'javascript:1', '/enter', null]) expect(backTo(to)).toBe('/');
    expect(backTo('/app/wallet?x=1')).toBe('/app/wallet?x=1');
    expect(await (await knock('no', '/"><script>x</script>'))!.text()).not.toContain('<script>');
  });
});

describe('who is asking', () => {
  const headers = new Headers({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2', 'cf-connecting-ip': '3.3.3.3' });
  it('believes Render’s own header only on Render', () => {
    expect(visitorIp(headers)).toBe('2.2.2.2');
    vi.stubEnv('RENDER', 'true');
    expect(visitorIp(headers)).toBe('3.3.3.3');
    expect(visitorIp(new Headers())).toBeNull();
  });
});
