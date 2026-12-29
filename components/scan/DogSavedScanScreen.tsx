'use client';

import { useEffect, useState } from 'react';
import type { RatingRecord } from '@/lib/ratingRecord';
import type { PreviouslyScannedItem } from '@/lib/scan-preview/previewStorage';
import { dogCatalogReady, loadDogCatalog } from '@/lib/scan/dog/dogCatalog';
import { dogCardsForFlags, dogScanPhotoNote, dogScanRecord } from '@/lib/scan/dog/dogRecord';
import { presentDogScan } from '@/lib/scan/dog/dogScanGrade';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import PostScanProductScreen from './PostScanProductScreen';

export default function DogSavedScanScreen({
  scan,
  catalog,
  findRecord,
  saved,
  onToggleSaved,
  onBack,
  onOpenProduct,
  onSearchCatalog,
  dogMultiNote,
  dogWeightLbs = null,
}: {
  scan: PreviouslyScannedItem;
  dogWeightLbs?: number | null;
  catalog: RatingRecord[];
  findRecord: (id: string) => RatingRecord | undefined;
  saved: boolean;
  onToggleSaved: () => boolean | 'picker';
  onBack: () => void;
  onOpenProduct: (id: string) => void;
  onSearchCatalog?: () => void;
  dogMultiNote?: string | null;
}) {
  const [ready, setReady] = useState(dogCatalogReady());
  useEffect(() => {
    if (dogCatalogReady()) {
      setReady(true);
      return;
    }
    let cancelled = false;
    void loadDogCatalog().then(() => {
      if (!cancelled) setReady(true);
    }).catch(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  if (!ready) return <BrandLoadingScreen fill />;
  const shown = presentDogScan(scan, dogWeightLbs);
  const record = dogScanRecord(shown);
  const notRated = record.honestNote === 'Not rated yet';
  return (
    <PostScanProductScreen
      key={record.id}
      record={record}
      catalog={catalog}
      findRecord={findRecord}
      onOpenProduct={onOpenProduct}
      onBack={onBack}
      saved={saved}
      onToggleSaved={onToggleSaved}
      photoNote={dogScanPhotoNote(scan)}
      onSearchCatalog={onSearchCatalog}
      dogMode
      dogNotRated={notRated}
      dogDoseNote={scan.doseNote ?? null}
      dogMultiNote={dogMultiNote ?? null}
      showDeals={false}
      dogCards={dogCardsForFlags(record.inactiveIngredients)}
    />
  );
}
