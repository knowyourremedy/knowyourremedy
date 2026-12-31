/**
 * Founding signup can redeem after Quick Guide first reads plan_status.
 * Runs with dealsPreview off. Does not create accounts or redeem invites.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium, type Page } from 'playwright';

const guide = readFileSync('components/app/QuickGuide.tsx', 'utf8');
const auth = readFileSync('components/AuthForm.tsx', 'utf8');
const account = readFileSync('components/AccountDashboard.tsx', 'utf8');
const gate = readFileSync('lib/deals/dealsGate.ts', 'utf8');
const layout = readFileSync('app/layout.tsx', 'utf8');

assert.match(guide, /DEALS_ACCESS_EVENT/);
assert.match(guide, /seq !== accessSeq\.current/);
assert.match(guide, /dealsPreview/);
assert.match(auth, /notifyDealsAccessChanged\(\)/);
assert.match(account, /notifyDealsAccessChanged\(\)/);
assert.match(gate, /return planStatus === 'founding_free'/);
assert.match(layout, /dealsPreview=\{process\.env\.VERCEL_ENV === 'preview'\}/);
assert.doesNotMatch(guide, /window\.location\.reload/);

async function bundleHarness(): Promise<string> {
  const result = await build({
    entryPoints: [join(process.cwd(), 'scripts/quick-guide-deals-access-harness.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    alias: {
      '@': process.cwd(),
      '@/lib/supabase': join(process.cwd(), 'scripts/quick-guide-deals-access-mock-supabase.js'),
    },
    banner: {
      js: `var process={env:{NODE_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://example.supabase.co",NEXT_PUBLIC_SUPABASE_ANON_KEY:"public-anon-key"}};`,
    },
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  });
  const js = result.outputFiles[0]?.text;
  if (!js) throw new Error('quick guide harness did not bundle');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div><script>${js}</script></body></html>`;
}

async function dealsVisible(page: Page) {
  return page.getByText('Deal$', { exact: true }).count();
}

async function main() {
  const html = await bundleHarness();
  const server = createServer((req, res) => {
    if (req.url === '/api/master') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ master: false }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('quick guide check server did not start');
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome',
    args: ['--disable-gpu', '--no-sandbox'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.on('pageerror', (error) => { throw error; });
    await page.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: 'networkidle' });

    await page.evaluate(() => {
      const harness = window as Window & { __signIn?: () => void; __queueGuide?: () => void; __setPlan?: (plan: string, delayMs?: number) => void };
      harness.__setPlan?.('trial', 250);
      harness.__signIn?.();
      harness.__queueGuide?.();
    });
    await page.getByRole('dialog', { name: 'Quick guide' }).waitFor();
    assert.equal(await page.getByText('Quick Guide · 1 of 3').count(), 1, 'guide did not open on page 1 after code sign-in');
    assert.equal(await dealsVisible(page), 0, 'trial plan showed Deal$ before redeem');

    await page.evaluate(() => {
      const harness = window as Window & { __setPlan?: (plan: string, delayMs?: number) => void; __notifyRedeem?: () => void };
      harness.__setPlan?.('founding_free', 0);
      harness.__notifyRedeem?.();
    });
    await page.getByText('Deal$', { exact: true }).waitFor();
    assert.equal(await page.getByText('Quick Guide · 1 of 3').count(), 1, 'redeem recheck reset the guide off page 1');

    await page.waitForTimeout(350);
    assert.equal(await dealsVisible(page), 1, 'a slower trial read hid Deal$ after founding_free');

    await page.getByRole('button', { name: 'Next →' }).click();
    assert.equal(await page.getByText('Quick Guide · 2 of 3').count(), 1, 'guide did not reach the grades page');
    assert.equal(await page.getByText('What the grades mean').count(), 1, 'grades page missing after Here\'s how it works');
    await page.getByRole('button', { name: 'Next →' }).click();
    assert.equal(await page.getByText('Quick Guide · 3 of 3').count(), 1, 'guide did not reach page 3');
    await page.evaluate(() => {
      const harness = window as Window & { __notifyRedeem?: () => void };
      harness.__notifyRedeem?.();
    });
    await page.waitForTimeout(100);
    assert.equal(await page.getByText('Quick Guide · 3 of 3').count(), 1, 'redeem recheck reset the guide to page 1');

    await page.keyboard.press('Escape');
    await page.getByRole('dialog', { name: 'Quick guide' }).waitFor({ state: 'hidden' });
    await page.evaluate(() => {
      const harness = window as Window & { __notifyRedeem?: () => void };
      harness.__notifyRedeem?.();
    });
    await page.waitForTimeout(100);
    assert.equal(await page.getByRole('dialog', { name: 'Quick guide' }).count(), 0, 'redeem recheck reopened a closed guide');

    await page.evaluate(() => {
      window.localStorage.clear();
      const harness = window as Window & { __setPlan?: (plan: string) => void; __queueGuide?: () => void; __signIn?: () => void };
      harness.__setPlan?.('trial');
      harness.__queueGuide?.();
      harness.__signIn?.();
    });
    await page.getByRole('dialog', { name: 'Quick guide' }).waitFor();
    await page.waitForTimeout(100);
    assert.equal(await dealsVisible(page), 0, 'non-founder saw the Deal$ card');
  } finally {
    await browser.close();
    server.close();
  }
  console.log('quick-guide-deals-access-check ok');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
