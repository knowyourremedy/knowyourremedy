import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Know Your Remedy',
    short_name: 'KYR',
    start_url: '/',
    display: 'standalone',
    background_color: '#faf7f2',
    theme_color: '#2d4a3e',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
