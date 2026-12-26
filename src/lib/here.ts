import { isObject } from './isObject';
import { savedState, type Owner } from './savedState';

type Who = { id: string; name: string } | null;
export type Here = { person: Who; business: Who };

const isWho = (w: unknown) => w === null || (isObject(w) && typeof w.id === 'string' && typeof w.name === 'string');

/**
 * Who used this browser last. It only decides which saved records to show, and opens nothing: the server asks for the
 * sign-in cookie every time.
 */
const here = savedState<Here>({
  key: 'paymenow.here.v1',
  area: 'local',
  initial: { person: null, business: null },
  parse: (saved) => (isObject(saved) && isWho(saved.person) && isWho(saved.business) ? (saved as Here) : null),
});

export const useHere = here.use;
export const getHere = here.get;
export const setHere = (part: Partial<Here>) => here.update((h) => ({ ...h, ...part }));

export const ofPerson: Owner = { id: () => here.get().person?.id ?? null, subscribe: here.subscribe };
export const ofBusiness: Owner = { id: () => here.get().business?.id ?? null, subscribe: here.subscribe };
