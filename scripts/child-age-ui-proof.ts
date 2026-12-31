/**
 * Local UI proof for the child-age safeguard.
 * Not part of the app bundle and not shipped to production.
 */
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const OUT = '/cursor/stores/self/artifacts';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const bundled = await build({
    stdin: {
      contents: `
        import { createRoot } from 'react-dom/client';
        import { AppHeader, AppTabBar } from './components/app/AppChrome';
        import ChildStrip from './components/account/ChildAgeNotice';
        import SaveCabinetSheet from './components/account/SaveCabinetSheet';
        import PostScanProductScreen from './components/scan/PostScanProductScreen';
        import SearchScreen, { EMPTY_SEARCH_STATE } from './components/scan/SearchScreen';
        import CabinetScreen from './components/scan/CabinetScreen';
        import CabinetSwitcherHost from './components/account/CabinetSwitcherHost';
        import { seedFamilyForProof } from './lib/account/familyStore';
        import { childAgeGuard } from './lib/account/childAge';

        const scene = new URLSearchParams(location.search).get('scene') || 'a';
        const year = new Date().getFullYear();
        const amy = { id: 'amy', name: 'Amy', created_at: '2026-01-01', relationship: 'child', birth_year: year - 5 };
        const leo = { id: 'leo', name: 'Leo', created_at: '2026-01-02', relationship: 'child', birth_year: year - 13 };
        const noYear = { id: 'amy', name: 'Amy', created_at: '2026-01-01', relationship: 'child', birth_year: null };
        const adult = { id: 'pat', name: 'Pat', created_at: '2025-01-01', relationship: 'self', birth_year: 1990 };
        const now = new Date();
        let miaMonth = now.getMonth() + 1 - 8;
        let miaYear = now.getFullYear();
        if (miaMonth <= 0) { miaMonth += 12; miaYear -= 1; }
        const mia = { id: 'mia', name: 'Mia', created_at: '2026-01-03', relationship: 'child', birth_year: miaYear, birth_month: miaMonth };

        function record(partial) {
          return {
            id: partial.id,
            productName: partial.productName,
            brand: partial.brand,
            category: partial.category || 'Pain & Fever',
            audience: partial.audience || 'adult',
            minAge: partial.minAge,
            minAgeMonths: partial.minAgeMonths,
            maxAgeMonths: partial.maxAgeMonths,
            form: partial.form || 'tablet',
            verdict: partial.verdict || 'caution',
            activeIngredients: [{ name: 'Ibuprofen', strength: '200mg' }],
            inactiveIngredients: [],
            retailers: [],
            cleanAlternatives: [],
          };
        }

        const ibuprofen = record({ id: 'adult-ibu', productName: 'Ibuprofen 200 mg', brand: 'Advil', minAge: 12, verdict: 'caution' });
        const unknown = record({ id: 'no-age', productName: 'Kids Daily Multi', brand: 'Sample', audience: 'kids', minAge: undefined, verdict: 'clean', category: 'Vitamins' });
        const kidsFit = record({ id: 'kids-fit', productName: 'Kids Complete Gummies', brand: 'Sundown', audience: 'kids', minAge: 2, verdict: 'clean', category: 'Vitamins' });
        const infant = record({ id: 'infant-drops', productName: 'Infant Vitamin Drops', brand: 'MaryRuth', audience: 'kids', minAge: 0.5, minAgeMonths: 6, maxAgeMonths: 12, verdict: 'clean', category: 'Vitamins' });
        const toddler = record({ id: 'toddler-c', productName: 'Toddler Vitamin C Drops', brand: 'MaryRuth', audience: 'kids', minAge: 1, minAgeMonths: 12, maxAgeMonths: 47, verdict: 'clean', category: 'Vitamins' });

        const profiles = scene === 'f' ? [adult, noYear] : scene === 'g' || scene === 'h' ? [adult, mia] : [adult, amy, leo];
        const active = scene === 'f' ? noYear : scene === 'g' || scene === 'h' ? mia : amy;
        seedFamilyForProof('proof-user', profiles, active.id);
        const guard = childAgeGuard(active);

        function Shell({ tab, children }) {
          return (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#f1ece2', fontFamily: 'Inter, sans-serif' }}>
              <AppHeader active={tab} />
              <ChildStrip name={guard.name} age={guard.age} guard={guard} />
              <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{children}</div>
              <AppTabBar active={tab} />
            </div>
          );
        }

        let view = null;
        if (scene === 'a' || scene === 'b') {
          const product = scene === 'a' ? ibuprofen : unknown;
          view = (
            <Shell tab="home">
              <PostScanProductScreen
                record={product}
                catalog={[product]}
                findRecord={() => product}
                onBack={() => undefined}
                saved={false}
                omitAlternatives
                childGuard={guard}
              />
            </Shell>
          );
        } else if (scene === 'c') {
          view = (
            <Shell tab="home">
              <SaveCabinetSheet
                cabinets={[
                  { id: 'pat', name: 'My' },
                  { id: 'amy', name: 'Amy', ageWarn: 'Amy' },
                  { id: 'leo', name: 'Leo' },
                ]}
                initialIds={['amy']}
                onSave={() => undefined}
                onAddMember={() => undefined}
                onCancel={() => undefined}
              />
            </Shell>
          );
        } else if (scene === 'd') {
          view = (
            <Shell tab="search">
              <SearchScreen
                records={[kidsFit, ibuprofen, unknown]}
                categories={['Vitamins', 'Pain & Fever']}
                status="ready"
                error={null}
                onOpenProduct={() => undefined}
                state={{ ...EMPTY_SEARCH_STATE, query: 'i' }}
                onStateChange={() => undefined}
              />
            </Shell>
          );
        } else {
          view = (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#f1ece2' }}>
              <AppHeader active="cabinet" />
              <ChildStrip name={guard.name} age={guard.age} guard={guard} />
              <CabinetSwitcherHost naming="cabinet" savedCounts={scene === 'g' || scene === 'h' ? { mia: 2 } : { amy: scene === 'f' ? 1 : 2 }} />
              <div style={{ flex: 1, minHeight: 0, overflow: 'auto', position: 'relative' }}>
                <CabinetScreen
                  saved={scene === 'f' ? [kidsFit] : scene === 'g' || scene === 'h' ? [infant, toddler] : [ibuprofen, kidsFit]}
                  savedScans={[]}
                  catalog={scene === 'g' || scene === 'h' ? [infant, toddler] : [ibuprofen, kidsFit]}
                  onOpenProduct={() => undefined}
                  onUnsave={() => undefined}
                  profileName={scene === 'g' || scene === 'h' ? 'Mia' : 'Amy'}
                  profileIds={scene === 'g' || scene === 'h' ? ['pat', 'mia'] : ['pat', 'amy', 'leo']}
                  activeProfileId={scene === 'g' || scene === 'h' ? 'mia' : 'amy'}
                  savedCounts={scene === 'g' || scene === 'h' ? { mia: 2 } : { amy: scene === 'f' ? 1 : 2 }}
                  onMoveToCabinet={() => undefined}
                />
                {scene === 'e' ? (
                  <div role="status" style={{ position: 'absolute', left: 16, right: 16, bottom: 16, background: '#C62828', color: '#fff', textAlign: 'center', padding: '0.65rem 0.9rem', borderRadius: 10, fontSize: '0.82rem', fontWeight: 600 }}>
                    Saved, but this isn't labeled for Amy's age.
                  </div>
                ) : null}
              </div>
              <AppTabBar active="cabinet" />
            </div>
          );
        }

        createRoot(document.getElementById('root')).render(view);
      `,
      resolveDir: process.cwd(),
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    alias: { '@': process.cwd() },
    banner: { js: `var process={env:{NODE_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:${JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://example.supabase.co')},NEXT_PUBLIC_SUPABASE_ANON_KEY:${JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'public-anon-key')}}};` },
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    loader: { '.css': 'empty' },
  });
  const js = bundled.outputFiles[0]?.text;
  assert(js, 'child-age proof did not bundle');

  const server = createServer((req, res) => {
    const scene = new URL(req.url || '/', 'http://127.0.0.1').searchParams.get('scene') || 'a';
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{margin:0;height:100%;}</style></head><body><div id="root"></div><script>${js}</script></body></html>`);
    void scene;
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('proof server did not start');

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome',
    args: ['--disable-gpu', '--no-sandbox'],
  });
  const shots: Record<string, string> = {
    a: 'child-age-a-scan-mismatch.png',
    b: 'child-age-b-null-minage.png',
    c: 'child-age-c-save-picker.png',
    d: 'child-age-d-search.png',
    e: 'child-age-e-cabinet-toast.png',
    f: 'child-age-f-no-birth-year.png',
    g: 'child-age-g-eight-months.png',
    h: 'child-age-h-edit-kid.png',
  };
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
    for (const [scene, file] of Object.entries(shots)) {
      await page.goto(`http://127.0.0.1:${address.port}/?scene=${scene}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(scene === 'a' || scene === 'b' ? 1500 : 400);
      const text = await page.locator('body').innerText();
      if (scene === 'a') assert(text.includes('This label says 12 yrs+') && text.includes('Amy is 5 years'), 'scan mismatch alert missing');
      if (scene === 'b') assert(text.includes("We couldn't find an age on this label"), 'null minAge note missing');
      if (scene === 'c') {
        assert(text.includes("Not for Amy's age"), 'Amy save pill missing');
        assert(!text.includes("Not for Leo's age"), 'Leo should not get an age pill');
      }
      if (scene === 'd') {
        assert(text.includes("showing what's labeled for Amy's age first"), 'search helper missing');
        assert(text.includes('12 yrs+'), 'search age pill missing');
      }
      if (scene === 'e') {
        assert(text.includes('Check these'), 'cabinet check section missing');
        assert(text.includes("Saved, but this isn't labeled for Amy's age."), 'save toast missing');
      }
      if (scene === 'f') assert(text.includes("Add Amy's birth month and year"), 'birth month and year prompt missing');
      if (scene === 'g') {
        assert(text.includes('Mia · 8 months'), 'cabinet title missing month age');
        assert(text.includes("Mia's profile · 8 months"), 'child strip missing month age');
        assert(text.includes('Label says Ages 1-3'), 'month label pill missing');
      }
      if (scene === 'h') {
        await page.getByRole('button', { name: /switch Cabinet/ }).click();
        await page.getByRole('button', { name: 'Edit Mia' }).click();
        await page.waitForTimeout(300);
        const sheet = await page.locator('body').innerText();
        assert(sheet.includes('Edit Mia'), 'edit kid sheet missing');
        assert(sheet.includes('Birth month and year'), 'edit kid month and year missing');
        const save = page.getByRole('button', { name: 'Save' });
        assert(await save.isVisible(), 'save button missing');
        const box = await save.boundingBox();
        assert(box && box.y + box.height <= 844, 'save button stays on the phone screen');
        await page.screenshot({ path: `${OUT}/${file}`, fullPage: false });
        continue;
      }
      await page.screenshot({ path: `${OUT}/${file}`, fullPage: false });
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log(JSON.stringify(shots, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
