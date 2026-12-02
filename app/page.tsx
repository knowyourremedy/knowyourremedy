import type { Metadata } from 'next';
import ScanPreviewApp from '@/components/scan/ScanPreviewApp';
import ScannerAuthGate from '@/components/scan/ScannerAuthGate';
import { isMaster } from '@/lib/auth/master';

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
  const tabRaw = params.tab;
  const tab = typeof tabRaw === 'string' ? tabRaw : Array.isArray(tabRaw) ? tabRaw[0] : '';
  const initialTab = tab === 'history' || tab === 'search' || tab === 'cabinet' ? tab : 'home';

  return (
    <ScannerAuthGate>
      <ScanPreviewApp
        initialBarcode={initialBarcode}
        initialMaster={isMaster(null)}
        initialTab={initialTab}
      />
    </ScannerAuthGate>
  );
}
