'use client';

import styled from 'styled-components';
import { store } from '@/lib/store';
import { color, rem } from '@/theme';

const Box = styled.div`
  position: fixed;
  z-index: 60;
  left: 50%;
  bottom: calc(14px + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  gap: 12px;
  width: calc(100% - 24px);
  max-width: 460px;
  padding: 8px 8px 8px 20px;
  border-radius: 24px;
  background: ${color.white};
  color: ${color.ink};
  font-size: ${rem(16)};
  font-weight: 600;
  line-height: 1.3;
  transform: translateX(-50%);

  span { flex: 1; }
  button { flex: none; min-width: 64px; min-height: 44px; border-radius: 18px; background: ${color.ink}; color: ${color.white}; font-weight: 700; }
`;

/** Something that couldn't be saved, or isn't allowed, in words. */
export const trouble = store<string | null>(null);

export function Notice() {
  const said = trouble.use();
  return (
    <div role="alert">
      {said && (
        <Box>
          <span>{said}</span>
          <button type="button" onClick={() => trouble.set(null)}>
            OK
          </button>
        </Box>
      )}
    </div>
  );
}
