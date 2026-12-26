import { describe, expect, it } from 'vitest';
import { adsFor, findAd } from '@/data/ads';
import { matched } from '@/features/ads/matching';
import { firstTerms } from '@/features/pricing/terms';
import { answer, commandFor, suggestions, type Known } from './answers';

const ella: Known = {
  member: { name: 'Ella', rank: 'Silver', interests: [{ id: 'cars', often: 2, why: '' }, { id: 'phones', often: 1, why: '' }], paused: false, friends: ['leo'] },
  ads: adsFor('Silver'),
  balance: 6450,
  left: 3550,
  checking: 300,
  score: { total: 74, skills: 2, ready: null },
  today: [],
  about: null,
  offered: [],
  terms: firstTerms,
};
const ask = (words: string, change: Partial<Known> = {}) => answer(words, { ...ella, ...change });

describe('understanding', () => {
  it.each([
    ['next ad please', 'next'],
    ['ask me another question', 'next'],
    ['I don’t like this', 'dislike'],
    ['I don\'t want this one', 'dislike'],
    ['Pay me now', 'pay'],
    ['how do I get my money out', 'pay'],
    ['How much more can I earn?', 'more'],
    ['how much do I have', 'wallet'],
    ['I want higher-paying ads', 'higher'],
    ['why am I seeing this ad', 'why'],
    ['show my wallet', 'wallet'],
    ['explain this product', 'explain'],
    ['I’m done', 'done'],
    ['invite a friend', 'friends'],
    ['hello', 'hello'],
    ['what is this', 'explain'],
    ['what is the weather', 'none'],
    ['sing me a song about rain', 'none'],
  ])('%s', (words, command) => {
    expect(commandFor(words, [])).toBe(command);
  });

  it('answers every suggestion with something other than "I can’t help"', () => {
    for (const s of suggestions) expect(ask(s.words).say).not.toContain('can’t help');
  });
});

describe('answers', () => {
  it('use the person’s own money', () => {
    expect(ask('Show my wallet')).toMatchObject({ say: 'You have $64.50. You’re $35.50 away from your first withdrawal.', card: { text: '$3.00 more is being checked' } });
    expect(ask('Pay me now').say).toContain('The bank opens at $100');
    expect(ask('Pay me now', { balance: 11_250, left: 0 }).card).toMatchObject({ title: 'Take money out', to: '/app/wallet/withdrawals' });
  });

  it('find ads by topic, best paid first', () => {
    expect(ask('Find car ads')).toMatchObject({ say: 'Two car ads are open for you. This one pays the most.', card: { title: 'Orsa One' } });
    expect(ask('travel ads under 10 seconds').say).toBe('No travel ads like that right now.');
    expect(ask('Strido').card.title).toBe('Strido');
  });

  it('never repeat an ad until all of them have been offered', () => {
    const offered: string[] = [];
    for (const _ of ella.ads) offered.push(ask('next ad', { offered }).ad!.id);
    expect(new Set(offered).size).toBe(ella.ads.length);
    expect(offered).toEqual(matched(ella.ads, ella.member).map((a) => a.id));
  });

  it('take "this" to mean the ad being talked about', () => {
    const about = findAd('fizzle')!;
    expect(ask('I don’t like this', { about }).disliked?.id).toBe('fizzle');
    expect(ask('explain this product', { about }).card.to).toBe('/app/advertisements/fizzle');
    expect(ask('explain Nubo', { about }).card.to).toBe('/app/advertisements/nubo');
  });

  it('tell the truth about the next rank', () => {
    expect(ask('higher-paying ads').say).toBe('Gold ads pay $10 to $25. You’re 6 points away.');
    expect(ask('higher-paying ads', { score: { total: 80, skills: 2, ready: 'Gold' } }).card.title).toBe('Open Gold');
    expect(ask('higher-paying ads', { member: { ...ella.member, rank: 'Diamond' } }).say).toContain('top rank');
  });

  it('don’t offer ads during a break', () => {
    const member = { ...ella.member, paused: true };
    for (const s of ['next ad', 'find car ads', 'hello', 'something odd']) expect(ask(s, { member }).card.to).not.toContain('advertisements');
    expect(ask('show my wallet', { member }).say).toContain('$64.50');
  });
});
