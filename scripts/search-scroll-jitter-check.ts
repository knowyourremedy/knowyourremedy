/**
 * Search scroll must not write list position into state on every frame.
 * Returning to the same results restores the saved position.
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { chromium } from 'playwright';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

type SearchWindow = Window & { __SEARCH_STATE_UPDATES__?: number; __SEARCH_SCROLL__?: number };

async function main() {
  const search = readFileSync('components/scan/SearchScreen.tsx', 'utf8');
  const app = readFileSync('components/scan/ScanPreviewApp.tsx', 'utf8');
  assert(!/onScroll=\{\(event\) => onStateChange\(\{ listScrollTop:/.test(search), 'Search still saves scroll position on every scroll event');
  assert(search.includes('listScrollTopRef.current = event.currentTarget.scrollTop'), 'Search does not keep the live scroll position in a ref');
  assert(search.includes('onStateChangeRef.current({ listScrollTop: listScrollTopRef.current })'), 'Search does not save scroll position when leaving');
  assert(app.includes('return unchanged ? current : { ...current, ...patch }'), 'patchSearch still updates when nothing changed');
  assert(app.includes('const dogSearchRecords = useMemo'), 'dog Search records are not memoized');

  const bundled = await build({
    stdin: {
      contents: `
        import { createRoot } from 'react-dom/client';
        import { useState } from 'react';
        import SearchScreen, { EMPTY_SEARCH_STATE } from './components/scan/SearchScreen';
        const records = Array.from({ length: 40 }, (_, index) => ({
          id: 'row-' + index,
          productName: 'Vitamin C ' + index,
          brand: 'Brand ' + index,
          category: 'Vitamin C',
          activeIngredients: [],
          inactiveIngredients: [],
          verdict: 'clean',
          retailers: [],
          cleanAlternatives: [],
        }));
        function Harness() {
          const [open, setOpen] = useState(true);
          const [state, setState] = useState({ ...EMPTY_SEARCH_STATE, query: 'Vitamin' });
          window.__SEARCH_STATE_UPDATES__ = window.__SEARCH_STATE_UPDATES__ || 0;
          window.__SEARCH_SCROLL__ = state.listScrollTop;
          if (!open) return <button type="button" onClick={() => setOpen(true)}>Back</button>;
          return (
            <div style={{ height: 520, display: 'flex', flexDirection: 'column' }}>
              <SearchScreen
                records={records}
                categories={['Vitamin C']}
                status="ready"
                error={null}
                state={state}
                onStateChange={(patch) => {
                  window.__SEARCH_STATE_UPDATES__ += 1;
                  setState((current) => ({ ...current, ...patch }));
                }}
                onOpenProduct={() => setOpen(false)}
              />
            </div>
          );
        }
        createRoot(document.getElementById('root')).render(<Harness />);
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
  assert(js, 'search scroll harness did not bundle');
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;height:100%;}</style></head><body><div id="root"></div><script>${js}</script></body></html>`;
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('search scroll check server did not start');
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome',
    args: ['--disable-gpu', '--no-sandbox'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
    page.on('pageerror', (error) => {
      throw error;
    });
    await page.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: 'networkidle' });
    const list = page.locator('div').filter({ has: page.locator('button') }).last();
    await page.waitForTimeout(300);
    const scroller = page.locator('[style*="overflow-y: auto"], [style*="overflowY"]').first();
    const before = await page.evaluate(() => (window as SearchWindow).__SEARCH_STATE_UPDATES__ || 0);
    const scrolled = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('div')];
      const pane = nodes.find((node) => node.scrollHeight > node.clientHeight + 40 && getComputedStyle(node).overflowY === 'auto');
      if (!pane) return 0;
      pane.scrollTop = 240;
      pane.dispatchEvent(new Event('scroll'));
      return pane.scrollTop;
    });
    assert(scrolled > 0, 'search results did not scroll');
    const afterScroll = await page.evaluate(() => (window as SearchWindow).__SEARCH_STATE_UPDATES__ || 0);
    assert(afterScroll === before, `scroll caused ${afterScroll - before} Search state updates`);
    await page.locator('button').filter({ hasText: 'Vitamin C' }).first().click();
    await page.getByRole('button', { name: 'Back' }).click();
    await page.waitForTimeout(200);
    const restored = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('div')];
      const pane = nodes.find((node) => node.scrollHeight > node.clientHeight + 40 && getComputedStyle(node).overflowY === 'auto');
      return { top: pane?.scrollTop ?? -1, saved: (window as SearchWindow).__SEARCH_SCROLL__ || 0 };
    });
    assert(restored.saved > 0, 'leaving Search did not save the list position');
    assert(Math.abs(restored.top - restored.saved) < 2, `returning restored ${restored.top}, saved ${restored.saved}`);
    void list;
    void scroller;
  } finally {
    await browser.close();
    server.close();
  }
  console.log(JSON.stringify({ ok: true }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
