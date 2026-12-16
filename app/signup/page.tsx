'use client';

import { useEffect } from 'react';

export default function SignupRedirect() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('signup', '1');
    window.location.replace(`/account?${params.toString()}`);
  }, []);
  return <main className="min-h-screen bg-[#faf7f2]" />;
}
