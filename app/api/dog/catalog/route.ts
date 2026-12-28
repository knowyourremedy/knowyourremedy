import { dogCatalogPayload } from '@/lib/scan/dog/dogCatalogData';

export async function GET() {
  return Response.json(dogCatalogPayload(), {
    headers: { 'Cache-Control': 'private, max-age=3600' },
  });
}
