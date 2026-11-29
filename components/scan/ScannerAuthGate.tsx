'use client';

import { useEffect, useState, type ReactNode } from 'react';
import AuthForm from '@/components/AuthForm';
import { supabase } from '@/lib/supabase';

export default function ScannerAuthGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSignedIn(Boolean(data.session));
      setReady(true);
    }).catch(() => {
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
      data.subscription.unsubscribe();
    };
  }, []);

  if (!ready) {
    return (
      <main style={{
        minHeight: '50vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#faf7f2',
        color: '#6b6b6b',
        fontFamily: 'var(--font-inter), sans-serif',
      }}>
        Loading...
      </main>
    );
  }

  if (!signedIn) return <AuthForm showBackLink={false} />;
  return children;
}
