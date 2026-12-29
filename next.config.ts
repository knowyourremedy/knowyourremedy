import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
      {
        source: '/wasm/:path*',
        headers: [
          { key: 'Content-Type', value: 'application/wasm' },
          { key: 'Cache-Control', value: 'public, max-age=86400' },
        ],
      },
      {
        source: '/kyr-home-logo.png',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      {
        source: '/kyr-home-corners.png',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      {
        source: '/icon-192.png',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      {
        source: '/icon-512.png',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' },
        ],
      },
      {
        source: '/search-index.json',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/remedies',
        destination: '/',
        permanent: false,
      },
      {
        source: '/remedies/:slug',
        destination: '/',
        permanent: false,
      },
      {
        source: '/conditions',
        destination: '/',
        permanent: false,
      },
      {
        source: '/conditions/:slug',
        destination: '/',
        permanent: false,
      },
      {
        source: '/brands',
        destination: '/',
        permanent: false,
      },
      {
        source: '/brands/:slug',
        destination: '/',
        permanent: false,
      },
      {
        source: '/about',
        destination: '/',
        permanent: false,
      },
      {
        source: '/clean-picks',
        destination: '/',
        permanent: false,
      },
      {
        source: '/clean-picks/:path*',
        destination: '/',
        permanent: false,
      },
      {
        source: '/oils',
        destination: '/',
        permanent: false,
      },
      {
        source: '/oils/:path*',
        destination: '/',
        permanent: false,
      },
      {
        source: '/app',
        destination: '/',
        permanent: false,
      },
      {
        source: '/scan',
        destination: '/',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;