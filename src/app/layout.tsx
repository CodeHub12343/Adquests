import type { Metadata, Viewport } from 'next';
import { Exo_2 } from 'next/font/google';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { TermsProvider } from '@/features/pricing/TermsProvider';
import { brand } from '@/lib/brand';
import { rulesHere } from '@/server/here';
import { StyledRegistry } from '@/theme/StyledRegistry';
import { palette } from '@/theme/tokens';

const exo = Exo_2({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-exo', display: 'swap' });

export const metadata: Metadata = {
  title: { default: brand, template: `%s | ${brand}` },
  description: 'Watch ads, answer questions and rate what you see. Every step you finish pays.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: palette.ground,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Asked for on each visit, so a price the owner changes shows everywhere at once.
  await connection();
  const { terms, aiOff } = await rulesHere();
  return (
    <html lang="en" className={exo.variable}>
      <body>
        <StyledRegistry>
          <TermsProvider terms={terms} aiOff={aiOff}>{children}</TermsProvider>
        </StyledRegistry>
      </body>
    </html>
  );
}
