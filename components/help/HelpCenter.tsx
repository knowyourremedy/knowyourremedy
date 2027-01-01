'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const FAQS: { q: string; a: string }[] = [
  {
    q: 'What do Clean, Usable, and Not clean mean?',
    a: 'Clean means we did not find a flagged inactive ingredient on the panel we reviewed. Usable means a more limited compromise under the same rules. Not clean means one high-risk inactive ingredient, or three or more limited ones. These are editorial grades, not a medical or safety ruling.',
  },
  {
    q: 'Why do you grade inactive ingredients instead of the active drug?',
    a: 'The grade looks at excipients such as dyes, preservatives, sweeteners, and other additives. It does not test whether the active ingredient works, and it is not a purity or potency lab test.',
  },
  {
    q: 'Why are Vitamins and Herbs separate categories?',
    a: 'In stores they usually sit in the same supplement aisle, so it\u2019s easy to think of them as one group. Vitamins (and minerals) are essential nutrients your body needs every day, like Vitamin D, B12, magnesium, zinc, and multivitamins. Herbs are plant-based remedies used for targeted support, like elderberry, turmeric, ashwagandha, or echinacea. We separate them so it\u2019s easier to browse without sifting through thousands of products\u2014and if you\u2019re not sure which one a product falls under, Search checks every category at once.',
  },
  {
    q: 'Where do the reference sources come from?',
    a: 'Panels are read from FDA DailyMed, the NIH Dietary Supplement Label Database, and manufacturer or retailer labels. Ingredient tiers use published sources named in our methodology, including FDA context, EFSA, IARC, the National Toxicology Program, and California Proposition 65. A grade is our consistent reading of those sources, not a regulator’s decision.',
  },
  {
    q: 'Why did my barcode miss, and how does Instant Grade work?',
    a: 'A miss means that exact barcode is not in the catalog yet. Instant Grade lets you photograph the inactive-ingredients label so we can grade that bottle for this scan only. Hold the panel flat, fill the frame, and avoid glare. The photo is read by automated vision and can miss small print, so compare the result with the bottle in your hand.',
  },
  {
    q: 'How does a child Cabinet check age labels?',
    a: 'A child Cabinet can store an optional birth month and year. We use that to warn when a label age does not fit. Grades stay the same. We do not collect an exact date of birth, and a child Cabinet is not a login.',
  },
  {
    q: 'How do Medicine Cabinet and Scan History sync?',
    a: 'Signed out, Cabinet and History stay in this browser. Signed in, they load from your account and each save or scan is written there, including items already on this device. Signing out does not erase the browser copy.',
  },
  {
    q: 'What does membership cost?',
    a: 'Early member rate: $10 a YEAR — locked in as long as you stay subscribed. It starts with a 7-day free trial. You can cancel anytime.',
  },
  {
    q: 'How do I sign in?',
    a: 'Enter your email and we send a 6-digit code. Type that code in. If it does not arrive, check spam or tap to resend. There is no password to remember.',
  },
  {
    q: 'What happens to my camera and photos?',
    a: 'The camera is used only while you scan a barcode or take a product photo. Barcode decoding stays in the browser. Instant Grade photos are sent over HTTPS to read the label and are stored in a private review inbox. Please do not include faces, prescriptions, or other personal documents.',
  },
  {
    q: 'How are dog products graded?',
    a: 'On a dog profile, grades use the dog ingredient list and, when dose limits apply, that dog\'s current weight. Clean, Usable, and Not clean describe the ingredients. They are not advice to give, avoid, or combine a product for your dog. Ask your veterinarian.',
  },
  {
    q: 'Why did a dog barcode miss?',
    a: 'A miss means that exact dog barcode is not in the dog catalog yet. Instant Grade can photograph the dog label for this scan. Master can add the product, or add the barcode to the existing product and size.',
  },
  {
    q: 'How do I correct a label or ask for a product to be added?',
    a: 'Use the form on this page and choose Label correction, or email hello@knowyourremedy.com with a photo of the current panel or a DailyMed or DSLD link. A disagreement with an editorial tier, by itself, is not an error of fact.',
  },
];

const CATEGORIES = [
  { id: 'feedback', label: 'Feedback' },
  { id: 'bug', label: 'Bug report' },
  { id: 'correction', label: 'Label correction' },
  { id: 'other', label: 'Other' },
] as const;

export default function HelpCenter() {
  const [open, setOpen] = useState<number | null>(0);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]['id']>('feedback');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      const next = data.session?.user.email;
      if (next) setEmail(next);
    });
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setNote('');
    setSending(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ category, message, email, species: (window.localStorage.getItem('kyr_dog_profile_id') || window.sessionStorage.getItem('kyr_dog_profile_id')) ? 'dog' : 'human' }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setError(response.status === 429
          ? 'Too many tries. Please wait a bit and try again.'
          : (body.error || 'Could not send that note.'));
        return;
      }
      setMessage('');
      setNote('Sent. Thank you.');
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <div className="max-w-2xl mx-auto px-6 py-12">
        <p className="text-sm font-semibold text-[#5c4a1f] bg-[#fef7e6] border border-[#f0d99a] rounded-md px-4 py-3 mb-6">
          App & grading help only — not medical advice.
        </p>
        <h1 className="font-serif text-4xl mb-2">Help</h1>
        <p className="text-sm text-[#5c665f] mb-8">Short answers about grades, scans, and your account.</p>
        <div className="space-y-2 mb-12">
          {FAQS.map((item, index) => {
            const shown = open === index;
            return (
              <div key={item.q} className="bg-white border border-[#e5e3dc] rounded-xl">
                <button
                  type="button"
                  aria-expanded={shown}
                  onClick={() => setOpen(shown ? null : index)}
                  className="w-full text-left px-4 py-3 font-semibold text-[#1a1a1a]"
                >
                  {item.q}
                </button>
                {shown ? <p className="px-4 pb-4 text-sm leading-relaxed text-[#3a3a3a]">{item.a}</p> : null}
              </div>
            );
          })}
        </div>
        <h2 className="font-serif text-2xl mb-2">Send feedback</h2>
        <p className="text-sm text-[#5c665f] mb-4">
          Or email <a className="text-[#2d4a3e] underline" href="mailto:hello@knowyourremedy.com">hello@knowyourremedy.com</a>.
        </p>
        <form onSubmit={(event) => { void submit(event); }} className="bg-white border border-[#e5e3dc] rounded-xl p-5">
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" htmlFor="help-category">Category</label>
          <select
            id="help-category"
            value={category}
            onChange={(event) => setCategory(event.target.value as (typeof CATEGORIES)[number]['id'])}
            className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base mb-4 bg-white"
          >
            {CATEGORIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" htmlFor="help-email">Email (optional)</label>
          <input
            id="help-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base mb-4"
          />
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" htmlFor="help-message">Message</label>
          <textarea
            id="help-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={5}
            className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-base mb-4"
          />
          {error ? <p className="text-sm text-[#a04545] mb-3">{error}</p> : null}
          {note ? <p className="text-sm font-semibold text-[#1f5132] mb-3">{note}</p> : null}
          <button
            type="submit"
            disabled={sending}
            className="px-4 py-2.5 bg-[#2d4a3e] text-white text-sm font-semibold rounded-md disabled:bg-[#c0bdb1]"
          >
            {sending ? 'Sending...' : 'Send'}
          </button>
        </form>
      </div>
    </main>
  );
}
