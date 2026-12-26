import styled from 'styled-components';
import { color, rem } from '@/theme';

/** Says it's pretend before anything else does. */
export const Pretend = styled.p`
  align-self: flex-start;
  margin: 0 0 22px;
  padding: 7px 14px;
  border-radius: 10px;
  background: ${color.money};
  color: ${color.ink};
  font-size: ${rem(15)};
  font-weight: 700;
`;

export const Words = styled.p`
  margin: 10px 2px 24px;
  color: ${color.textSoft};
  font-size: ${rem(17)};
  line-height: 1.4;
`;
