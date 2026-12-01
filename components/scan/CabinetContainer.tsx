'use client';

import type { CSSProperties } from 'react';
import {
  cabinetBrandLabel,
  cabinetProductTitle,
  type ContainerShape,
} from '@/lib/scan/cabinetShelves';

const SRC: Record<ContainerShape, string> = {
  bottle: '/cabinet/container-bottle.webp',
  dropper: '/cabinet/container-dropper.webp',
  jar: '/cabinet/container-jar.webp',
  box: '/cabinet/container-box.webp',
};

const ZONE: Record<ContainerShape, CSSProperties> = {
  bottle: { top: '30.25%', left: '24.75%', width: '50.18%', height: '56.90%' },
  dropper: { top: '46.47%', left: '36.14%', width: '27.41%', height: '41.56%' },
  jar: { top: '30.23%', left: '22.73%', width: '54.22%', height: '55.27%' },
  box: { top: '6.64%', left: '16.41%', width: '66.55%', height: '86.73%' },
};

export default function CabinetContainer({
  shape,
  band,
  brand,
  productName,
  form,
  onOpen,
  label,
}: {
  shape: ContainerShape;
  band: string;
  brand: string;
  productName: string;
  form?: string;
  onOpen: () => void;
  label: string;
}) {
  const title = cabinetProductTitle({ productName, brand, form });
  const bandText = cabinetBrandLabel(brand) || title.split(' ')[0] || 'Saved';
  const tight = shape === 'dropper';
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      style={{
        width: '100%',
        flexShrink: 0,
        scrollSnapAlign: 'start',
        display: 'block',
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        fontFamily: 'inherit',
        position: 'relative',
      }}
    >
      <span style={{
        position: 'relative',
        display: 'block',
        width: '100%',
        aspectRatio: '320 / 440',
      }}>
        <img
          src={SRC[shape]}
          alt=""
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
            pointerEvents: 'none',
          }}
        />
        <span style={{
          position: 'absolute',
          ...ZONE[shape],
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'stretch',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}>
          <span style={{
            width: '100%',
            maxHeight: '100%',
            background: '#fffaf3',
            borderRadius: 3,
            overflow: 'hidden',
            border: '1px solid rgba(90, 60, 30, 0.14)',
            boxShadow: '0 1px 2px rgba(48, 32, 16, 0.12)',
            display: 'flex',
            flexDirection: 'column',
          }}>
            <span style={{ height: tight ? 2 : 3, background: band, flexShrink: 0 }} />
            <span style={{
              color: '#1a2e27',
              fontSize: tight ? '0.46rem' : '0.58rem',
              fontWeight: 800,
              lineHeight: 1.15,
              textAlign: 'center',
              padding: tight ? '0.08rem 0.08rem 0' : '0.14rem 0.16rem 0',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              {bandText}
            </span>
            <span style={{
              color: '#1a2e27',
              fontSize: tight ? '0.44rem' : '0.56rem',
              fontWeight: 700,
              lineHeight: 1.15,
              textAlign: 'center',
              padding: tight ? '0.04rem 0.08rem 0.1rem' : '0.08rem 0.16rem 0.16rem',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
            }}>
              {title}
            </span>
          </span>
        </span>
      </span>
      <span aria-hidden="true" style={{
        position: 'absolute',
        left: '18%',
        right: '18%',
        bottom: '1.2%',
        height: 7,
        borderRadius: '50%',
        background: 'rgba(70, 42, 18, 0.28)',
        filter: 'blur(1px)',
        pointerEvents: 'none',
      }} />
    </button>
  );
}
