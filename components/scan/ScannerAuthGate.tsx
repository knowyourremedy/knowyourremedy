'use client';

import { useEffect, useState, type ReactNode } from 'react';
import AuthForm from '@/components/AuthForm';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import { readSession } from '@/lib/account/readSession';
import { supabase } from '@/lib/supabase';

export default function ScannerAuthGate({
  children,
  signedOut,
}: {
  children: ReactNode;
  signedOut?: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      setSignedIn(false);
      setReady(true);
    }, 8000);
    readSession().then(({ data }) => {
      window.clearTimeout(timer);
      if (cancelled) return;
      setSignedIn(Boolean(data.session));
      setReady(true);
    }).catch(() => {
      window.clearTimeout(timer);
      if (cancelled) return;
      setSignedIn(false);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
      setReady(true);
    });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  if (!ready) {
    return (
      <main style={{ minHeight: '100dvh', background: '#faf7f2', paddingTop: 'env(safe-area-inset-top)' }}>
        <BrandLoadingScreen />
      </main>
    );
  }

  if (!signedIn) return signedOut ?? <AuthForm showBackLink={false} />;
  return children;
}
