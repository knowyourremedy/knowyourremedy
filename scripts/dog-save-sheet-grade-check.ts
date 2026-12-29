/**
 * Dog Save to Cabinet rows show each dog's own grade at that dog's weight.
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { bindDogCatalogFromFiles } from '../lib/scan/dog/dogCatalogData';
import { dogProductById, dogProducts } from '../lib/scan/dog/dogCatalog';
import { gradeDogProduct } from '../lib/scan/dog/dogGrade';
import { dogGradeToVerdict } from '../lib/scan/dog/dogRecord';
import { presentDogScan } from '../lib/scan/dog/dogScanGrade';
import { cabinetVerdictStyle } from '../lib/scan/cabinetShelves';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function rowGrade(productId: string, weightLbs: number) {
  const product = dogProductById(productId);
  assert(product, `missing product ${productId}`);
  const grade = gradeDogProduct(product!, weightLbs);
  return {
    grade,
    verdict: grade === 'Not rated yet' ? null : dogGradeToVerdict(grade),
    notRated: grade === 'Not rated yet',
    label: cabinetVerdictStyle(grade === 'Not rated yet' ? null : dogGradeToVerdict(grade), grade === 'Not rated yet').label,
  };
}

async function main() {
  const sheet = readFileSync('components/account/SaveCabinetSheet.tsx', 'utf8');
  assert(sheet.includes("Cabinet 🐾"), 'dog save row is missing the paw and weight line');
  assert(sheet.includes('Save to which Cabinet?'), 'save sheet title changed');
  assert(sheet.includes('Pick one or more'), 'save sheet subtitle changed');
  assert(sheet.includes('Save to ${count} Cabinets') || sheet.includes('Save to 1 Cabinet'), 'save button label changed');

  bindDogCatalogFromFiles();
  const product = dogProducts().find((row) => {
    const grades = [8, 20, 40, 70, 100].map((weight) => gradeDogProduct(row, weight));
    return new Set(grades).size > 1 && row.ingredientListStatus !== 'PARTIAL';
  });
  assert(product, 'no dose-dependent product changes grade across weights');

  const dogs = [
    { name: 'Pip', weight: 8 },
    { name: 'Cali', weight: 40 },
    { name: 'Bear', weight: 100 },
  ];
  const before = dogs.map((dog) => ({ ...dog, ...rowGrade(product!.id, dog.weight) }));
  assert(new Set(before.map((row) => row.grade)).size > 1, 'three dog weights did not produce different grades');
  for (const row of before) {
    assert(row.label === row.grade || (row.grade === 'Not rated yet' && row.label === 'Not rated yet'), `${row.name} chip ${row.label} != ${row.grade}`);
  }

  const pipBefore = rowGrade(product!.id, 8);
  const pipAfter = rowGrade(product!.id, 100);
  assert(pipBefore.grade !== pipAfter.grade, 'changing Pip from 8 lb to 100 lb did not change that row grade');

  const unmatched = presentDogScan({
    id: 'dog:-save-sheet',
    upc: '',
    at: '2026-12-28T00:00:00.000Z',
    verdict: 'clean',
    front: '',
    ingredients: '',
    facts: null,
    dogLines: [product!.ingredientsVerbatim],
    dogDoseLines: [product!.ingredientsVerbatim, product!.name],
  }, 100);
  assert(unmatched.gradeFrozen !== true, 'unmatched scan could not be regraded for a save row');

  const bundled = await build({
    stdin: {
      contents: `
        import { createRoot } from 'react-dom/client';
        import SaveCabinetSheet from './components/account/SaveCabinetSheet';
        const rows = window.__DOG_SAVE_ROWS__;
        createRoot(document.getElementById('root')).render(
          <SaveCabinetSheet dog cabinets={rows} onSave={() => undefined} onAddMember={() => undefined} onCancel={() => undefined} />
        );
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
  });
  const js = bundled.outputFiles[0]?.text;
  assert(js, 'dog save sheet did not bundle');
  const rowsJson = JSON.stringify(before.map((row) => ({
    id: row.name,
    name: row.name,
    weightLbs: row.weight,
    verdict: row.verdict,
    notRated: row.notRated,
  })));
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;height:100%;}</style></head><body><div id="root"></div><script>window.__DOG_SAVE_ROWS__=${rowsJson};</script><script>${js}</script></body></html>`;
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('save sheet check server did not start');
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome',
    args: ['--disable-gpu', '--no-sandbox'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, isMobile: true });
    await page.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: 'networkidle' });
    await page.getByText("Pip's Cabinet").waitFor();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert(!overflow, 'dog save rows overflow a 375px phone');
    const text = await page.locator('body').innerText();
    for (const row of before) {
      assert(text.includes(`${row.name}'s Cabinet`), `${row.name} row missing`);
      assert(text.includes(`${row.weight} lbs`), `${row.name} weight missing`);
      assert(text.includes(row.label), `${row.name} grade chip missing`);
      if (row.label === 'Usable' || row.label === 'Not clean') {
        assert(text.includes(`${row.label} for ${row.name} at ${row.weight} lbs`), `${row.name} grade line missing`);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(JSON.stringify({
    product: product!.id,
    rows: before.map((row) => ({ name: row.name, weight: row.weight, grade: row.grade })),
    afterPipMovesTo100: pipAfter.grade,
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
