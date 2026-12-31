import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const sheets = [
  { id: 'dog', open: 'Open dog' },
  { id: 'member', open: 'Open member' },
  { id: 'edit', open: 'Open edit' },
  { id: 'save', open: 'Open save' },
  { id: 'ingredient', open: 'Open ingredient' },
] as const;

const sizes = [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
] as const;

async function bundleHarness(): Promise<string> {
  const result = await build({
    entryPoints: [join(process.cwd(), 'scripts/sheet-layout-harness.tsx')],
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    alias: { '@': process.cwd() },
    banner: {
      js: `var process={env:{NODE_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:${JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://example.supabase.co')},NEXT_PUBLIC_SUPABASE_ANON_KEY:${JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'public-anon-key')}}};`,
    },
    define: {
      'process.env.NEXT_PUBLIC_SUPABASE_URL': JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://example.supabase.co'),
      'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'public-anon-key'),
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
  });
  const js = result.outputFiles[0]?.text;
  if (!js) throw new Error('sheet harness did not bundle');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>html,body{margin:0;height:100%;}</style></head><body><div id="root"></div><script>${js}</script></body></html>`;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const html = await bundleHarness();
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('sheet check server did not start');
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome',
    args: ['--disable-gpu', '--no-sandbox'],
  });
  try {
    for (const size of sizes) {
      const page = await browser.newPage({ viewport: size, isMobile: true, hasTouch: true });
      await page.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: 'networkidle' });
      for (const sheet of sheets) {
        await page.getByRole('button', { name: sheet.open }).click();
        await page.waitForSelector('[data-sheet-submit]');
        const result = await page.evaluate(() => {
          const button = document.querySelector('[data-sheet-submit]');
          const nav = document.querySelector('nav[aria-label="App"]');
          const fab = document.querySelector('[aria-label="Tap to scan"]');
          if (!(button instanceof HTMLElement) || !(nav instanceof HTMLElement)) {
            return { ok: false, reason: 'missing button or tab bar' };
          }
          const buttonRect = button.getBoundingClientRect();
          const navRect = nav.getBoundingClientRect();
          const hit = document.elementFromPoint(buttonRect.left + buttonRect.width / 2, buttonRect.top + buttonRect.height / 2);
          const hitOk = hit === button || (hit instanceof Node && button.contains(hit));
          return {
            ok: buttonRect.bottom <= navRect.top + 0.5 && hitOk && !fab,
            buttonBottom: buttonRect.bottom,
            navTop: navRect.top,
            hit: hit instanceof HTMLElement ? hit.tagName : String(hit),
            fabHidden: !fab,
          };
        });
        assert(result.ok, `${sheet.id} at ${size.width}x${size.height} failed ${JSON.stringify(result)}`);
        await page.keyboard.press('Escape').catch(() => undefined);
        await page.evaluate(() => {
          const close = document.querySelector('[aria-label="Close"], [aria-label="Close ingredient details"]');
          if (close instanceof HTMLElement) close.click();
          else {
            const cancel = [...document.querySelectorAll('button')].find((node) => node.textContent === 'Cancel');
            cancel?.click();
          }
        });
        await page.waitForSelector('[aria-label="Tap to scan"]');
      }

      await page.getByRole('button', { name: 'Open dog' }).click();
      await page.waitForSelector('[data-sheet-submit]');
      const beforeTop = await page.evaluate(() => document.querySelector('[data-kyr-sheet]')?.getBoundingClientRect().top ?? -1);
      await page.evaluate((height) => {
        const viewport = {
          width: window.innerWidth,
          height,
          offsetTop: 0,
          offsetLeft: 0,
          pageTop: 0,
          pageLeft: 0,
          scale: 1,
          addEventListener() {},
          removeEventListener() {},
        };
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
        window.dispatchEvent(new Event('resize'));
      }, Math.round(size.height * 0.55));
      await page.waitForTimeout(50);
      const keyboard = await page.evaluate((sheetTop) => {
        const button = document.querySelector('[data-sheet-submit]');
        const sheet = document.querySelector('[data-kyr-sheet]');
        if (!(button instanceof HTMLElement) || !(sheet instanceof HTMLElement)) return { ok: false, reason: 'missing submit' };
        const rect = button.getBoundingClientRect();
        const visibleBottom = window.visualViewport?.height ?? window.innerHeight;
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        const hitOk = hit === button || (hit instanceof Node && button.contains(hit));
        return {
          ok: sheet.getBoundingClientRect().top === sheetTop && rect.top >= 0 && rect.bottom <= visibleBottom + 0.5 && hitOk,
          sheetTop: sheet.getBoundingClientRect().top,
          bottom: rect.bottom,
          visibleBottom,
        };
      }, beforeTop);
      assert(keyboard.ok, `dog keyboard at ${size.width}x${size.height} failed ${JSON.stringify(keyboard)}`);

      await page.evaluate(() => {
        const close = document.querySelector('[aria-label="Close"]');
        if (close instanceof HTMLElement) close.click();
      });
      await page.getByRole('button', { name: 'Open two dogs' }).click();
      await page.waitForTimeout(80);
      const sheetCount = await page.locator('h2', { hasText: 'Add a dog' }).count();
      assert(sheetCount === 1, `expected one Add a dog sheet at ${size.width}x${size.height}, got ${sheetCount}`);
      await page.evaluate(() => {
        const close = document.querySelector('[aria-label="Close"]');
        if (close instanceof HTMLElement) close.click();
      });

      await page.getByRole('button', { name: 'Open dog' }).click();
      await page.waitForSelector('[data-sheet-submit]');
      await page.locator('input').nth(0).fill('Cali');
      await page.locator('input').nth(1).fill('22');
      await page.locator('[data-sheet-submit]').click({ clickCount: 2, delay: 10 });
      await page.waitForFunction(() => document.body.dataset.activeProfile === 'dog-new');
      const created = await page.evaluate(() => ({
        active: document.body.dataset.activeProfile,
        inserts: document.body.dataset.inserts,
        sheetOpen: Boolean(document.querySelector('[data-kyr-sheet]')),
        notice: Boolean(document.querySelector('[data-dog-notice]')),
      }));
      assert(created.active === 'dog-new', `active profile was ${created.active} at ${size.width}x${size.height}`);
      assert(created.inserts === '1', `double tap inserted ${created.inserts} times at ${size.width}x${size.height}`);
      assert(!created.sheetOpen, 'Add a dog sheet stayed open after Create');
      assert(created.notice, 'dog notice did not show after Create');
      await page.close();

      const cabinetPage = await browser.newPage({ viewport: size, isMobile: true, hasTouch: true });
      await cabinetPage.goto(`http://127.0.0.1:${address.port}/?mode=cabinet&household=one&active=self-1`, { waitUntil: 'networkidle' });
      await cabinetPage.getByRole('button', { name: 'Add member' }).waitFor();
      await cabinetPage.getByRole('button', { name: /My Cabinet/ }).click();
      await cabinetPage.waitForSelector('[data-cabinet-menu]');
      const oneCabinet = await cabinetPage.evaluate(() => {
        const menu = document.querySelector('[data-cabinet-menu]');
        const nav = document.querySelector('nav[aria-label="App"]');
        const fab = document.querySelector('[aria-label="Tap to scan"]');
        const text = menu?.textContent ?? '';
        const menuRect = menu instanceof HTMLElement ? menu.getBoundingClientRect() : null;
        const navRect = nav instanceof HTMLElement ? nav.getBoundingClientRect() : null;
        return {
          open: Boolean(menu),
          addMember: text.includes('Add family member'),
          addDog: text.includes('Add a dog'),
          deleteShown: /Delete .+ Cabinet/.test(text),
          fabHidden: !fab,
          fits: Boolean(menuRect && navRect && menuRect.bottom <= navRect.top + 0.5),
          scrollable: menu instanceof HTMLElement ? menu.scrollHeight >= menu.clientHeight : false,
        };
      });
      assert(oneCabinet.open, `one-cabinet dropdown did not open at ${size.width}x${size.height}`);
      assert(oneCabinet.addMember && oneCabinet.addDog, `one-cabinet dropdown missing add options at ${size.width}x${size.height}`);
      assert(!oneCabinet.deleteShown, `Delete showed on My Cabinet at ${size.width}x${size.height}`);
      assert(oneCabinet.fabHidden, `FAB covered the dropdown at ${size.width}x${size.height}`);
      assert(oneCabinet.fits || oneCabinet.scrollable, `dropdown did not fit at ${size.width}x${size.height} ${JSON.stringify(oneCabinet)}`);
      await cabinetPage.close();

      for (const cabinet of [
        { household: 'multi', active: 'self-1', addLabel: 'Add', title: /My Cabinet/, deleteShown: false },
        { household: 'multi', active: 'dog-1', addLabel: 'Add', title: /Cali/, deleteShown: true },
      ] as const) {
        const pageCabinet = await browser.newPage({ viewport: size, isMobile: true, hasTouch: true });
        await pageCabinet.goto(`http://127.0.0.1:${address.port}/?mode=cabinet&household=${cabinet.household}&active=${cabinet.active}`, { waitUntil: 'networkidle' });
        const addButton = pageCabinet.getByRole('button', { name: cabinet.addLabel, exact: true });
        await addButton.waitFor();
        assert(await addButton.isVisible(), `+ Add missing on ${cabinet.active} at ${size.width}x${size.height}`);
        await addButton.click();
        await pageCabinet.waitForSelector('[data-cabinet-menu]');
        const opened = await pageCabinet.evaluate((expectDelete) => {
          const menu = document.querySelector('[data-cabinet-menu]');
          const text = menu?.textContent ?? '';
          return {
            addMember: text.includes('Add family member'),
            addDog: text.includes('Add a dog'),
            deleteShown: text.includes("Delete Cali's Cabinet"),
            expectDelete,
          };
        }, cabinet.deleteShown);
        assert(opened.addMember && opened.addDog, `add options missing on ${cabinet.active} at ${size.width}x${size.height}`);
        assert(opened.deleteShown === cabinet.deleteShown, `Delete visibility wrong on ${cabinet.active} at ${size.width}x${size.height}`);
        if (cabinet.deleteShown) {
          await pageCabinet.getByRole('button', { name: "Delete Cali's Cabinet" }).click();
          await pageCabinet.waitForSelector('[data-sheet-submit]');
          const sheet = await pageCabinet.evaluate(() => {
            const button = document.querySelector('[data-sheet-submit]');
            const nav = document.querySelector('nav[aria-label="App"]');
            const title = [...document.querySelectorAll('h2')].some((node) => node.textContent === "Delete Cali's Cabinet?");
            if (!(button instanceof HTMLElement) || !(nav instanceof HTMLElement)) return { ok: false, title };
            const buttonRect = button.getBoundingClientRect();
            const navRect = nav.getBoundingClientRect();
            const hit = document.elementFromPoint(buttonRect.left + buttonRect.width / 2, buttonRect.top + buttonRect.height / 2);
            const hitOk = hit === button || (hit instanceof Node && button.contains(hit));
            return { ok: title && buttonRect.bottom <= navRect.top + 0.5 && hitOk, title, buttonBottom: buttonRect.bottom, navTop: navRect.top };
          });
          assert(sheet.ok, `delete confirm sheet at ${size.width}x${size.height} failed ${JSON.stringify(sheet)}`);
          await pageCabinet.locator('[data-sheet-submit]').click({ clickCount: 2, delay: 10 });
          await pageCabinet.waitForFunction(() => document.body.dataset.activeProfile === 'self-1');
          const deleted = await pageCabinet.evaluate(() => ({
            active: document.body.dataset.activeProfile,
            deletes: document.body.dataset.deletes,
            deletedId: document.body.dataset.deletedId,
            title: document.body.textContent ?? '',
          }));
          assert(deleted.active === 'self-1', `delete did not switch to My Cabinet at ${size.width}x${size.height}`);
          assert(deleted.deletes === '1', `delete ran ${deleted.deletes} times at ${size.width}x${size.height}`);
          assert(deleted.deletedId === 'dog-1', `shared delete path missed dog-1 at ${size.width}x${size.height}`);
          assert(deleted.title.includes('My Cabinet'), `My Cabinet title missing after delete at ${size.width}x${size.height}`);
        }
        await pageCabinet.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  const app = readFileSync('components/scan/ScanPreviewApp.tsx', 'utf8');
  const cabinet = readFileSync('components/scan/CabinetScreen.tsx', 'utf8');
  const account = readFileSync('components/AccountDashboard.tsx', 'utf8');
  const helper = readFileSync('lib/account/deleteHouseholdCabinet.ts', 'utf8');
  const sheet = readFileSync('components/scan/DeleteCabinetSheet.tsx', 'utf8');
  assert(app.includes('!cabinetSheetOpen && !switcherSheetOpen && !inviteAddDog && !addFromSave && !savePickId'), 'scan button is not hidden while a cabinet sheet is open');
  assert(app.includes('onBlockingSheetChange={setCabinetSheetOpen}'), 'Cabinet sheets do not report open state');
  assert(cabinet.includes("openProfileSwitcher('cabinet')"), 'Add button does not open the Cabinet dropdown');
  assert(!cabinet.includes("marginTop: 10, width: '100%'"), 'standalone Add a dog card is still present');
  assert(helper.includes('deleteProfileCabinet') && helper.includes("from('family_profiles').delete()") && helper.includes('noteFamilyProfileDeleted'), 'shared delete helper does not reuse the Account path');
  assert(account.includes('deleteHouseholdCabinet'), 'Account delete does not use the shared helper');
  assert(sheet.includes('deleteHouseholdCabinet'), 'Cabinet delete sheet does not use the shared helper');
  console.log('cabinet sheet layout checks ok');
}

void main();
