import type { Caption } from './types';

export const mostCaptions = 60;
export const longestCaption = 120;

const stamp = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->/;

/** Reads the two usual kinds of caption file, SRT and VTT. Null when it isn't one. */
export function readCaptions(file: string): Caption[] | null {
  const lines: Caption[] = [];
  for (const block of file.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    const rows = block.split('\n');
    const at = rows.findIndex((row) => stamp.test(row));
    if (at < 0) continue;
    const [, hours = '0', minutes, seconds, part] = rows[at]!.match(stamp)!;
    const text = rows.slice(at + 1).join(' ').replace(/<[^>]*>|\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim();
    if (text) lines.push({ at: Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds) + Number(part!.padEnd(3, '0')) / 1000, text: text.slice(0, longestCaption) });
  }
  const inTime = lines.filter((l) => l.at <= 61).map((l) => ({ ...l, at: Math.round(l.at * 10) / 10 }));
  return inTime.length ? inOrder(inTime).slice(0, mostCaptions) : null;
}

export const inOrder = (lines: readonly Caption[]) => [...lines].sort((a, b) => a.at - b.at);

/** The words on screen at one moment. */
export const captionAt = (lines: readonly Caption[], seconds: number) => lines.findLast((l) => l.at <= seconds)?.text ?? '';
