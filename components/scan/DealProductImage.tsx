'use client';

import { previewOverlayImage } from '@/lib/scan-preview/previewClient';

const GREEN = '#2d4a3e';

/** Catalog photo, then the official brand mark, then a letter tile. */
export default function DealProductImage({
  id,
  brand,
  productName,
  imageUrl,
  size = 72,
  brandMark = false,
}: {
  id: string;
  brand: string;
  productName: string;
  imageUrl: string;
  size?: number;
  brandMark?: boolean;
}) {
  const image = previewOverlayImage({
    id,
    brand,
    productImage: imageUrl
      ? { url: imageUrl, source: 'catalog', verifiedSku: true }
      : null,
  });
  const letter = (brand || productName || '?').trim().match(/[A-Za-z0-9]/)?.[0]?.toUpperCase() ?? '?';
  return (
    <div
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        boxSizing: 'border-box',
        padding: brandMark ? 10 : 4,
        borderRadius: 14,
        background: '#fff',
        border: '1px solid rgba(45, 74, 62, 0.12)',
        overflow: 'hidden',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {image?.url ? (
        // Catalog photos and brand-mark SVGs are already sized for a small tile.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      ) : (
        <span style={{ fontFamily: 'Georgia, serif', fontSize: 28, fontWeight: 700, color: GREEN }}>{letter}</span>
      )}
    </div>
  );
}
