import { getDb } from '@/server/db';
import { needPerson, personToken, pieceRoute, staffToken } from '@/server/http';
import { maySee, rangeOf, takePiece } from '@/server/media';
import { isThere, readPart } from '@/server/mediaFiles';
import { readSession, readStaffSession } from '@/server/sessions';

type Context = { params: Promise<{ id: string }> };

/** Takes one piece of a file. */
export const POST = (req: Request, { params }: Context) =>
  pieceRoute(req, async ({ db, bytes, now }) => {
    const { userId } = await needPerson(db, now);
    return takePiece(db, userId, (await params).id, Number(new URL(req.url).searchParams.get('from') ?? NaN), bytes, now);
  });

/** Plays a file, a part at a time, to someone who's allowed to see it. */
export async function GET(req: Request, { params }: Context) {
  const { id } = await params;
  const db = await getDb();
  const now = new Date();
  const [person, staff] = [await readSession(db, await personToken(), now), await readStaffSession(db, await staffToken(), now, false)];
  const m = await maySee(db, id, { user: person?.userId, staff: staff ?? undefined });
  if (!m || !(await isThere(id))) return new Response('That isn’t here.', { status: 404, headers: { 'cache-control': 'no-store' } });
  const headers: Record<string, string> = {
    'content-type': m.type,
    'accept-ranges': 'bytes',
    'content-disposition': 'inline',
    // Only this person's browser may keep a copy, and only for a while.
    'cache-control': 'private, max-age=600',
    // Opened on its own, the file can't run anything or reach anywhere.
    'content-security-policy': "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'; sandbox",
    'cross-origin-resource-policy': 'same-origin',
  };
  const range = rangeOf(req.headers.get('range'), m.size);
  if (range === 'bad') return new Response(null, { status: 416, headers: { ...headers, 'content-range': `bytes */${m.size}` } });
  const { start, end } = range ?? { start: 0, end: m.size - 1 };
  return new Response(readPart(id, start, end), {
    status: range ? 206 : 200,
    headers: { ...headers, 'content-length': String(end - start + 1), ...(range && { 'content-range': `bytes ${start}-${end}/${m.size}` }) },
  });
}
