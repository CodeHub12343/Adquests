import { describe, expect, it } from 'vitest';
import { ads, adsFor } from '@/data/ads';
import { worlds } from '@/data/worlds';
import { highestPay, matched } from '@/features/ads/matching';
import { bigPay, nearest, neighbour, placesFor, searchFor } from './map';
import { search, understand, without } from './search';

const names = (sentence: string) => understand(sentence, ads).map((t) => t.name);
const found = (sentence: string) => highestPay(search(ads, understand(sentence, ads))).map((a) => a.id);

describe('search', () => {
  it.each([
    ['Phone or car ads over $3', ['Cars', 'Phones', '$3 and up'], ['orsa-one', 'nubo', 'kiva']],
    ['cars under $3', ['Cars', 'Up to $3'], ['volta-mini']],
    ['quick food', ['Food', 'Under 30s'], ['zuma', 'fizzle']],
    ['Travel ads under 10 seconds', ['Travel', 'Under 10s'], []],
    ['at least 5 dollars, up to 45 seconds', ['$5 and up', 'Up to 45s'], ['nubo', 'wayfar', 'dune']],
    ['mira skin', ['Mira Skin'], ['mira-skin']],
    ['ads over 45 seconds', ['Over 45s'], ['orsa-one', 'halden']],
  ])('%s', (sentence, tags, ids) => {
    expect(names(sentence)).toEqual(tags);
    expect(found(sentence)).toEqual(ids);
  });

  it('shows everything when nothing was understood', () => {
    expect(names('something nice (please)')).toEqual([]);
    expect(found('')).toHaveLength(ads.length);
  });

  it.each([
    ['Phone or car ads over $3', 'Cars', 'Phone ads over $3'],
    ['Phone or car ads over $3', 'Phones', 'car ads over $3'],
    ['Phone or car ads over $3', '$3 and up', 'Phone or car ads'],
    ['shoes and drinks', 'Food', 'shoes'],
  ])('%s without %s', (sentence, name, left) => {
    const tag = understand(sentence, ads).find((t) => t.name === name)!;
    expect(without(sentence, tag)).toBe(left);
    expect(names(left)).not.toContain(name);
  });
});

describe('the map', () => {
  it('counts every ad once', () => {
    const places = placesFor(ads, { quick: false, big: false }, 500);
    expect(places.reduce((n, p) => n + p.count, 0)).toBe(ads.length);
    expect(places.every((p) => p.count > 0)).toBe(true);
  });

  it('opens a search that finds exactly the ads it counted', () => {
    for (const rank of ['Explorer', 'Bronze', 'Silver'] as const)
      for (const quick of [true, false])
        for (const big of [true, false])
          for (const p of placesFor(adsFor(rank), { quick, big }, bigPay(rank)))
            expect(search(adsFor(rank), understand(searchFor(p, { quick, big }, bigPay(rank)), adsFor(rank)))).toHaveLength(p.count);
  });

  it('can reach every world with the arrow keys', () => {
    const seen = new Set([0]);
    for (const from of seen) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) seen.add(neighbour(from, dx, dy));
    expect(seen.size).toBe(worlds.length);
  });

  it('settles on the closest world', () => {
    expect(worlds[nearest({ x: 150, y: -50 })]!.id).toBe('tech');
  });
});

describe('matching', () => {
  it('puts what someone likes first and what they skip last', () => {
    const order = matched(ads, { interests: [{ id: 'food', often: 2, why: '' }, { id: 'cars', often: 0, why: '' }] }).map((a) => a.id);
    expect(order.slice(0, 2)).toEqual(['zuma', 'fizzle']);
    expect(order.slice(-2)).toEqual(['orsa-one', 'volta-mini']);
  });
});
