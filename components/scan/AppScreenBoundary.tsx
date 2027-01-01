'use client';

import { unstable_catchError, type ErrorInfo } from 'next/error';
import CabinetRetryCard from '@/components/scan/CabinetRetryCard';

function ScreenErrorFallback(_props: object, { unstable_retry }: ErrorInfo) {
  return <CabinetRetryCard onRetry={() => unstable_retry()} />;
}

export default unstable_catchError(ScreenErrorFallback);
