'use client';

import styled from 'styled-components';

/** Read out by screen readers, but not drawn. */
export const Hidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;
