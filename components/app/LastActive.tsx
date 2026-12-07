'use client';

import { useEffect } from 'react';
import { touchLastActive } from '@/lib/account/lastActive';

/** Records that the signed-in person opened the app or came back to it. */
export default function LastActive() {
  useEffect(() => {
    const ping = () => {
      if (document.visibilityState === 'hidden') return;
      void touchLastActive();
    };
    ping();
    document.addEventListener('visibilitychange', ping);
    window.addEventListener('focus', ping);
    window.addEventListener('pageshow', ping);
    return () => {
      document.removeEventListener('visibilitychange', ping);
      window.removeEventListener('focus', ping);
      window.removeEventListener('pageshow', ping);
    };
  }, []);
  return null;
}
