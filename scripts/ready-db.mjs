// Makes an empty database while the app is being built. Making one takes about 730 MB of memory and opening one takes about
// 270 MB, so a small test server can't make its own. The app copies this one the first time it starts (`src/server/db.ts`).
import { rmSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

rmSync('.ready-db', { recursive: true, force: true });
const db = await PGlite.create('.ready-db');
await db.query('select 1');
await db.close();
console.log('An empty test database is ready.');
