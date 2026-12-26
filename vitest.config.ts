import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Uploads made by tests stay away from the real ones.
  // Each file starts its own database, which is slow when they all start at once.
  test: { include: ['src/**/*.test.ts'], hookTimeout: 60_000, testTimeout: 20_000, env: { MEDIA_FOLDER: path.join(tmpdir(), 'paymenow-test-media') } },
});
