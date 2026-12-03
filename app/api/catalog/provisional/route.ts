import { fetchProvisionalRecords } from '@/lib/ratings/supabaseRatings';
import { storedBarcodeMatches } from '@/lib/scan/liveCatalog';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

export async function GET(request: Request) {
  const result = await fetchProvisionalRecords();
  if (!result.ok) {
    return Response.json({ records: [] }, { headers: NO_STORE });
  }
  const url = new URL(request.url);
  const id = url.searchParams.get('id')?.trim() ?? '';
  const barcode = url.searchParams.get('barcode')?.trim() ?? '';
  let records = result.records;
  if (id) records = records.filter((record) => record.id === id);
  if (barcode) records = records.filter((record) => storedBarcodeMatches(record.barcode, barcode));
  return Response.json({ records }, { headers: NO_STORE });
}
