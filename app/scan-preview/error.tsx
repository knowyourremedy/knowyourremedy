'use client';

import CabinetRetryCard from '@/components/scan/CabinetRetryCard';

export default function ScanPreviewError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return <CabinetRetryCard onRetry={() => unstable_retry()} />;
}
