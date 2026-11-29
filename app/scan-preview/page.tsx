import type { Metadata } from 'next';
import ScanPreviewApp from '@/components/scan/ScanPreviewApp';
import ScannerAuthGate from '@/components/scan/ScannerAuthGate';
import { isMaster } from '@/lib/auth/master';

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
  const raw = params.id;
  const initialId = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : undefined;
  const barcodeRaw = params.barcode;
  const initialBarcode = typeof barcodeRaw === 'string'
    ? barcodeRaw
    : Array.isArray(barcodeRaw) ? barcodeRaw[0] : undefined;

  return (
    <ScannerAuthGate>
      <ScanPreviewApp
        initialId={initialId}
        initialBarcode={initialBarcode}
        initialMaster={isMaster(null)}
      />
    </ScannerAuthGate>
  );
}
