import type { ArtName } from '@/components/Art';

/** The planets on the Explore map. `search` is how a world reads as a search tag, `noun` goes before "ads". */
export const worlds = [
  { id: 'cars', name: 'Cars', search: 'Cars', noun: 'car', art: 'moonRed', product: 'car', x: 0, y: 0 },
  { id: 'tech', name: 'Tech', search: 'Phones', noun: 'phone', art: 'moonTeal', product: 'device', x: 176, y: -62 },
  { id: 'music', name: 'Music', search: 'Music', noun: 'music', art: 'moonGreen', product: 'phones', x: 44, y: -188 },
  { id: 'style', name: 'Style', search: 'Style', noun: 'style', art: 'moonViolet', product: 'shoe', x: -160, y: -96 },
  { id: 'food', name: 'Food', search: 'Food', noun: 'food', art: 'moonAmber', product: 'can', x: -138, y: 92 },
  { id: 'beauty', name: 'Beauty', search: 'Beauty', noun: 'beauty', art: 'moonPink', product: 'bottle', x: 48, y: 176 },
  { id: 'travel', name: 'Travel', search: 'Travel', noun: 'travel', art: 'moonAzure', product: 'pin', x: 214, y: 116 },
  { id: 'games', name: 'Games', search: 'Games', noun: 'game', art: 'moonMagenta', product: 'rocket', x: -316, y: 14 },
  { id: 'money', name: 'Money', search: 'Money', noun: 'money', art: 'moonLime', product: 'bank', x: 214, y: -232 },
  { id: 'home', name: 'Home', search: 'Home', noun: 'home', art: 'moonCopper', product: 'lock', x: -106, y: 256 },
] as const satisfies readonly { id: string; name: string; search: string; noun: string; art: ArtName; product: ArtName; x: number; y: number }[];

export type World = (typeof worlds)[number];
export type WorldId = World['id'];

export const worldById = (id: WorldId) => worlds.find((w) => w.id === id)!;
