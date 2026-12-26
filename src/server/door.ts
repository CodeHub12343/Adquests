import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { brand } from '@/lib/brand';
import { slowDown } from './pace';
import { visitorIp } from './visitor';

/**
 * One password for the whole site, for showing a test copy to a client. It's off unless PAYMENOW_SITE_PASSWORD is set.
 * A test copy shows staff codes on the screen, so one that's online without a password stays shut instead of open.
 */
const cookie = 'paymenow-door';
const enter = '/enter';
const days = 14;

const password = () => process.env.PAYMENOW_SITE_PASSWORD?.trim() ?? '';
const shut = () => !password() && !!process.env.RENDER && !process.env.DATABASE_URL;

const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
/** What a browser keeps. It ends after two weeks, or as soon as the password changes. */
const seal = (until: number) => `${until}.${createHmac('sha256', password()).update(`door:${until}`).digest('hex')}`;

function mayPass(kept: string | undefined, now: number) {
  const until = Number(kept?.split('.')[0]);
  return !!kept && Number.isSafeInteger(until) && until > now && same(kept, seal(until));
}

const cookieIn = (req: Request) =>
  req.headers.get('cookie')?.split(/;\s*/).find((c) => c.startsWith(`${cookie}=`))?.slice(cookie.length + 1);

/** Only somewhere on this site, never another one. */
export const backTo = (to: unknown) => (typeof to === 'string' && /^\/(?![/\\])[^\\\s]*$/.test(to) && !to.startsWith(enter) ? to : '/');

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const base = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };

function page(to: string, trouble: string, status: number) {
  const form = `<form method="post" action="${enter}"><input type="hidden" name="to" value="${escape(to)}">
<label for="p">Password</label><input id="p" name="password" type="password" autocomplete="current-password" required autofocus${trouble ? ' aria-invalid="true" aria-describedby="t"' : ''}>
${trouble ? `<p id="t" class="t" role="alert">${trouble}</p>` : ''}<button>Come in</button></form>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="theme-color" content="#0A3B2F"><title>Private preview | ${brand}</title><link rel="icon" href="data:,"><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px;background:#0A3B2F;color:#fff;font:17px/1.5 "Exo 2",system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:100%;max-width:380px}.b{font-weight:800;font-style:italic;font-size:22px;letter-spacing:-.02em}.b i{color:#8CCBF0}
h1{margin:28px 0 8px;font-size:40px;line-height:1.05;letter-spacing:-.03em;font-weight:800}p{margin:0;color:#CFE3DA}form{margin-top:28px;display:grid;gap:10px}
label{font-weight:600}input[type=password]{width:100%;height:54px;padding:0 18px;border:2px solid #5E9A86;border-radius:16px;background:#062B22;color:#fff;font:inherit}
input[aria-invalid]{border-color:#FF7D5A}button{height:54px;border:0;border-radius:27px;background:#FFC533;color:#0B211A;font:inherit;font-weight:700;cursor:pointer}
input:focus-visible,button:focus-visible{outline:3px solid #fff;outline-offset:3px}.t{color:#FFB39E}</style></head><body><main><div class="b">Ad<i>Quests</i></div>
<h1>${shut() ? 'Not open yet' : 'Private preview'}</h1><p>${shut() ? 'This test copy needs a password before anyone can see it. Set PAYMENOW_SITE_PASSWORD on the host.' : 'Type the password you were given to look around. The people and money inside are samples.'}</p>${shut() ? '' : form}</main></body></html>`;
  return new Response(html, {
    status,
    headers: { ...base, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" },
  });
}

/** Next only takes whole addresses here. It sends browsers just the path when it's this site, so a host in between can't confuse it. */
const sendTo = (req: Request, to: string, more: Record<string, string> = {}) => new Response(null, { status: 303, headers: { ...base, location: new URL(to, req.url).href, ...more } });

async function knock(req: Request, now: number) {
  const form = await req.formData().catch(() => null);
  const to = backTo(form?.get('to'));
  const said = form?.get('password');
  // Ten tries a minute each, and sixty for everyone together, so many addresses can't share the guessing.
  if (!slowDown(`door:${visitorIp(req.headers) ?? 'all'}`, 10, now) || !slowDown('door', 60, now)) return page(to, 'That’s a lot of tries. Wait a minute, then try again.', 429);
  if (typeof said !== 'string' || !same(said.trim(), password())) return page(to, 'That’s not the password. Check it and try again.', 401);
  const life = days * 86_400;
  const https = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() === 'https' || new URL(req.url).protocol === 'https:';
  return sendTo(req, to, { 'set-cookie': `${cookie}=${seal(now + life * 1000)}; Path=/; Max-Age=${life}; HttpOnly; SameSite=Lax${https ? '; Secure' : ''}` });
}

export const guarded = () => !!password() || shut();

/** What to answer instead of the page, or null when they may go on. */
export async function atTheDoor(req: Request, now = Date.now()): Promise<Response | null> {
  if (!guarded()) return null;
  const { pathname, search } = new URL(req.url);
  // The host asks whether we're up, and the payment company proves who it is by itself.
  if (pathname === '/api/health' || pathname.startsWith('/api/webhooks/')) return null;
  if (shut()) return pathname.startsWith('/api/') ? Response.json({ message: 'This copy isn’t open yet.' }, { status: 503, headers: base }) : page('/', '', 503);
  if (pathname === enter && req.method === 'POST') return knock(req, now);
  if (mayPass(cookieIn(req), now)) return pathname === enter ? sendTo(req, '/') : null;
  if (pathname.startsWith('/api/')) return Response.json({ message: 'Reload the page and type the password again.' }, { status: 401, headers: base });
  return page(backTo(pathname + search), '', 401);
}
