import { after } from 'next/server';
import { getDb } from '@/server/db';
import { payCompany } from '@/server/pay/company';
import { hear } from '@/server/pay/rounds';

const biggest = 512 * 1024;
const no = (status: number) => new Response(null, { status });

/** The only address another company may write to. A message counts for nothing unless they signed it. */
export async function POST(req: Request) {
  const db = await getDb();
  const company = payCompany(db, new Date());
  const signature = req.headers.get('stripe-signature');
  if (!company || company.acted || !signature) return no(404);
  if (Number(req.headers.get('content-length') ?? 0) > biggest) return no(413);
  const raw = await req.text();
  if (raw.length > biggest) return no(413);
  let hints;
  try {
    hints = company.read(raw, signature);
  } catch {
    return no(400);
  }
  // They want an answer straight away. If looking goes wrong, the next round looks again.
  after(async () => {
    for (const hint of hints) await hear(db, company, hint, new Date()).catch(console.error);
  });
  return no(200);
}
