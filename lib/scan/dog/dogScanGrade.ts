import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import type { PreviouslyScannedItem } from '@/lib/scan-preview/previewStorage';
import { dogCatalogReady, dogProductByBarcode, dogProductById } from '@/lib/scan/dog/dogCatalog';
import { applyInstantDoseCheck, doseNoteForInstant, doseNoteForProduct, gradeDogLabelLines, gradeDogProduct, parseDogDoseFromLabel } from '@/lib/scan/dog/dogGrade';
import { dogGradeToVerdict, dogProductIdFromRecord, dogScanLines, isDogRecordId } from '@/lib/scan/dog/dogRecord';

function catalogProductForScan(scan: PreviouslyScannedItem) {
  if (!dogCatalogReady()) return null;
  if (isDogRecordId(scan.id)) {
    const byId = dogProductById(dogProductIdFromRecord(scan.id));
    if (byId) return byId;
  }
  if (scan.upc) return dogProductByBarcode(scan.upc);
  return null;
}

function gradeFields(grade: ReturnType<typeof gradeDogProduct>, doseNote: string | null): Pick<PreviouslyScannedItem, 'verdict' | 'honestNote' | 'doseNote' | 'gradeFrozen'> {
  if (grade === 'Not rated yet') {
    return { verdict: null, honestNote: 'Not rated yet', gradeFrozen: false, ...(doseNote ? { doseNote } : {}) };
  }
  return {
    verdict: dogGradeToVerdict(grade),
    honestNote: grade,
    gradeFrozen: false,
    ...(doseNote ? { doseNote } : {}),
  };
}

/** Regrade a dog scan at the dog's current weight. Human scans pass through. */
export function presentDogScan(scan: PreviouslyScannedItem, weightLbs: number | null): PreviouslyScannedItem {
  if (!isDogRecordId(scan.id) && !scan.dogLines?.length) return scan;
  const product = catalogProductForScan(scan);
  if (product) {
    const grade = gradeDogProduct(product, weightLbs);
    return { ...scan, ...gradeFields(grade, doseNoteForProduct(product, weightLbs)) };
  }
  const lines = scan.dogLines && scan.dogLines.length > 0 ? scan.dogLines : dogScanLines(scan);
  if (lines.length === 0) return { ...scan, gradeFrozen: true };
  const base = gradeDogLabelLines(lines);
  const doseLines = scan.dogDoseLines && scan.dogDoseLines.length > 0 ? scan.dogDoseLines : lines;
  const dose = parseDogDoseFromLabel(doseLines, weightLbs);
  const grade = base.blocked ? 'Not rated yet' : applyInstantDoseCheck(base.grade, weightLbs, dose);
  return {
    ...scan,
    ...gradeFields(grade, base.blocked ? null : doseNoteForInstant(base.grade, weightLbs, dose)),
  };
}

export function presentDogScans(scans: PreviouslyScannedItem[], weightLbs: number | null): PreviouslyScannedItem[] {
  return scans.map((scan) => presentDogScan(scan, weightLbs));
}

export function dogScanVerdictAtWeight(scan: PreviouslyScannedItem, weightLbs: number | null): Verdict | null {
  return presentDogScan(scan, weightLbs).verdict;
}
