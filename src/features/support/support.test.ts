import { describe, expect, it } from 'vitest';
import { firstTerms } from '@/features/pricing/terms';
import { commonQuestions, searchHelp } from './answers';
import { titleFor } from './threads';

describe('help', () => {
  it('answers with the person’s own next rank', () => {
    const at = (rank: 'Silver' | 'Gold' | 'Diamond') => commonQuestions(rank, firstTerms)[3]!;
    expect(at('Silver')).toEqual({ q: 'How do I reach Gold?', a: 'Get your score to 80. Proving a skill is the quickest way.' });
    expect(at('Gold').a).toContain('prove one skill');
    expect(at('Diamond').q).toBe('What comes after Diamond?');
  });

  it('searches questions and answers', () => {
    const list = commonQuestions('Silver', firstTerms);
    expect(searchHelp(list, '')).toHaveLength(list.length);
    expect(searchHelp(list, 'brands ID').map((x) => x.q)).toEqual(['Is my ID shown to brands?']);
    expect(searchHelp(list, 'giraffe')).toEqual([]);
  });

  it('titles a message with its first words', () => {
    expect(titleFor('  Where is\nmy money? ')).toBe('Where is my money?');
    expect(titleFor('The video stopped halfway through and then nothing happened at all')).toBe('The video stopped halfway through…');
  });
});
