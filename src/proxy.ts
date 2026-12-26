import { NextResponse, type NextRequest } from 'next/server';

/**
 * Only scripts we sent can run on our pages, and pages can only talk to us. So even if someone found a way to put their
 * own code on a page, it wouldn't start, and it would have nowhere to send anything.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const editing = process.env.NODE_ENV === 'development';
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${editing ? " 'unsafe-eval'" : ''}`,
    // Styles are written on elements all over the app, such as the size of each picture.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "media-src 'self' blob:",
    `connect-src 'self'${editing ? ' ws:' : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // Nobody else's page can put ours in a frame and trick people into tapping it.
    "frame-ancestors 'self'",
  ].join('; ');

  const headers = new Headers(request.headers);
  headers.set('content-security-policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', policy);
  return response;
}

// Files and the API don't run scripts, and an uploaded file has a stricter policy of its own.
export const config = { matcher: ['/((?!api/|_next/static|_next/image|art/|.*\\.(?:webp|png|svg|ico|woff2)$).*)'] };
