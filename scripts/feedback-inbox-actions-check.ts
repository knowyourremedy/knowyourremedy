/**
 * KF-155 Master feedback inbox actions: optimistic status, delete, select, and phone layout.
 * Does not write rating_records or change grades.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import {
  FEEDBACK_BULK_CAP,
  deleteConfirmTitle,
  readFeedbackIds,
  recountFeedback,
} from '../lib/master/feedbackInbox';

const inbox = readFileSync('components/master/MasterFeedbackInbox.tsx', 'utf8');
const route = readFileSync('app/api/master/feedback/route.ts', 'utf8');
const notes = readFileSync('docs/PROJECT_NOTES.md', 'utf8');

assert.match(inbox, /Marking…/);
assert.match(inbox, /Moved to Read/);
assert.match(inbox, /Mark unread/);
assert.match(inbox, /Restore/);
assert.match(inbox, /Select all/);
assert.match(inbox, /This can&apos;t be undone\./);
assert.match(inbox, /deleteConfirmTitle/);
assert.doesNotMatch(inbox, /await load\(/);
assert.match(inbox, /onChanged\?\.\(\)/);
assert.match(route, /requireMaster/);
assert.match(route, /action === 'delete'/);
assert.match(route, /feedback-photos/);
assert.match(route, /FEEDBACK_BULK_CAP|readFeedbackIds/);
assert.match(notes, /KF-155/);
assert.equal(FEEDBACK_BULK_CAP, 50);
assert.equal(deleteConfirmTitle(3), 'Delete 3 notes?');
assert.deepEqual(recountFeedback([{ status: 'new' }, { status: 'read' }, { status: 'archived' }]), { new: 1, read: 1, archived: 1 });
assert.equal(readFeedbackIds({ ids: Array.from({ length: 51 }, (_, i) => `11111111-1111-4111-8111-${String(i).padStart(12, '0')}`) }).error, 'Select up to 50 notes at a time.');
assert.equal(readFeedbackIds({ id: '11111111-1111-4111-8111-111111111111' }).ids.length, 1);

async function bundleHarness(): Promise<string> {
  const result = await build({
    entryPoints: [join(process.cwd(), 'scripts/feedback-inbox-harness.tsx')],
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
  if (!js) throw new Error('feedback harness did not bundle');
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>html,body{margin:0;height:100%;}</style></head><body><div id="root"></div><script>${js}</script></body></html>`;
}

function assertOk(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function barAboveTabs(page: import('playwright').Page, selector: string) {
  return page.evaluate((sel) => {
    const button = document.querySelector(sel);
    const nav = document.querySelector('nav[aria-label="App"]');
    if (!(button instanceof HTMLElement) || !(nav instanceof HTMLElement)) return { ok: false, reason: 'missing control or tab bar' };
    const buttonRect = button.getBoundingClientRect();
    const navRect = nav.getBoundingClientRect();
    const hit = document.elementFromPoint(buttonRect.left + buttonRect.width / 2, buttonRect.top + buttonRect.height / 2);
    const hitOk = hit === button || (hit instanceof Node && button.contains(hit));
    return {
      ok: buttonRect.bottom <= navRect.top + 0.5 && hitOk,
      buttonBottom: buttonRect.bottom,
      navTop: navRect.top,
      hit: hit instanceof HTMLElement ? `${hit.tagName}:${hit.textContent}` : String(hit),
    };
  }, selector);
}

async function main() {
  const html = await bundleHarness();
  const server = createServer((req, res) => {
    if (req.url?.startsWith('/scan-preview/')) {
      res.writeHead(200, { 'content-type': 'image/jpeg' });
      res.end(readFileSync(join(process.cwd(), 'public/scan-preview/nature-made-vitamin-c-1000-tablets.jpg')));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('feedback check server did not start');
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome',
    args: ['--disable-gpu', '--no-sandbox'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await page.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: 'networkidle' });
    await page.getByText('Human notes waiting for a look.').waitFor();
    assert.equal(await page.getByRole('button', { name: 'Mark read' }).count(), 3);
    const getsBefore = await page.evaluate(() => window.__feedbackGets?.() ?? 0);

    await page.getByRole('button', { name: 'Mark read' }).first().click();
    await page.getByRole('button', { name: 'Marking…' }).waitFor({ timeout: 1000 }).catch(() => undefined);
    await page.getByText('Moved to Read').waitFor();
    await page.getByRole('button', { name: 'New 2' }).waitFor();
    await page.getByRole('button', { name: 'Read 2' }).waitFor();
    const getsAfter = await page.evaluate(() => window.__feedbackGets?.() ?? 0);
    assert.equal(getsAfter, getsBefore, 'Mark read reloaded the inbox');

    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('button', { name: 'New 3' }).waitFor();

    await page.goto(`http://127.0.0.1:${address.port}/?fail=1`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Mark read' }).first().click();
    await page.getByText('Could not update that note.').waitFor();
    await page.getByRole('button', { name: 'New 3' }).waitFor();

    await page.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Read 1' }).click();
    await page.getByRole('button', { name: 'Mark unread' }).waitFor();
    await page.getByRole('button', { name: 'Archived 1' }).click();
    await page.getByRole('button', { name: 'Restore' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Archive', exact: true }).count(), 0);

    await page.getByRole('button', { name: 'New 3' }).click();
    await page.getByRole('button', { name: 'Select' }).click();
    await page.getByRole('button', { name: 'Select all' }).click();
    await page.getByRole('button', { name: 'Mark read (3)' }).waitFor();
    const bar = await barAboveTabs(page, '[data-feedback-bar-action]');
    assertOk(bar.ok, `action bar at 390x844 failed ${JSON.stringify(bar)}`);

    await page.getByRole('button', { name: 'Delete (3)' }).click();
    await page.getByText('Delete 3 notes?').waitFor();
    await page.getByText("This can't be undone.").waitFor();
    const sheet = await barAboveTabs(page, '[data-feedback-delete-submit]');
    assertOk(sheet.ok, `delete sheet at 390x844 failed ${JSON.stringify(sheet)}`);
    const sheetAboveTabs = await page.evaluate(() => {
      const panel = document.querySelector('[data-feedback-delete]');
      const nav = document.querySelector('nav[aria-label="App"]');
      if (!(panel instanceof HTMLElement) || !(nav instanceof HTMLElement)) return { ok: false, reason: 'missing sheet or tab bar' };
      return { ok: panel.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top + 0.5, sheetBottom: panel.getBoundingClientRect().bottom, navTop: nav.getBoundingClientRect().top };
    });
    assertOk(sheetAboveTabs.ok, `delete sheet covered the tab bar ${JSON.stringify(sheetAboveTabs)}`);
    await page.locator('[data-feedback-delete]').getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();

    await page.getByRole('button', { name: 'Delete', exact: true }).first().click();
    await page.getByText('Delete 1 notes?').waitFor();
    await page.locator('[data-feedback-delete-submit]').click();
    await page.getByRole('button', { name: 'New 2' }).waitFor();

    const dog = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await dog.goto(`http://127.0.0.1:${address.port}/?species=dog`, { waitUntil: 'networkidle' });
    await dog.getByText('Dog notes waiting for a look.').waitFor();
    await dog.getByRole('button', { name: 'Mark read' }).click();
    await dog.getByText('Moved to Read').waitFor();
    await dog.getByRole('button', { name: 'New 0' }).waitFor();
    await dog.close();
  } finally {
    await browser.close();
    server.close();
  }
  console.log('feedback inbox actions check passed');
}

void main();
