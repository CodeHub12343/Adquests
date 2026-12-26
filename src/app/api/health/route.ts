import { getDb } from '@/server/db';

/** For the hosting company to ask whether the app is up. It says nothing else, because anyone can ask. */
export async function GET() {
  try {
    await (await getDb()).query('select 1');
    return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false }, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
