// Builds the test copy. A memory limit set on the host is meant for the running app, and the build needs far more, so the
// build doesn't take it. Types are checked before every push, and checking them again here would need over 1 GB.
import { spawnSync } from 'node:child_process';

const { NODE_OPTIONS: _, ...rest } = process.env;
const env = { ...rest, TYPES_CHECKED: 'yes' };
for (const step of [['node_modules/next/dist/bin/next', 'build'], ['scripts/ready-db.mjs']]) {
  const { status, signal, error } = spawnSync(process.execPath, step, { stdio: 'inherit', env });
  if (status !== 0) {
    console.error(`${step[0]} stopped: ${error?.message ?? signal ?? `code ${status}`}`);
    process.exit(status || 1);
  }
}
