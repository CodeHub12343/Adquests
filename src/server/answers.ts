import { practiceAnswers } from '@/data/practiceAnswers';

/** SAMPLE: the right answers. They stay on the server, so nobody can read them out of the app. */
export const rightAnswers: Readonly<Record<string, string>> = {
  ...practiceAnswers,
  'volta-mini': 'half',
  kiva: '256',
  dune: 'sand',
  zuma: 'sugar',
  lune: '6',
  wayfar: 'day',
  blip: '90',
  halden: 'change',
};
