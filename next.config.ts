import type { NextConfig } from 'next';

const securityHeaders = [
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
];

const nextConfig: NextConfig = {
  // Keep the dev badge clear of the Love Site Calm toggle (bottom-left).
  devIndicators: { position: 'bottom-right' },
  // The private birthday page is previewed through this development tunnel.
  allowedDevOrigins:
    process.env.NODE_ENV === 'development'
      ? ['unstopped-unequal-lantern.ngrok-free.dev']
      : undefined,
  // Blueprint 089: tree-shake barrel imports from the Love Site's heaviest libraries.
  experimental: {
    optimizePackageImports: ['@react-three/drei', 'framer-motion'],
  },
  async headers() {
    return [
      { source: '/(.*)', headers: securityHeaders },
      // ADR-0033: the Wish candle listens for her breath; only /love may ask for the mic.
      {
        source: '/love/:path*',
        headers: [
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(self), geolocation=()',
          },
        ],
      },
    ];
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 85],
    minimumCacheTTL: 2678400,
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com', pathname: '/**' },
    ],
  },
};

export default nextConfig;
