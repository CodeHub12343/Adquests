import type { Company } from './company';

/**
 * SAMPLE: stands in for the AI company on this computer. It follows fixed rules, each written next to the job it's for, so
 * everything around it can be tried without paying anyone. What it "costs" is a guess at what the real thing would.
 */
const guess = (text: string) => Math.ceil(text.length / 4);

export const pretend: Company = {
  name: 'Nobody yet',
  model: 'pretend',
  acted: true,
  worst: (q) => Math.ceil((guess(q.system + q.words) + 400) * 4 + q.most * 20),
  async ask(q) {
    const data = q.pretend();
    return { ok: true, data, cost: Math.ceil((guess(q.system + q.words) + 400) * 4 + (guess(JSON.stringify(data)) + 150) * 20) };
  },
};
