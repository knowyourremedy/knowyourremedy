'use client';

import { useEffect } from 'react';

export default function SignupRedirect() {
  useEffect(() => {
    window.location.replace(`/account${window.location.search}`);
  }, []);
  return <main className="min-h-screen bg-[#faf7f2]" />;
}
