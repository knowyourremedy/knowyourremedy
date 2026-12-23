import type { Metadata } from 'next';
import ScanPreviewAppLoader from '@/components/scan/ScanPreviewAppLoader';
import ScannerAuthGate from '@/components/scan/ScannerAuthGate';
import { isMaster } from '@/lib/auth/master';
import { parseViewSearch } from '@/lib/scan/viewUrl';

export const metadata: Metadata = {
  title: 'Scan preview — KnowYourRemedy',
  description: 'Mobile-first post-scan product screen preview using unverified draft rows.',
};

export default async function ScanPreviewPage({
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
    <ScannerAuthGate>
      <ScanPreviewAppLoader
        initialBarcode={initialBarcode}
        initialMaster={isMaster(null)}
        initialView={parseViewSearch(query.toString())}
        dealsPreview={process.env.VERCEL_ENV === 'preview'}
      />
    </ScannerAuthGate>
  );
}
