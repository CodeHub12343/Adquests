import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // The product plan gives each set of rules its own address. They're all on one page.
  redirects: async () =>
    [
      ['/terms', '/rules#terms'],
      ['/privacy', '/rules#privacy'],
      ['/rewards-policy', '/rules#rewards'],
      ['/advertiser-terms', '/rules#advertisers'],
      // Money in and money out share the wallet page, and business questions go to the contact page.
      ['/business/deposits', '/business/wallet'],
      ['/business/transactions', '/business/wallet'],
      ['/business/support', '/contact/business'],
      // Questions sit with the ads they belong to, rewards with prices, and all money in one set of books.
      ['/admin/questionnaires', '/admin/campaigns'],
      ['/admin/rewards', '/admin/pricing'],
      ['/admin/wallets', '/admin/ledger'],
      ['/admin/deposits', '/admin/ledger'],
    ].map(([source, destination]) => ({ source: source!, destination: destination!, permanent: false })),
  // These load files of their own, so they stay out of the bundle.
  serverExternalPackages: ['@electric-sql/pglite', 'pg'],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        // Browsers only listen to this one over https, so it does nothing on this computer.
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        // The app listens when someone taps the microphone. It never needs the rest.
        { key: 'Permissions-Policy', value: 'microphone=(self), camera=(), geolocation=(), payment=(), usb=()' },
        // The policy about scripts and frames changes with every page, so it's in `src/proxy.ts`.
      ],
    },
  ],
  // The pictures are already small (62 KB at most). Making other sizes of them would cost the server 60 MB of memory.
  images: { unoptimized: true },
  compiler: { styledComponents: true },
  // Only the test copy's build sets this (`scripts/build-test-copy.mjs`). Every other build checks the types itself.
  typescript: { ignoreBuildErrors: process.env.TYPES_CHECKED === 'yes' },
  turbopack: { root: __dirname },
};

export default config;
