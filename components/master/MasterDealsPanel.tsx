'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/lib/supabase';
import { isProductPageUrl } from '@/lib/deals/productUrl';

type DealRow = {
  id: string;
  product_id: string;
  store_name: string;
  product_url: string;
  sale_price: number | string;
  regular_price: number | string | null;
  pct_off: number | string | null;
  coupon_note: string | null;
  expires_at: string | null;
  in_stock: boolean;
  is_affiliate: boolean;
  offer_type?: string | null;
  offer_text?: string | null;
  promo_id?: string | null;
};

type PromoRow = { id: string; brand: string; store_name: string };

const EMPTY = {
  id: '',
  productId: '',
  storeName: '',
  productUrl: '',
  salePrice: '',
  regularPrice: '',
  couponNote: '',
  expiresAt: '',
  inStock: true,
  isAffiliate: false,
  offerType: 'percent',
  offerText: '',
  promoId: '',
  promoBrand: '',
  promoUrl: '',
};

async function token(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export default function MasterDealsPanel() {
  const [rows, setRows] = useState<DealRow[]>([]);
  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [missing, setMissing] = useState(false);

  async function load() {
    const access = await token();
    if (!access) return;
    const response = await fetch('/api/master/deals', { headers: { Authorization: `Bearer ${access}` } });
    const body = await response.json().catch(() => ({})) as { rows?: DealRow[]; promos?: PromoRow[]; error?: string };
    setRows(body.rows ?? []);
    setPromos(body.promos ?? []);
    setMissing(!response.ok);
    if (!response.ok) setError(body.error || 'The deals table is not on the database yet.');
  }

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      const access = data.session?.access_token;
      if (!access) return;
      void fetch('/api/master/deals', { headers: { Authorization: `Bearer ${access}` } })
        .then(async (response) => ({ response, body: await response.json() as { rows?: DealRow[]; promos?: PromoRow[]; error?: string } }))
        .then(({ response, body }) => {
          setRows(body.rows ?? []);
          setPromos(body.promos ?? []);
          setMissing(!response.ok);
          if (!response.ok) setError(body.error || 'The deals table is not on the database yet.');
        });
    });
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!isProductPageUrl(form.productUrl)) {
      setError('Use the exact product page. A homepage or a search page is not a deal link.');
      return;
    }
    const access = await token();
    if (!access) return;
    const payload = {
      id: form.id,
      productId: form.productId,
      storeName: form.storeName,
      productUrl: form.productUrl,
      salePrice: form.salePrice,
      regularPrice: form.regularPrice,
      couponNote: form.couponNote,
      expiresAt: form.expiresAt,
      inStock: form.inStock,
      isAffiliate: form.isAffiliate,
      offerType: form.offerType,
      offerText: form.offerText,
      promoId: form.promoId === 'new' ? '' : form.promoId,
      promoBrand: form.promoId === 'new' ? form.promoBrand : '',
      promoUrl: form.promoId === 'new' ? form.promoUrl : '',
    };
    const response = await fetch('/api/master/deals', {
      method: form.id ? 'PATCH' : 'POST',
      headers: { Authorization: `Bearer ${access}`, 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) {
      setError(response.status === 409
        ? (body.error || 'This product already has a deal at that store; edit it instead.')
        : (body.error || 'Could not save that deal.'));
      return;
    }
    setForm(EMPTY);
    setNotice(form.id ? 'Deal updated.' : 'Deal added.');
    await load();
  }

  async function expire(id: string) {
    const access = await token();
    if (!access) return;
    await fetch('/api/master/deals', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${access}`, 'content-type': 'application/json' },
      body: JSON.stringify({ id, expire: true }),
    });
    await load();
  }

  return (
    <section>
      <h2 className="font-serif text-2xl mb-2">Deal$</h2>
      <p className="text-sm text-[#5c665f] mb-4">Ratings stay 100% independent; we may earn a commission.</p>
      {missing ? <p className="text-sm text-[#5c665f] mb-4">The deals table is not on the database yet. Nothing is listed.</p> : null}
      <form className="bg-white border border-[#dad2c3] rounded-xl p-5 mb-6" onSubmit={(event) => void save(event)}>
        <Field label="Catalog product id" value={form.productId} onChange={(productId) => setForm({ ...form, productId })} />
        <Field label="Store" value={form.storeName} onChange={(storeName) => setForm({ ...form, storeName })} />
        <Field label="Product page URL" value={form.productUrl} onChange={(productUrl) => setForm({ ...form, productUrl })} />
        <label className="block text-xs font-semibold uppercase tracking-wide mb-3">
          Offer
          <select
            value={form.offerType}
            onChange={(event) => setForm({ ...form, offerType: event.target.value })}
            className="mt-1.5 w-full px-3 py-2.5 border border-[#d5ccb9] rounded-md text-sm font-normal normal-case tracking-normal"
          >
            <option value="percent">Percent off</option>
            <option value="bogo_50">Buy 1, get 1 50% off</option>
            <option value="bogo_free">Buy 1, get 1 free</option>
            <option value="b2g1">Buy 2, get 1 free</option>
          </select>
        </label>
        <Field label="Offer text" value={form.offerText} onChange={(offerText) => setForm({ ...form, offerText })} />
        <Field label={form.offerType === 'percent' ? 'Sale price' : 'Sale price (optional)'} value={form.salePrice} onChange={(salePrice) => setForm({ ...form, salePrice })} />
        <Field label="Regular price" value={form.regularPrice} onChange={(regularPrice) => setForm({ ...form, regularPrice })} />
        <label className="block text-xs font-semibold uppercase tracking-wide mb-3">
          Brand promo
          <select
            value={form.promoId}
            onChange={(event) => setForm({ ...form, promoId: event.target.value })}
            className="mt-1.5 w-full px-3 py-2.5 border border-[#d5ccb9] rounded-md text-sm font-normal normal-case tracking-normal"
          >
            <option value="">None</option>
            {promos.map((promo) => (
              <option key={promo.id} value={promo.id}>{promo.brand} · {promo.store_name}</option>
            ))}
            <option value="new">New brand promo</option>
          </select>
        </label>
        {form.promoId === 'new' ? (
          <>
            <Field label="Promo brand" value={form.promoBrand} onChange={(promoBrand) => setForm({ ...form, promoBrand })} />
            <Field label="Promo page URL" value={form.promoUrl} onChange={(promoUrl) => setForm({ ...form, promoUrl })} />
          </>
        ) : null}
        <Field label="Coupon note" value={form.couponNote} onChange={(couponNote) => setForm({ ...form, couponNote })} />
        <Field label="Ends" value={form.expiresAt} onChange={(expiresAt) => setForm({ ...form, expiresAt })} />
        <label className="flex items-center gap-2 text-sm mb-2">
          <input type="checkbox" checked={form.inStock} onChange={(event) => setForm({ ...form, inStock: event.target.checked })} />
          In stock
        </label>
        <label className="flex items-center gap-2 text-sm mb-4">
          <input type="checkbox" checked={form.isAffiliate} onChange={(event) => setForm({ ...form, isAffiliate: event.target.checked })} />
          Affiliate link
        </label>
        <button type="submit" className="w-full min-h-11 px-4 py-3 bg-[#1D4ED8] text-white text-sm font-semibold rounded-md">
          {form.id ? 'Save deal' : 'Add deal'}
        </button>
        {form.id ? (
          <button type="button" className="w-full mt-2 text-sm text-[#2d4a3e] underline" onClick={() => setForm(EMPTY)}>
            Cancel edit
          </button>
        ) : null}
      </form>
      {error ? <p className="text-sm text-[#8a2a1f] mb-4">{error}</p> : null}
      {notice ? <p className="text-sm text-[#2d4a3e] mb-4">{notice}</p> : null}
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="bg-white border border-[#dad2c3] rounded-xl p-4 text-sm">
            <p className="font-semibold">{row.store_name} · {row.sale_price == null ? (row.offer_type ?? 'Multi-buy') : `$${Number(row.sale_price).toFixed(2)}`}</p>
            <p className="text-[#5c665f] break-all">{row.product_id}</p>
            <p className="text-[#5c665f]">{row.in_stock ? 'In stock' : 'Ended'}{row.pct_off != null ? ` · ${row.pct_off}% off` : ''}</p>
            <div className="mt-2 flex gap-4">
              <button
                type="button"
                className="text-[#1D4ED8] font-semibold"
                onClick={() => setForm({
                  id: row.id,
                  productId: row.product_id,
                  storeName: row.store_name,
                  productUrl: row.product_url,
                  salePrice: row.sale_price == null ? '' : String(row.sale_price),
                  regularPrice: row.regular_price == null ? '' : String(row.regular_price),
                  couponNote: row.coupon_note ?? '',
                  expiresAt: row.expires_at ? row.expires_at.slice(0, 10) : '',
                  inStock: row.in_stock,
                  isAffiliate: row.is_affiliate,
                  offerType: row.offer_type || 'percent',
                  offerText: row.offer_text ?? '',
                  promoId: row.promo_id ?? '',
                  promoBrand: '',
                  promoUrl: '',
                })}
              >
                Edit
              </button>
              <button type="button" className="text-[#8a2a1f] font-semibold" onClick={() => void expire(row.id)}>
                Expire
              </button>
            </div>
          </li>
        ))}
      </ul>
      <LocalChainStatus />
    </section>
  );
}

function LocalChainStatus() {
  const [chains, setChains] = useState<{ chain: string; enabled: boolean; last_success_rate: number | null; last_test_at: string | null; notes: string | null }[]>([]);
  const [deals, setDeals] = useState(0);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      const access = data.session?.access_token;
      if (!access) return;
      void fetch('/api/master/local-status', { headers: { Authorization: `Bearer ${access}` } })
        .then((response) => response.json())
        .then((body: { chains?: typeof chains; deals?: number; missing?: boolean }) => {
          setChains(body.chains ?? []);
          setDeals(body.deals ?? 0);
          setMissing(Boolean(body.missing));
        })
        .catch(() => setMissing(true));
    });
  }, []);
  return (
    <div className="mt-8">
      <h3 className="font-serif text-xl mb-2">In-store chains</h3>
      <p className="text-sm text-[#5c665f] mb-3">{missing ? 'The local deals table is not on the database yet.' : `${deals} in-store deals in stock.`}</p>
      <ul className="space-y-2">
        {chains.map((chain) => (
          <li key={chain.chain} className="bg-white border border-[#dad2c3] rounded-xl p-4 text-sm">
            <p className="font-semibold">{chain.chain} · {chain.enabled ? 'Enabled' : 'Off'}</p>
            <p className="text-[#5c665f]">Last success {chain.last_success_rate == null ? '—' : `${chain.last_success_rate}%`}{chain.last_test_at ? ` · ${chain.last_test_at.slice(0, 10)}` : ''}</p>
            {chain.notes ? <p className="text-[#5c665f] mt-1">{chain.notes}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-xs font-semibold uppercase tracking-wide mb-3">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 w-full px-3 py-2.5 border border-[#d5ccb9] rounded-md text-sm font-normal normal-case tracking-normal"
      />
    </label>
  );
}
