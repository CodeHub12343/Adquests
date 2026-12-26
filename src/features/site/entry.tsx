'use client';

import type { ReactNode, Ref } from 'react';
import styled from 'styled-components';
import { Robot } from '@/features/robot/Robot';
import type { Mood } from '@/features/robot/types';
import { color, fit, motion, rem } from '@/theme';
import { Headline, Inside } from './parts';
import { BarePage } from './SitePage';
import { narrow, type, wide } from './size';

/** How wide the form gets. */
const form = 480;
const side = wide(22, 5, 64);

/** On phones: the headline, then the robot standing on a panel that fills the rest, like the app. On computers the panel is a card beside a big headline. */
const Layout = styled(Inside)`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, ${form + 72}px);
  gap: ${wide(30, 5, 80)};
  align-items: center;
  min-height: calc(100vh - 88px);
  min-height: calc(100dvh - 88px);
  padding-bottom: 40px;

  h1 { font-size: ${type(40, 7.2, 108)}; outline: none; }

  ${narrow} {
    display: flex;
    flex-direction: column;
    gap: 0;
    align-items: stretch;
    padding-bottom: 0;

    h1 { font-weight: 300; line-height: 1.08; letter-spacing: -0.03em; }
  }
`;

const Dock = styled.div`
  position: relative;
  padding-top: 196px;

  ${narrow} { display: flex; flex: 1; flex-direction: column; padding-top: ${fit(104, 162)}; }
`;

/** Stands on the edge of the panel. */
const Standing = styled(Robot)`
  position: absolute;
  right: 36px;
  top: ${196 - 236 * 0.93}px;
  width: 236px !important;

  ${narrow} {
    right: max(0px, (100% - ${form}px) / 2);
    top: calc(${fit(104, 162)} - ${fit(112, 174)} * 0.93);
    width: ${fit(112, 174)} !important;
  }
`;

const Panel = styled.div`
  position: relative;
  padding: 32px 36px 24px;
  border-radius: 36px;
  background: ${color.sheet};
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.34);
  line-height: 1.35;
  animation: ${motion.panelUp} 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);

  ${narrow} {
    flex: 1;
    margin: 0 calc(-1 * ${side});
    padding: ${fit(18, 24)} ${side} calc(${fit(10, 20)} + env(safe-area-inset-bottom));
    border-radius: 36px 36px 0 0;
  }
  :root[data-contrast] & { background: #000; box-shadow: inset 0 0 0 1.5px #fff; }
`;

/** What's on the panel, in one column. */
export const Column = styled.div`
  display: flex;
  flex-direction: column;
  max-width: ${form}px;
  margin: 0 auto;
`;

export const Says = styled.p`
  margin-bottom: 24px;
  color: ${color.textSoft};
  font-size: ${rem(19)};
  line-height: 1.4;
  overflow-wrap: anywhere;
`;

export const Ways = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

type Props = {
  title: readonly [string, string];
  mood: Mood;
  heading?: Ref<HTMLHeadingElement>;
  children: ReactNode;
};

/** Joining, signing in and passwords on the website all look like this. */
export const EntryPage = ({ title, mood, heading, children }: Props) => (
  <BarePage footer={null}>
    <Layout>
      <Headline ref={heading} tabIndex={-1}>
        {title[0]}
        <br />
        <b>{title[1]}</b>
      </Headline>
      <Dock>
        <Standing mood={mood} width={236} preload />
        <Panel>{children}</Panel>
      </Dock>
    </Layout>
  </BarePage>
);
