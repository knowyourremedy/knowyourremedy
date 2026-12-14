import centroids from '@/lib/local/zipCentroids.json';

const points = centroids as unknown as Record<string, [number, number]>;

export function zipCentroid(zip: string): { lat: number; lng: number } | null {
  const point = points[zip];
  if (!point) return null;
  return { lat: point[0], lng: point[1] };
}

/** Miles between two points. GeoNames US ZIP centroids, CC BY 4.0. */
export function milesBetween(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const radius = 3958.7613;
  const lat1 = (from.lat * Math.PI) / 180;
  const lat2 = (to.lat * Math.PI) / 180;
  const dLat = lat2 - lat1;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isZip(value: string): boolean {
  return /^\d{5}$/.test(value);
}
