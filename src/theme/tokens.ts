/**
 * Every colour is a CSS variable (declared in GlobalStyle), so comfort settings
 * such as "stronger contrast" can change the whole app from one place.
 */
export const palette = {
  // Solid backgrounds, from the page itself up to the lightest panel.
  deep: '#062B22',
  ground: '#0A3B2F',
  card: '#11493B',
  sheet: '#14523F',
  raised: '#1F6B56',
  // Lines and quiet marks.
  edge: '#8CC0AE',
  track: '#25594A',
  trackArc: '#2C6655',
  trackIcon: '#3A7866',
  arcIdle: '#6FA997',
  // Words.
  white: '#FFFFFF',
  textSoft: '#E1EEE8',
  textDim: '#D2E4DC',
  textMuted: '#B9D4C9',
  textFaint: '#C4DBD1',
  /** Dark words on white, marigold or coral. */
  ink: '#0B211A',
  // Marigold is money and the one main button. Nothing else.
  money: '#FFC533',
  moneySoft: '#FFD978',
  moneyDim: '#B98A1C',
  switchOn: '#A87908',
  star: '#FFC533',
  starLine: '#FFE3A1',
  // Accents.
  coral: '#FF7D5A',
  sky: '#8CCBF0',
  lilac: '#C9B3F5',
  shell: '#F4EFE4',
  /** Two more solid blocks, dark enough for white words. */
  brick: '#9C3B22',
  slate: '#2A5C86',
  // How things are going. Always beside a word or an icon.
  wrong: '#FF9FA6',
  wrongText: '#FFC4C8',
  careful: '#FFB47E',
  waiting: '#A6D7F3',
  /** Bars in charts. */
  bar: '#5BA4D8',
} as const;

type Name = keyof typeof palette;
const names = Object.keys(palette) as Name[];

export const color = Object.fromEntries(names.map((n) => [n, `var(--c-${n})`])) as Record<Name, string>;
export const colorVariables = names.map((n) => `--c-${n}: ${palette[n]};`).join('\n');

/** Flat tints that sit on any background. Also variables, so stronger contrast can swap them for solid ones. */
const surfaces = {
  fill: 'rgba(255, 255, 255, 0.11)',
  line: 'rgba(255, 255, 255, 0.3)',
  well: 'rgba(0, 0, 0, 0.26)',
  chosen: 'rgba(255, 255, 255, 0.2)',
} as const;

export const layer = { fill: 'var(--g-fill)', line: 'var(--g-line)', well: 'var(--g-well)', chosen: 'var(--g-chosen)' } as const;

export const layerVariables = Object.entries(surfaces).map(([n, value]) => `--g-${n}: ${value};`).join('\n');

/** Stronger contrast: black behind, white words and white edges. */
export const contrastVariables = [
  '--c-ground: #000;',
  ...['textSoft', 'textDim', 'textMuted', 'textFaint'].map((n) => `--c-${n}: #fff;`),
  ...['track', 'trackArc', 'trackIcon'].map((n) => `--c-${n}: #7fb8a5;`),
  ...['deep', 'card', 'sheet'].map((n) => `--c-${n}: #000;`),
  '--g-fill: #000;',
  '--g-line: #fff;',
  '--g-well: #000;',
  '--g-chosen: #1f6b56;',
].join('\n');

/** Phone screens are drawn on a 390 x 844 frame and sit in a column this wide on bigger screens. */
export const column = 430;
