import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { startFrom } from './db';

let dir = '';
const at = (...p: string[]) => path.join(dir, ...p);
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'ready-'));
  mkdirSync(at('ready'));
  writeFileSync(at('ready', 'a'), 'new');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it('copies the ready-made database once, and never over one that’s in use', () => {
  mkdirSync(at('home-copying'));
  writeFileSync(at('home-copying', 'half'), 'cut short');
  startFrom(at('ready'), at('home'));
  expect(readFileSync(at('home', 'a'), 'utf8')).toBe('new');
  expect([existsSync(at('home', 'half')), existsSync(at('home-copying'))]).toEqual([false, false]);
  writeFileSync(at('home', 'a'), 'someone’s money');
  startFrom(at('ready'), at('home'));
  expect(readFileSync(at('home', 'a'), 'utf8')).toBe('someone’s money');
});
it('does nothing when the build made none', () => {
  startFrom(at('nothing'), at('home'));
  expect(existsSync(at('home'))).toBe(false);
});
