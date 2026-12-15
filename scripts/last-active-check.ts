/**
 * Last-active hour guard. Does not connect to production and does not apply SQL.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  guardedLastActive,
  lastActiveDue,
  lastActiveLanded,
} from '../lib/account/lastActiveGate';

const sql = readFileSync(
  'supabase/migrations/20261215200000_profiles_last_active_hour.sql',
  'utf8',
);
const original = readFileSync(
  'supabase/migrations/20261207090000_profiles_last_active.sql',
  'utf8',
);

assert.match(sql, /old\.last_active_at >= now\(\) - interval '1 hour'/);
assert.match(sql, /new\.last_active_at := now\(\)/);
assert.match(sql, /new\.last_active_at := old\.last_active_at/);
assert.match(sql, /service_role/);
assert.doesNotMatch(sql, /::date/);
assert.doesNotMatch(sql, /security definer/i);
assert.doesNotMatch(sql, /\bgrant\b/i);
assert.doesNotMatch(sql, /alter table public\.rating_records/i);
assert.doesNotMatch(sql, /update public\.rating_records/i);
assert.match(original, /::date/);

function hourInPacific(iso: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  return Number(parts.find((part) => part.type === 'hour')?.value);
}

const evening = '2026-12-15T01:00:00.000Z';
const morning = '2026-12-15T16:00:00.000Z';
assert.equal(hourInPacific(evening), 17);
assert.equal(hourInPacific(morning), 8);

type Memory = { saved: string | null };

function attempt(memory: Memory, oldAt: string | null, nowIso: string): 'skipped' | 'landed' | 'retry' {
  if (!lastActiveDue(memory.saved, Date.parse(nowIso))) return 'skipped';
  const kept = guardedLastActive(oldAt, nowIso);
  if (!lastActiveLanded(nowIso, kept)) return 'retry';
  memory.saved = kept;
  return 'landed';
}

const acrossDays: Memory = { saved: null };
assert.equal(attempt(acrossDays, null, evening), 'landed');
assert.equal(acrossDays.saved, evening);
assert.equal(attempt(acrossDays, evening, morning), 'landed');
assert.equal(acrossDays.saved, morning);

const soon = '2026-12-15T16:20:00.000Z';
const withinHour: Memory = { saved: null };
assert.equal(attempt(withinHour, null, morning), 'landed');
assert.equal(attempt(withinHour, morning, soon), 'skipped');
assert.equal(withinHour.saved, morning);
assert.equal(guardedLastActive(morning, soon), morning);

const previous = '2026-12-15T16:10:00.000Z';
const restoredAt = '2026-12-15T16:30:00.000Z';
const restored: Memory = { saved: null };
assert.equal(guardedLastActive(previous, restoredAt), previous);
assert.equal(lastActiveLanded(restoredAt, previous), false);
assert.equal(attempt(restored, previous, restoredAt), 'retry');
assert.equal(restored.saved, null);
assert.equal(lastActiveDue(restored.saved, Date.parse(restoredAt) + 1000), true);

assert.equal(guardedLastActive(null, morning), morning);
assert.equal(guardedLastActive('2026-12-15T12:00:00.000Z', morning), morning);
assert.equal(lastActiveDue(morning, Date.parse(morning) + 59 * 60 * 1000), false);
assert.equal(lastActiveDue(morning, Date.parse(morning) + 60 * 60 * 1000), true);

console.log('last-active hour check ok');
