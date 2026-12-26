'use client';

import { createGlobalStyle } from 'styled-components';
import { color, colorVariables, contrastVariables, layerVariables } from './tokens';

const still = (within: string) => `
  ${within}*:not([data-pose]), ${within}*::before, ${within}*::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
  ${within}[data-pose] { animation-play-state: paused !important; }
`;

export const GlobalStyle = createGlobalStyle`
  :root {
    ${colorVariables}
    ${layerVariables}
    color-scheme: dark;
  }

  *, *::before, *::after { box-sizing: border-box; }

  html {
    background: ${color.ground};
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
  }

  /* The comfort settings, set by ComfortSync. */
  :root[data-big-text] { font-size: 118%; --bigger: 1.18; }
  :root[data-contrast] { ${contrastVariables} }

  body {
    margin: 0;
    background: ${color.ground};
    color: ${color.white};
    font-family: var(--font-exo), 'Segoe UI', sans-serif;
    -webkit-tap-highlight-color: transparent;
  }

  h1, h2, h3, p, ul, ol, dl, dd { margin: 0; padding: 0; }
  ul, ol { list-style: none; }
  a { color: inherit; text-decoration: none; }
  img, svg { display: block; }

  button, input, textarea, select { font: inherit; color: inherit; }
  button {
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    touch-action: manipulation;
  }

  :focus-visible {
    outline: 2px solid ${color.money};
    outline-offset: 3px;
  }

  /* The page behind holds still while the side menu is open. */
  :root:has([data-side-menu][open]) { overflow: hidden; }

  /* Less movement. [data-pose] marks things that hold still mid-animation, such as the DNA. */
  @media (prefers-reduced-motion: reduce) { ${still('')} }
  ${still(':root[data-calm] ')}
`;
