import type { Metadata } from 'next';
import LandingPage from '@/components/landing/LandingPage';
import ScanPreviewAppLoader from '@/components/scan/ScanPreviewAppLoader';
import ScannerAuthGate from '@/components/scan/ScannerAuthGate';
import { isMaster } from '@/lib/auth/master';
import { parseViewSearch } from '@/lib/scan/viewUrl';

export const metadata: Metadata = {
  title: 'KnowYourRemedy',
  description: 'Scan a product and see its clean rating.',
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const barcodeRaw = params.barcode;
  const initialBarcode = typeof barcodeRaw === 'string'
    ? barcodeRaw
    : Array.isArray(barcodeRaw) ? barcodeRaw[0] : undefined;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string') query.set(key, value);
    else if (Array.isArray(value) && value[0]) query.set(key, value[0]);
  }

  return (
    <ScannerAuthGate signedOut={<LandingPage />}>
      <ScanPreviewAppLoader
        initialBarcode={initialBarcode}
        initialMaster={isMaster(null)}
        initialView={parseViewSearch(query.toString())}
        dealsPreview={process.env.VERCEL_ENV === 'preview'}
      />
    </ScannerAuthGate>
  );
}
