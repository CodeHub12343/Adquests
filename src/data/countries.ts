/** SAMPLE: which countries are open is still to be decided. Only the first has ads running. */
export const countries = [
  { name: 'United States', open: true, the: true },
  { name: 'Canada' },
  { name: 'United Kingdom', the: true },
  { name: 'Ghana' },
  { name: 'Kenya' },
  { name: 'South Africa' },
  { name: 'India' },
  { name: 'Germany' },
  { name: 'France' },
  { name: 'Spain' },
  { name: 'Brazil' },
  { name: 'Mexico' },
  { name: 'Australia' },
  { name: 'Philippines', the: true },
] as const satisfies readonly { name: string; open?: boolean; the?: boolean }[];

export type Country = { name: string; open?: boolean; the?: boolean };

export const countryList: readonly Country[] = countries;

export const inCountry = ({ name, the }: Country) => (the ? `the ${name}` : name);
