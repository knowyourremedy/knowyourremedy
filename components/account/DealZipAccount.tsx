'use client';

import { useEffect, useState } from 'react';
import { clearDealZip, fetchSavedDealZip, readDealZip, syncDealZip, writeDealZip } from '@/lib/local/dealZipClient';

export default function DealZipAccount() {
  const [zip, setZip] = useState('');
  const [saved, setSaved] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    void fetchSavedDealZip().then((remote) => {
      const local = remote || readDealZip();
      if (remote) writeDealZip(remote);
      setZip(local);
      setSaved(local);
    });
  }, []);

  return (
    <section id="deal-zip" className="mb-10 scroll-mt-24">
      <h2 className="text-xl font-serif text-[#1a1a1a]">Deal$ ZIP code</h2>
      <p className="text-sm text-[#6b6b6b] mt-1 mb-3">Online deals stay on. A ZIP also shows in-store Kroger family sales near you. We never save your exact location.</p>
      <div className="flex gap-2">
        <input
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          value={zip}
          aria-label="Deal ZIP code"
          onChange={(event) => setZip(event.target.value.replace(/\D/g, '').slice(0, 5))}
          className="flex-1 min-h-11 px-3 border border-[#d5ccb9] rounded-md text-base"
        />
        <button
          type="button"
          onClick={() => {
            if (!/^\d{5}$/.test(zip)) {
              setNotice('Enter a 5-digit ZIP code.');
              return;
            }
            writeDealZip(zip);
            void syncDealZip(zip);
            setSaved(zip);
            setNotice('ZIP saved.');
          }}
          className="px-4 min-h-11 bg-[#1D4ED8] text-white rounded-md font-semibold"
        >
          Save
        </button>
      </div>
      {saved ? (
        <button
          type="button"
          onClick={() => {
            clearDealZip();
            void syncDealZip(null);
            setZip('');
            setSaved('');
            setNotice('ZIP removed.');
          }}
          className="mt-2 text-sm text-[#8a2a1f] font-semibold"
        >
          Remove ZIP
        </button>
      ) : null}
      {notice ? <p className="text-sm text-[#2d4a3e] mt-2">{notice}</p> : null}
    </section>
  );
}
