/**
 * Who's asking, as told by the host in front of us, or null when there isn't one.
 * On Render that's `cf-connecting-ip`, which its network writes over whatever the caller sent. Anywhere else it's the last
 * address in the list, because that's the one the host added and anything before it could be made up.
 */
export function visitorIp(headers: Pick<Headers, 'get'>): string | null {
  const known = process.env.RENDER ? headers.get('cf-connecting-ip')?.trim() : null;
  return known || headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || null;
}
