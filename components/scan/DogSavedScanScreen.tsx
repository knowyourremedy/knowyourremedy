'use client';

import { useEffect, useState } from 'react';
import type { RatingRecord } from '@/lib/ratingRecord';
import type { PreviouslyScannedItem } from '@/lib/scan-preview/previewStorage';
import { dogCatalogReady, loadDogCatalog } from '@/lib/scan/dog/dogCatalog';
import { dogCardsForFlags, dogScanRecord } from '@/lib/scan/dog/dogRecord';
import { instantGradePhotoNote } from '@/lib/scan/instantGradeRecord';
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
}: {
  scan: PreviouslyScannedItem;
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
  const record = dogScanRecord(scan);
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
      photoNote={instantGradePhotoNote(scan)}
      onSearchCatalog={onSearchCatalog}
      dogMode
      dogNotRated={notRated}
      dogDoseNote={scan.doseNote ?? null}
      dogMultiNote={dogMultiNote ?? null}
      omitAlternatives
      showDeals={false}
      dogCards={dogCardsForFlags(record.inactiveIngredients)}
    />
  );
}
