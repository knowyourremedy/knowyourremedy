'use client';

import dynamic from 'next/dynamic';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import AppScreenBoundary from '@/components/scan/AppScreenBoundary';
import type { ViewUrlState } from '@/lib/scan/viewUrl';

const ScanPreviewApp = dynamic(() => import('@/components/scan/ScanPreviewApp'), {
  loading: () => <BrandLoadingScreen />,
});

export default function ScanPreviewAppLoader(props: {
  initialBarcode?: string;
  initialMaster?: boolean;
  initialView?: ViewUrlState;
  dealsPreview?: boolean;
}) {
  return (
    <AppScreenBoundary>
      <ScanPreviewApp {...props} />
    </AppScreenBoundary>
  );
}
