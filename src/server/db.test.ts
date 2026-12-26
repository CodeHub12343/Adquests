import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { claim } from './db';

describe('one program at a time in a data folder', () => {
  let folder: string;
  const note = () => path.join(folder, 'in-use');
  beforeEach(() => void (folder = mkdtempSync(path.join(tmpdir(), 'paymenow-'))));
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it('turns a second program away while the first is running', () => {
    writeFileSync(note(), String(process.ppid));
    expect(() => claim(folder)).toThrow(/Another copy/);
  });

  it('opens when the first was stopped by force and its number went to another program', () => {
    writeFileSync(note(), String(process.ppid));
    const before = new Date(Date.now() - 60_000);
    utimesSync(note(), before, before);
    claim(folder)();
    expect(readFileSync(note(), 'utf8')).toBe(String(process.pid));
  });

  it('opens when the first has gone', () => {
    writeFileSync(note(), '999999999');
    claim(folder)();
    expect(readFileSync(note(), 'utf8')).toBe(String(process.pid));
  });
});
