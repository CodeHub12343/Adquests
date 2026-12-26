import type { ArtName } from '@/components/Art';

/** The colours someone can give their own planet. */
export const planets = [
  { id: 'green', name: 'Green', dot: '#1B6B55', art: 'planet' },
  { id: 'blue', name: 'Blue', dot: '#2C6E9B', art: 'moonAzure' },
  { id: 'violet', name: 'Lilac', dot: '#6A55B0', art: 'moonViolet' },
  { id: 'pink', name: 'Pink', dot: '#B03A66', art: 'moonPink' },
  { id: 'amber', name: 'Amber', dot: '#9A6300', art: 'moonAmber' },
] as const satisfies readonly { id: string; name: string; dot: string; art: ArtName }[];

export type PlanetId = (typeof planets)[number]['id'];

export const isPlanetId = (value: unknown): value is PlanetId => planets.some((p) => p.id === value);

export const planetById = (id: PlanetId) => planets.find((p) => p.id === id)!;
